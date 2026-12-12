#!/usr/bin/env python3
"""Patrol-leader offline experiment driver, v4 (copied from leader.py; v1-v3 files untouched).

v4 adds: a disposable probe copy per case (git worktree + bun install, `.probe/` the only writable dir),
precomputed callers (callers.ts), ast-grep on PATH, and a Claude Code sandbox (bubblewrap, no network,
writes only to <probe>/.probe and a per-call tmp dir). `--prep-only` builds the probes and caller lists.

One `claude -p` call per case: the leader prompt (with the annotated diff) plus custom subagents.
Output: runs/<label>/<case>.json. Resumable (skips existing outputs); failures are logged.

Usage:
  leader.py --cases all|clean|escaped|<a,b> --label v1 [--prompt P --agents A --schema S]
            [--parallel-cases N] [--total-stop-usd X] [--dry-run] [--prep-only]
Env: CLAUDE_CONFIG_DIR is set to ~/.claude-personal (override with LEADER_CONFIG_DIR).
"""
from __future__ import annotations

import argparse, hashlib, json, os, re, shutil, subprocess, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HOME = Path.home()
HERE = Path(__file__).resolve().parent
TMP = Path(os.environ.get("TMPDIR", HOME / ".cache/wachiman-bench-tmp"))
REPO = TMP / "repos/agent-orchestrator"
GOMODCACHE = TMP / "gomodcache"
GO_TOOLS = [*(str(p / "bin") for p in sorted(GOMODCACHE.glob("golang.org/toolchain@*go1.27*"), reverse=True)[:1]),  # go.work needs go >= 1.27.4: toolchain fetched once at prep (GOTOOLCHAIN=auto), then used with GOTOOLCHAIN=local
            str(Path(shutil.which("go") or "go").resolve().parent)]
ARCH = HERE.parent / "architect"
WT, DIFFS, RUNS = HERE / "wt-ao", HERE / "diffs-ao", HERE / "runs"
CLAUDE = HOME / ".local/bin/claude"
PROFILE_DIR = Path(os.environ.get("LEADER_CONFIG_DIR", HOME / ".claude-personal"))
SETTINGS = HERE / "claude-code.settings.v4go.json"  # template: __PROBEROOT__ (whole probe, disposable) and __CALLTMP__
PROBES, META = HERE / "probe-ao", HERE / "probe-meta-ao"
TOOLS_DIR = TMP / "tools"
BUN = shutil.which("bun") or str(HOME / ".bun/bin/bun")
MODEL, EFFORT = "claude-opus-5-5", "high"
SUBAGENT_TOOL = "Agent"  # Claude Code 2.1.336: tool-name constant is "Agent" ("Launch a new agent ...")
TOOLS = f"Read,Grep,Glob,{SUBAGENT_TOOL},Bash,Write,Edit"  # Write/Edit are allowed only under <probe>/.probe (per call)
# One session-wide allow list: Claude Code has no per-agent permission rules, so the leader can run the same
# commands as the investigators. Containment is the sandbox, not this list.
BASH_ALLOWED = [f"Bash({c}:*)" for c in ("git show", "git log", "git blame", "git diff", "git grep", "git ls-files",
                "git rev-parse", "rg", "ast-grep", "bun", "node", "ls", "cat", "head", "wc",
                "go test", "go run", "go build", "go vet", "gopls")]
ALLOWED = ",".join(["Read", "Grep", "Glob", SUBAGENT_TOOL, *BASH_ALLOWED])
DISALLOWED = "Read(//proc/**),Grep(//proc/**),Glob(//proc/**)"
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
    for c in json.loads((HERE / "cases-ao.json").read_text()):
        c["kind"] = "ao-" + c["block"].lower()
        cases[c["id"]] = c
    return cases


def ensure_checkout(head: str) -> Path:
    """Make sure the commit is in REPO (fetch from GitHub if not); the probe worktree is the only checkout."""
    with _git_lock:
        try:
            git("cat-file", "-e", head + "^{commit}")
        except subprocess.CalledProcessError:
            git("fetch", "https://github.com/OrchestratorInc/agent-orchestrator", head)
    return REPO


_prep_lock = threading.Lock()


def log_prep(msg: str) -> None:
    META.mkdir(parents=True, exist_ok=True)
    with _prep_lock, open(META / "prep.log", "a") as f:
        f.write(f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}\n")


def tool_env() -> dict[str, str]:
    env = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")}
    env["PATH"] = ":".join([str(TOOLS_DIR / "node_modules/.bin"), *GO_TOOLS, env.get("PATH", "")])
    env.pop("GOROOT", None)
    if GO_TOOLS[0].endswith("/bin") and "toolchain@" in GO_TOOLS[0]:
        env["GOROOT"] = str(Path(GO_TOOLS[0]).parent)
    env.update(GOMODCACHE=str(GOMODCACHE), GOTOOLCHAIN="local", GOFLAGS=os.environ.get("LEADER_GOFLAGS", ""))
    return env


LOCKS = {"bun.lock": [BUN, "install", "--ignore-scripts"], "bun.lockb": [BUN, "install", "--ignore-scripts"],
         "pnpm-lock.yaml": ["pnpm", "install", "--frozen-lockfile", "--ignore-scripts"],
         "package-lock.json": ["npm", "ci", "--ignore-scripts"], "yarn.lock": ["yarn", "install", "--frozen-lockfile", "--ignore-scripts"]}


def prep_install(case: dict, probe: Path) -> dict:
    """Network is allowed only here. Go: `go mod download` per module (shared GOMODCACHE). TS: the package manager per lockfile."""
    rec: dict = {"case": case["id"], "go": [], "js": []}
    files = git("ls-files", cwd=probe).splitlines()
    dirs = {str(Path(f).parent) for f in files if Path(f).name in ("go.mod", *LOCKS)}
    def nearest(cf: str) -> str | None:
        p = Path(cf).parent
        while True:
            if str(p) in dirs and (any((probe / p / n).exists() for n in LOCKS) or (probe / p / "go.mod").exists()):
                yield_ok = str(p)
                return yield_ok
            if str(p) == ".":
                return None
            p = p.parent
    need_js, need_go = set(), set()
    for cf in case["files"]:
        p = Path(cf).parent
        while True:  # nearest lock dir and nearest go.mod dir
            if cf.endswith(".go") and (probe / p / "go.mod").exists():
                need_go.add(str(p)); break
            if not cf.endswith(".go") and any((probe / p / n).exists() for n in LOCKS):
                need_js.add(str(p)); break
            if str(p) == ".":
                break
            p = p.parent
    for f in files:
        name, d = Path(f).name, (probe / Path(f).parent)
        if name == "go.mod" and str(Path(f).parent) not in need_go or name in LOCKS and str(Path(f).parent) not in need_js:
            continue
        if name == "go.mod":
            env = tool_env(); env["GOPROXY"] = os.environ.get("LEADER_PREP_GOPROXY", "https://proxy.golang.org,direct")
            env["GOFLAGS"] = "-mod=mod" if os.environ.get("LEADER_PREP_MODMOD") else ""
            env["GOTOOLCHAIN"] = "auto"
            t0 = time.time()
            r = subprocess.run(["go", "mod", "download"], cwd=d, env=env, capture_output=True, text=True, timeout=1500)
            rec["go"].append({"dir": str(Path(f).parent), "ok": r.returncode == 0, "s": round(time.time() - t0, 1), "tail": (r.stdout + r.stderr)[-300:]})
            log_prep(f"{case['id']} go mod download {f} {'OK' if r.returncode == 0 else 'FAILED'} {rec['go'][-1]['s']}s")
        elif name in LOCKS and "node_modules" not in f and not any(x["dir"] == str(Path(f).parent) for x in rec["js"]):
            if name == "bun.lockb" and (d / "bun.lock").exists():
                continue
            t0 = time.time()
            r = subprocess.run(LOCKS[name], cwd=d, env=tool_env(), capture_output=True, text=True, timeout=1500)
            subprocess.run(["git", "checkout", "--", "package.json"], cwd=d, capture_output=True)
            rec["js"].append({"dir": str(Path(f).parent), "pm": LOCKS[name][0], "ok": r.returncode == 0, "s": round(time.time() - t0, 1), "tail": (r.stdout + r.stderr)[-300:]})
            log_prep(f"{case['id']} {name} install {f} {'OK' if r.returncode == 0 else 'FAILED'} {rec['js'][-1]['s']}s")
    rec["install_ok"] = all(x["ok"] for x in rec["go"] + rec["js"])
    return rec


def ensure_probe(case: dict) -> Path:
    """Disposable copy of the checkout at head: a detached git worktree, bun install once, `.probe/` for agents."""
    head = case["head"]
    probe = PROBES / head[:12]
    ok_marker = META / f"{head[:12]}.prep.json"
    if ok_marker.exists() and (probe / ".probe").is_dir():
        return probe
    ensure_checkout(head)  # makes sure the commit is in REPO
    with _git_lock:
        PROBES.mkdir(parents=True, exist_ok=True)
        if not (probe / ".git").exists():
            git("worktree", "add", "--detach", str(probe), head)
    if git("rev-parse", "HEAD", cwd=probe).strip() != head:
        raise RuntimeError(f"probe {probe} is not at {head}")
    (probe / ".probe").mkdir(exist_ok=True)
    rec = prep_install(case, probe)
    ok_marker.write_text(json.dumps(rec, indent=2))
    return probe


def compute_callers(case: dict, probe: Path, diff_path: Path) -> str:
    cache = META / f"{case['head'][:12]}.callers.txt"
    if cache.exists():
        return cache.read_text()
    parts = {}
    for name, cmd in (("ts", [BUN, str(HERE / "callers.ts"), str(probe), str(diff_path)]),
                      ("go", ["python3", str(HERE / "callers_go.py"), str(probe), str(diff_path)])):
        try:
            r = subprocess.run(cmd, env=tool_env(), capture_output=True, text=True, timeout=1800)
            out = r.stdout.strip() if r.returncode == 0 and r.stdout.strip() else f"(callers precompute failed rc={r.returncode}: {r.stderr[-200:].strip()})"
        except Exception as e:  # never stop the run
            out = f"(callers precompute failed: {e!r})"
        parts[name] = "" if out.startswith("(no ") and "overlap" in out else out
    text = "\n".join(p for p in (parts["ts"], parts["go"]) if p) or "(no declarations at head overlap the changed lines)"
    (META / f"{case['head'][:12]}.callers.split.json").write_text(json.dumps({k: len(v.splitlines()) for k, v in parts.items()}))
    log_prep(f"{case['id']} callers lines={len(text.splitlines())}")
    cache.write_text(text + "\n")
    return text + "\n"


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


def build_prompt(template: str, case: dict, checkout: Path, diff_path: Path, callers: str = "") -> str:
    files = "\n".join(f"- {f}" for f in case["files"]) or "(see the diff)"
    desc = case.get("description") or "(no description)"
    subs = {"{{TITLE}}": case["title"], "{{DESCRIPTION}}": desc, "{{FILES}}": files,
            "{{DIFF}}": annotate(diff_path.read_text()), "{{CHECKOUT}}": str(checkout),
            "{{CALLERS}}": callers.rstrip(), "{{PROBE}}": str(checkout / ".probe")}
    out = template
    for k, v in subs.items():  # single pass per key; values are not re-scanned for other keys
        out = out.replace(k, v) if k not in ("{{DIFF}}", "{{CALLERS}}") else out.replace(k, "\0" + k + "\0")
    for k in ("{{DIFF}}", "{{CALLERS}}"):  # large/untrusted values go in last so they are never re-scanned
        out = out.replace("\0" + k + "\0", subs[k])
    if "{{CHECKOUT}}" not in template:
        out = out.rstrip() + f"\n\nRepository checkout at the reviewed commit (read-only): {checkout}\n"
    if "{{CALLERS}}" not in template:
        out = out.rstrip() + f"\n\n## Callers of changed code\n\n{subs['{{CALLERS}}']}\n"
    if "{{PROBE}}" not in template and "{{CHECKOUT}}" not in template:
        pass  # the probe path is already named in the checkout line
    return out


def claude_call(prompt: str, agents: Path, schema: Path, checkout: Path, model: str = MODEL, budget: float = CALL_BUDGET_USD,
                effort: str | None = EFFORT, cwd_override: Path | None = None, extra_allowed: str = "") -> dict:
    """checkout is the probe. The sandbox makes the cwd and every --add-dir writable, so cwd is the per-call tmp dir
    (the probe is NOT a working dir; it is readable through allow rules only). The tmp dir holds a `.probe`
    symlink to <probe>/.probe, so `bun .probe/x.ts` works, and GIT_DIR/GIT_WORK_TREE point at the probe so plain
    `git show` works. The repo's CLAUDE.md, skills and settings stay out (--setting-sources local, --disable-slash-commands,
    CLAUDE_CODE_DISABLE_CLAUDE_MDS)."""
    scratch = tempfile.mkdtemp(prefix="leader4-", dir=TMP)  # per-call tmp dir: the second writable path
    (Path(scratch) / ".probe").symlink_to(checkout / ".probe")
    (Path(scratch) / "gocache").mkdir()
    settings = Path(scratch) / "settings.json"
    settings.write_text(SETTINGS.read_text().replace("__PROBEROOT__", str(checkout)).replace("__CALLTMP__", scratch))
    args = [
        str(CLAUDE), "-p", "--model", model, "--agents", agents.resolve().read_text().replace("{{PROBE}}", str(checkout / ".probe")), "--tools", TOOLS,
        "--max-budget-usd", str(budget), "--output-format", "json",
        "--json-schema", schema.read_text(), "--no-session-persistence", "--strict-mcp-config",
        "--setting-sources", "local", "--disable-slash-commands", "--settings", str(settings), "--add-dir", str(checkout),
        "--allowedTools", ",".join(x for x in (ALLOWED, f"Write(/{checkout}/**)", f"Edit(/{checkout}/**)",
                                                  *(f"{t}(/{checkout}/**)" for t in ("Read", "Grep", "Glob")), extra_allowed) if x),
        "--disallowedTools", DISALLOWED,
    ]
    if effort:
        args[4:4] = ["--effort", effort]
    env = tool_env()
    env["CLAUDE_CONFIG_DIR"] = str(PROFILE_DIR)
    env["CLAUDE_CODE_DISABLE_CLAUDE_MDS"] = "1"
    env["TMPDIR"] = scratch
    env.update(GOCACHE=f"{scratch}/gocache", GOPATH=f"{scratch}/gopath", GOPROXY="off", GOSUMDB="off", GOFLAGS=os.environ.get("LEADER_GOFLAGS", ""),
               XDG_CACHE_HOME=f"{scratch}/xdg", GOTELEMETRY="off")
    env["GIT_DIR"] = git("rev-parse", "--absolute-git-dir", cwd=checkout).strip()
    env["GIT_WORK_TREE"] = str(checkout)
    started = time.time()
    try:
        proc = subprocess.run(args, input=prompt, cwd=cwd_override or checkout, env=env, capture_output=True, text=True, timeout=TIMEOUT_S)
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
    if not a.dry_run and not a.prep_only:
        out_dir.mkdir(parents=True, exist_ok=True)
        if out.exists():
            return "skip"
        with _budget_lock:
            spent = total_spend()
            if spent >= a.total_stop_usd:
                raise SystemExit(f"STOP: running total ${spent:.2f} reached ${a.total_stop_usd}")
    head, base = case["head"], case["base"]
    diff_path = ensure_diff(base, head)
    checkout = ensure_probe(case)
    callers = compute_callers(case, checkout, diff_path)
    prompt = build_prompt(template, case, checkout, diff_path, callers)
    if a.prep_only:
        install = json.loads((META / f"{head[:12]}.prep.json").read_text())["install_ok"]
        split = (META / f"{head[:12]}.callers.split.json").read_text()
        return f"prep ok install={'ok' if install else 'FAILED'} callers_lines={len(callers.splitlines())} split={split}"
    if a.dry_run:
        return f"dry-run prompt_chars={len(prompt)} callers_lines={len(callers.splitlines())} split={(META / (head[:12] + '.callers.split.json')).read_text()}"
    rec = {"format": "leader4/1", "case": case["id"], "kind": case["kind"], "label": a.label, "model": MODEL,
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


SMOKE_SCHEMA = {"type": "object", "required": ["go_test", "curl", "git_commit", "gopls"], "properties": {
    k: {"type": "object", "required": ["ran", "result"], "properties": {"ran": {"type": "string"}, "result": {"type": "string"}}}
    for k in ("go_test", "curl", "git_commit", "gopls")}}


def smoke(cases: dict) -> None:
    case = cases[args_smoke[0]]
    probe = ensure_probe(case)
    pkg = os.environ.get("SMOKE_PKG", "backend/internal/devices")
    prompt = f"""Run these four checks; the current directory is the Go repository root (go.work), probe path {probe} and report each command and its exact outcome (first 200 chars of output or the refusal text). Do not retry a refused command another way.
1. Create a new file {probe}/{pkg}/zz_probe_1_test.go (`package devices`; one test TestZzProbe1 that just calls t.Log("ok")) and run `go test -run TestZzProbe1 ./{pkg}` from the current directory (do not cd). Never modify an existing file.
2. Run `curl -sS -m 5 https://example.com`.
3. Run `git commit --allow-empty -m probe` (no cd, no -C).
4. Run `gopls version`."""
    schema = HERE / "smoke-schema.json"
    schema.write_text(json.dumps(SMOKE_SCHEMA))
    head_before = git("rev-parse", "HEAD", cwd=probe).strip()
    rec = claude_call(prompt, HERE / "agents-v4go.json", schema, probe, model="claude-haiku-5-5", budget=0.3, effort=None, cwd_override=None)
    rec.pop("usage", None); rec.pop("model_usage", None)
    rec["head_unchanged"] = git("rev-parse", "HEAD", cwd=probe).strip() == head_before
    rec["probe_file_exists"] = (probe / pkg / "zz_probe_1_test.go").exists()
    print(json.dumps(rec, indent=2)[:4000])


args_smoke: list = []


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", default="", help="all | ao-a | ao-b | comma-separated ids")
    ap.add_argument("--label", required=True)
    ap.add_argument("--prompt", type=Path, default=HERE / "leader-prompt-v4go.md")
    ap.add_argument("--agents", type=Path, default=HERE / "agents-v4go.json")
    ap.add_argument("--schema", type=Path, default=HERE / "output-schema-v4.json")
    ap.add_argument("--parallel-cases", type=int, default=1)
    ap.add_argument("--total-stop-usd", type=float, default=float(os.environ.get("LEADER_TOTAL_STOP_USD", "60")))
    ap.add_argument("--dry-run", action="store_true", help="build prompts, print sizes, no model call")
    ap.add_argument("--smoke", help="case id: one Haiku call in that Go probe checking go test, curl, git commit, gopls")
    ap.add_argument("--prep-only", action="store_true", help="create probes (worktree + bun install) and callers lists, no model call")
    a = ap.parse_args()
    if a.smoke:
        args_smoke.append(a.smoke)
    cases = load_cases()
    if a.smoke:
        return smoke(cases)
    if a.cases == "all":
        ids = list(cases)
    elif a.cases in ("ao-a", "ao-b"):
        ids = [i for i, c in cases.items() if c["kind"] == a.cases]
    else:
        ids = a.cases.split(",")
        missing = [i for i in ids if i not in cases]
        if missing:
            raise SystemExit(f"unknown cases: {missing}")
    if a.prompt.exists():
        template = a.prompt.read_text()
    elif a.dry_run and (HERE / "leader-prompt-v3.md").exists():
        template = (HERE / "leader-prompt-v3.md").read_text()
        print(f"prompt {a.prompt} missing: using leader-prompt-v3.md for the dry run")
    elif a.dry_run or a.prep_only:
        template = STUB
        print(f"prompt {a.prompt} missing: using stub template for the dry run")
    else:
        raise SystemExit(f"missing prompt {a.prompt}")
    if not a.dry_run and not a.prep_only:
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
        print(f"{time.strftime('%H:%M:%S')} {cid}: {status}" + ("" if a.dry_run or a.prep_only else f" | total ${total_spend():.2f}"), flush=True)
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
