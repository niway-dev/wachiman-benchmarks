#!/usr/bin/env python3
"""Patrol-leader offline experiment driver (call shape copied from architect.py).

One `claude -p` call per case: the leader prompt (with the annotated diff) plus custom subagents.
Output: runs/<label>/<case>.json. Resumable (skips existing outputs); failures are logged.

Usage:
  leader.py --cases all|clean|escaped|<a,b> --label v1 [--prompt P --agents A --schema S]
            [--parallel-cases N] [--total-stop-usd X] [--dry-run]
Env: CLAUDE_CONFIG_DIR is set to ~/.claude-personal (override with LEADER_CONFIG_DIR).
"""
from __future__ import annotations

import argparse, hashlib, json, os, re, shutil, subprocess, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HOME = Path.home()
HERE = Path(__file__).resolve().parent
TMP = Path(os.environ.get("TMPDIR", HOME / ".cache/wachiman-bench-tmp"))
REPO = TMP / "repos/t3code"
ARCH = HERE.parent / "architect"
WT, DIFFS, RUNS = HERE / "wt", HERE / "diffs", HERE / "runs"
CLAUDE = HOME / ".local/bin/claude"
PROFILE_DIR = Path(os.environ.get("LEADER_CONFIG_DIR", HOME / ".claude-personal"))
SETTINGS = HERE / "claude-code.settings.json"
MODEL, EFFORT = "claude-opus-5-5", "high"
SUBAGENT_TOOL = "Agent"  # Claude Code 2.1.336: tool-name constant is "Agent" ("Launch a new agent ...")
TOOLS = f"Read,Grep,Glob,{SUBAGENT_TOOL}"
DISALLOWED = "Bash,Read(//proc/**),Grep(//proc/**),Glob(//proc/**)"
CALL_BUDGET_USD = 8
TIMEOUT_S = 40 * 60
STUB = "# STUB TEMPLATE\n{{TITLE}}\n{{DESCRIPTION}}\n{{FILES}}\n{{DIFF}}\n"

_git_lock = threading.Lock()
_budget_lock = threading.Lock()


def git(*args: str, cwd: Path = REPO) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def sha(p: Path) -> str | None:
    return hashlib.sha256(p.read_bytes()).hexdigest() if p.exists() else None


def load_cases() -> dict[str, dict]:
    cases: dict[str, dict] = {}
    for kind in ("clean", "escaped"):
        for c in json.loads((HERE / f"cases-{kind}.json").read_text()):
            c["kind"] = kind
            cases[c["id"]] = c
    return cases


def ensure_checkout(head: str) -> Path:
    for root in (WT, ARCH / "wt"):
        if (root / head[:12] / ".git").exists():
            return root / head[:12]
    path = WT / head[:12]
    with _git_lock:
        WT.mkdir(parents=True, exist_ok=True)
        try:
            git("cat-file", "-e", head + "^{commit}")
        except subprocess.CalledProcessError:
            git("fetch", "https://github.com/niway-dev/t3code", head)
        git("worktree", "add", "--detach", str(path), head)
    if git("rev-parse", "HEAD", cwd=path).strip() != head:
        raise RuntimeError(f"checkout {path} is not at {head}")
    return path


HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")


def annotate(diff: str) -> str:
    """Prefix each context/added line with its head line number; removed lines get blanks."""
    out, n, in_hunk = [], 0, False
    for line in diff.splitlines():
        if line.startswith("diff --git"):
            in_hunk = False
        m = HUNK.match(line)
        if m:
            n, in_hunk = int(m.group(1)), True
            out.append(line)
        elif not in_hunk or line.startswith("\\"):
            out.append(line)
        elif line.startswith("-"):
            out.append(f"{'':>6} {line}")
        else:  # '+' or context
            out.append(f"{n:>6} {line}")
            n += 1
    return "\n".join(out) + "\n"


def ensure_diff(base: str, head: str) -> Path:
    """Raw diff file (shared with architect when present); the annotated copy is what the prompt embeds."""
    DIFFS.mkdir(parents=True, exist_ok=True)
    raw = ARCH / "diffs" / f"{head[:12]}.diff"
    path = DIFFS / f"{head[:12]}.diff"
    with _git_lock:
        if not path.exists():
            text = raw.read_text() if raw.exists() else git("diff", "--no-color", base, head)
            tmp = path.with_suffix(".tmp")
            tmp.write_text(text)
            tmp.replace(path)
    return path


def build_prompt(template: str, case: dict, checkout: Path, diff_path: Path) -> str:
    files = "\n".join(f"- {f}" for f in case["files"]) or "(see the diff)"
    desc = case.get("description") or "(no description)"
    subs = {"{{TITLE}}": case["title"], "{{DESCRIPTION}}": desc, "{{FILES}}": files,
            "{{DIFF}}": annotate(diff_path.read_text()), "{{CHECKOUT}}": str(checkout)}
    out = template
    for k, v in subs.items():  # single pass per key; values are not re-scanned for other keys
        out = out.replace(k, v) if k != "{{DIFF}}" else out.replace(k, "\0DIFF\0")
    out = out.replace("\0DIFF\0", subs["{{DIFF}}"])
    if "{{CHECKOUT}}" not in template:
        out = out.rstrip() + f"\n\nRepository checkout at the reviewed commit (read-only): {checkout}\n"
    return out


def claude_call(prompt: str, agents: Path, schema: Path, checkout: Path) -> dict:
    args = [
        str(CLAUDE), "-p", "--model", MODEL, "--effort", EFFORT, "--agents", agents.resolve().read_text(), "--tools", TOOLS,
        "--max-budget-usd", str(CALL_BUDGET_USD), "--output-format", "json",
        "--json-schema", schema.read_text(), "--no-session-persistence", "--strict-mcp-config",
        "--restricted", "--settings", str(SETTINGS), "--add-dir", str(checkout), "--add-dir", str(DIFFS),
        "--allowedTools", TOOLS, "--disallowedTools", DISALLOWED,
    ]
    env = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")}
    env["CLAUDE_CONFIG_DIR"] = str(PROFILE_DIR)
    scratch = tempfile.mkdtemp(prefix="leader-", dir=TMP)
    started = time.time()
    try:
        proc = subprocess.run(args, input=prompt, cwd=scratch, env=env, capture_output=True, text=True, timeout=TIMEOUT_S)
        stdout, stderr, status = proc.stdout, proc.stderr, proc.returncode
    except subprocess.TimeoutExpired as e:
        stdout = e.stdout.decode() if isinstance(e.stdout, bytes) else (e.stdout or "")
        stderr, status = "timeout", -1
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    rec = {"wall_ms": int((time.time() - started) * 1000), "status": status}
    try:
        raw = json.loads(stdout)
    except Exception:
        raw = None
    so = None
    if raw is not None:
        so = raw.get("structured_output")
        rec.update({"total_cost_usd": raw.get("total_cost_usd"), "duration_ms": raw.get("duration_ms"),
                    "num_turns": raw.get("num_turns"), "is_error": raw.get("is_error"),
                    "subtype": raw.get("subtype"), "usage": raw.get("usage"), "model_usage": raw.get("modelUsage"),
                    "result_text": raw.get("result")})
    rec["ok"] = raw is not None and not raw.get("is_error") and isinstance(so, dict)
    rec["output"] = so if rec["ok"] else None
    if not rec["ok"]:
        rec["stderr_tail"] = (stderr or "")[-2000:]
        rec["stdout_tail"] = (stdout or "")[-3000:]
    return rec


def total_spend() -> float:
    t = 0.0
    for p in RUNS.rglob("*.json"):
        try:
            d = json.loads(p.read_text())
        except Exception:
            continue
        if isinstance(d, dict):
            t += float(d.get("total_cost_usd") or 0)
    return t


def log_failure(out_dir: Path, msg: str) -> None:
    with open(out_dir / "failures.log", "a") as f:
        f.write(f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}\n")


def run_one(case: dict, a, template: str) -> str:
    out_dir = RUNS / a.label
    out = out_dir / f"{case['id']}.json"
    if not a.dry_run:
        out_dir.mkdir(parents=True, exist_ok=True)
        if out.exists():
            return "skip"
        with _budget_lock:
            spent = total_spend()
            if spent >= a.total_stop_usd:
                raise SystemExit(f"STOP: running total ${spent:.2f} reached ${a.total_stop_usd}")
    head, base = case["head"], case["base"]
    checkout, diff_path = ensure_checkout(head), ensure_diff(base, head)
    prompt = build_prompt(template, case, checkout, diff_path)
    if a.dry_run:
        return f"dry-run prompt_chars={len(prompt)}"
    rec = {"format": "leader/1", "case": case["id"], "kind": case["kind"], "label": a.label, "model": MODEL,
           "effort": EFFORT, "reviewed_commit": head, "base_commit": base, "prompt_chars": len(prompt),
           "prompt_sha256": sha(a.prompt), "agents_sha256": sha(a.agents), "schema_sha256": sha(a.schema)}
    rec.update(claude_call(prompt, a.agents, a.schema, checkout))
    if not rec["ok"]:
        log_failure(out_dir, f"{case['id']} failed status={rec['status']} {rec.get('stderr_tail', '')[-200:]!r}")
        failed = out_dir / "failed"
        failed.mkdir(exist_ok=True)
        (failed / f"{case['id']}.{int(time.time())}.json").write_text(json.dumps(rec, indent=2, ensure_ascii=False))
        return f"fail ${float(rec.get('total_cost_usd') or 0):.2f}"
    out.write_text(json.dumps(rec, indent=2, ensure_ascii=False))
    return f"ok ${float(rec.get('total_cost_usd') or 0):.2f} {rec['wall_ms'] / 1000:.0f}s turns={rec.get('num_turns')}"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", required=True, help="all | clean | escaped | comma-separated ids")
    ap.add_argument("--label", required=True)
    ap.add_argument("--prompt", type=Path, default=HERE / "leader-prompt-v1.md")
    ap.add_argument("--agents", type=Path, default=HERE / "agents-v1.json")
    ap.add_argument("--schema", type=Path, default=HERE / "output-schema.json")
    ap.add_argument("--parallel-cases", type=int, default=1)
    ap.add_argument("--total-stop-usd", type=float, default=float(os.environ.get("LEADER_TOTAL_STOP_USD", "60")))
    ap.add_argument("--dry-run", action="store_true", help="build prompts, print sizes, no model call")
    a = ap.parse_args()
    cases = load_cases()
    if a.cases == "all":
        ids = list(cases)
    elif a.cases in ("clean", "escaped"):
        ids = [i for i, c in cases.items() if c["kind"] == a.cases]
    else:
        ids = a.cases.split(",")
        missing = [i for i in ids if i not in cases]
        if missing:
            raise SystemExit(f"unknown cases: {missing}")
    if a.prompt.exists():
        template = a.prompt.read_text()
    elif a.dry_run:
        template = STUB
        print(f"prompt {a.prompt} missing: using stub template for the dry run")
    else:
        raise SystemExit(f"missing prompt {a.prompt}")
    if not a.dry_run:
        for p in (a.agents, a.schema):
            if not p.exists():
                raise SystemExit(f"missing {p}")
    stop, streak = threading.Event(), [0]

    def go(cid: str) -> None:
        if stop.is_set():
            return
        try:
            status = run_one(cases[cid], a, template)
        except SystemExit as e:
            print(f"{time.strftime('%H:%M:%S')} {e}", flush=True)
            stop.set()
            return
        except Exception as e:
            RUNS.joinpath(a.label).mkdir(parents=True, exist_ok=True)
            log_failure(RUNS / a.label, f"{cid} exception {e!r}")
            status = f"fail {e!r}"
        print(f"{time.strftime('%H:%M:%S')} {cid}: {status}" + ("" if a.dry_run else f" | total ${total_spend():.2f}"), flush=True)
        if status.startswith("fail"):
            streak[0] += 1
            if streak[0] >= 4:
                print("STOP: 4 failures in a row", flush=True)
                stop.set()
        elif status != "skip":
            streak[0] = 0

    with ThreadPoolExecutor(max_workers=max(1, a.parallel_cases)) as ex:
        list(ex.map(go, ids))


if __name__ == "__main__":
    main()
