#!/usr/bin/env python3
"""Architect + workers offline experiment driver (call shape copied from hunter.py).

Per (case, rep): one architect call over the first reviewer's stored run, then up to 3
parallel worker calls. Output: runs/rep<N>/<case>.json. Resumable; failures are logged.
Inputs are read with `git show` from the benchmarks checkout (never modified).

Usage: architect.py --cases <a,b|all> --reps 1,2 --parallel-cases N
Env: ARCH_TOTAL_STOP_USD (default 36), ARCH_CONFIG_DIR (default ~/.claude-personal).
"""
from __future__ import annotations

import argparse, csv, hashlib, io, json, os, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HOME = Path.home()
HERE = Path(__file__).resolve().parent
TMP = Path(os.environ.get("TMPDIR", HOME / ".cache/wachiman-bench-tmp"))
BENCH = HOME / "Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks"
BENCH_REF = "origin/main"
JUDGE = "t3code/judge-experiment"
REPO = TMP / "repos/t3code"
WT = HERE / "wt"
DIFFS = HERE / "diffs"
RUNS = HERE / "runs"
CLAUDE = HOME / ".local/bin/claude"
PROFILE_DIR = Path(os.environ.get("ARCH_CONFIG_DIR", HOME / ".claude-personal"))
SETTINGS = HERE / "claude-code.settings.json"
ARCH_PROMPT = HERE / "architect-prompt-v1.md"
WORKER_PROMPT = HERE / "worker-prompt-v1.md"
MODEL, EFFORT = "claude-sonnet-5-5", "high"
TOOLS = "Read,Grep,Glob"
DISALLOWED = "Bash,Read(//proc/**),Grep(//proc/**),Glob(//proc/**)"
CALL_BUDGET_USD = 0.8
TOTAL_STOP_USD = float(os.environ.get("ARCH_TOTAL_STOP_USD", "36"))
MAX_TASKS = 3
TIMEOUT_S = 30 * 60
INPUT_DIR = {1: "baseline", 2: "baseline-run2"}

ARCH_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["danger", "reason", "tasks"],
    "properties": {
        "danger": {"type": "integer", "minimum": 0, "maximum": 3},
        "reason": {"type": "string"},
        "tasks": {"type": "array", "items": {
            "type": "object", "additionalProperties": False,
            "required": ["start", "question", "why", "open_also"],
            "properties": {
                "start": {"type": "string"}, "question": {"type": "string"}, "why": {"type": "string"},
                "open_also": {"type": "array", "items": {"type": "string"}},
            }}},
    },
}
WORKER_SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["verdict", "steps", "summary", "location"],
    "properties": {
        "verdict": {"type": "string", "enum": ["breaks", "safe", "cannot_tell"]},
        "steps": {"type": "array", "items": {"type": "string"}},
        "summary": {"type": "string"}, "location": {"type": "string"},
    },
}

_git_lock = threading.Lock()
_budget_lock = threading.Lock()


def git(*args: str, cwd: Path = REPO) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def bench_show(path: str) -> str:
    return subprocess.run(["git", "show", f"{BENCH_REF}:{path}"], cwd=BENCH, check=True, capture_output=True, text=True).stdout


def sha(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def ensure_checkout(head: str) -> Path:
    path = WT / head[:12]
    with _git_lock:
        if not (path / ".git").exists():
            WT.mkdir(parents=True, exist_ok=True)
            try:
                git("cat-file", "-e", head + "^{commit}")
            except subprocess.CalledProcessError:
                git("fetch", "https://github.com/niway-dev/t3code", head)
            git("worktree", "add", "--detach", str(path), head)
        got = git("rev-parse", "HEAD", cwd=path).strip()
    if got != head:
        raise RuntimeError(f"checkout {path} at {got}, expected {head}")
    return path


def ensure_diff(base: str, head: str) -> Path:
    DIFFS.mkdir(parents=True, exist_ok=True)
    path = DIFFS / f"{head[:12]}.diff"
    with _git_lock:
        if not path.exists():
            tmp = path.with_suffix(".tmp")
            tmp.write_text(git("diff", "--no-color", base, head))
            tmp.replace(path)
    return path


def fmt_findings(findings: list[dict]) -> str:
    if not findings:
        return "(none)"
    return "\n\n".join(
        f"[{i}] {f.get('path')}:{f.get('line')} ({f.get('severity')}) {f.get('title')}\n    {f.get('body', '').strip()}"
        for i, f in enumerate(findings))


def fmt_contracts(contracts: list[dict]) -> str:
    if not contracts:
        return "(none)"
    return "\n\n".join(f"[{i}] {json.dumps(c, indent=2, ensure_ascii=False)}" for i, c in enumerate(contracts))


def change_header(run: dict, checkout: Path, diff_path: Path) -> str:
    ch = run["change"]
    files = run.get("coverage", {}).get("expected", [])
    return (
        f"## The change\n\n- Reviewed commit: {ch['head']['sha']}\n- Parent: {ch['base']['sha']}\n"
        f"- Title: {ch.get('title', '')}\n- Repository checkout at the reviewed commit: {checkout}\n"
        f"- Full diff (reviewed commit against its parent): {diff_path}\n- Changed files:\n"
        + ("\n".join(f"  - `{f}`" for f in files) or "  (see the diff)") + "\n")


def architect_prompt(run, checkout, diff_path) -> str:
    return (ARCH_PROMPT.read_text().rstrip() + "\n\n" + change_header(run, checkout, diff_path)
            + "\n## First reviewer's findings\n\n" + fmt_findings(run.get("findings", []))
            + "\n\n## First reviewer's contract notes\n\n" + fmt_contracts(run.get("contracts", [])) + "\n")


def worker_prompt(run, checkout, diff_path, task) -> str:
    also = "\n".join(f"  - {o}" for o in task.get("open_also", [])) or "  (none named)"
    return (WORKER_PROMPT.read_text().rstrip() + "\n\n" + change_header(run, checkout, diff_path)
            + f"\n## Your task\n\n- Start at: {task['start']}\n- Question: {task['question']}\n"
            f"- Why the lead asks: {task['why']}\n- Also open:\n{also}\n")


def claude_call(prompt: str, schema: dict, checkout: Path, diff_dir: Path) -> dict:
    args = [
        str(CLAUDE), "-p", "--model", MODEL, "--effort", EFFORT, "--max-budget-usd", str(CALL_BUDGET_USD),
        "--restricted", "--strict-mcp-config", "--tools", TOOLS, "--settings", str(SETTINGS),
        "--add-dir", str(checkout), "--add-dir", str(diff_dir),
        "--allowedTools", TOOLS, "--disallowedTools", DISALLOWED,
        "--no-session-persistence", "--output-format", "json", "--json-schema", json.dumps(schema),
    ]
    env = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")}
    env["CLAUDE_CONFIG_DIR"] = str(PROFILE_DIR)
    scratch = tempfile.mkdtemp(prefix="architect-", dir=TMP)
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
        rec.update({"cost_usd": raw.get("total_cost_usd"), "duration_ms": raw.get("duration_ms"),
                    "num_turns": raw.get("num_turns"), "is_error": raw.get("is_error"),
                    "subtype": raw.get("subtype"), "usage": raw.get("usage"), "model_usage": raw.get("modelUsage"),
                    "result_text": raw.get("result")})
    ok = raw is not None and not raw.get("is_error") and isinstance(so, dict)
    rec["ok"] = ok
    rec["output"] = so if ok else None
    if not ok:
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


def case_ids() -> list[str]:
    rows = csv.DictReader(io.StringIO(bench_show(f"{JUDGE}/cases-new.tsv")), delimiter="\t")
    return [r["id"] for r in rows]


def log_failure(out_dir: Path, msg: str) -> None:
    with open(out_dir / "failures.log", "a") as f:
        f.write(f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {msg}\n")


def run_one(case: str, rep: int) -> str:
    out_dir = RUNS / f"rep{rep}"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{case}.json"
    if out.exists():
        return "skip"
    with _budget_lock:
        spent = total_spend()
        if spent >= TOTAL_STOP_USD:
            raise SystemExit(f"STOP: running total ${spent:.2f} reached ${TOTAL_STOP_USD}")
    started = time.time()
    run = json.loads(bench_show(f"{JUDGE}/runs/{INPUT_DIR[rep]}/{case}.json"))
    head, base = run["change"]["head"]["sha"], run["change"]["base"]["sha"]
    checkout, diff_path = ensure_checkout(head), ensure_diff(base, head)
    rec = {
        "format": "architect-workers/1", "case": case, "rep": rep, "model": MODEL, "effort": EFFORT,
        "input": f"{JUDGE}/runs/{INPUT_DIR[rep]}/{case}.json", "reviewed_commit": head, "base_commit": base,
        "architect_prompt_sha256": sha(ARCH_PROMPT), "worker_prompt_sha256": sha(WORKER_PROMPT),
    }
    arch = claude_call(architect_prompt(run, checkout, diff_path), ARCH_SCHEMA, checkout, DIFFS)
    rec["architect"] = arch
    cost = float(arch.get("cost_usd") or 0)
    rec["tasks"] = []
    if not arch["ok"]:
        log_failure(out_dir, f"{case} architect failed status={arch['status']} {arch.get('stderr_tail', '')[-200:]!r}")
        failed = out_dir / "failed"
        failed.mkdir(exist_ok=True)
        rec["total_cost_usd"] = cost
        (failed / f"{case}.{int(started)}.json").write_text(json.dumps(rec, indent=2, ensure_ascii=False))
        return f"fail architect ${cost:.2f}"
    o = arch["output"]
    tasks = o["tasks"][:MAX_TASKS] if o["danger"] >= 2 else []
    rec["danger"], rec["tasks_dropped_by_code"] = o["danger"], len(o["tasks"]) - len(tasks)

    def work(t: dict) -> dict:
        w = claude_call(worker_prompt(run, checkout, diff_path, t), WORKER_SCHEMA, checkout, DIFFS)
        if not w["ok"]:
            log_failure(out_dir, f"{case} worker failed start={t['start']} status={w['status']} {w.get('stderr_tail', '')[-200:]!r}")
        return {"task": t, "worker": w}

    with ThreadPoolExecutor(max_workers=MAX_TASKS) as ex:
        rec["tasks"] = list(ex.map(work, tasks))
    cost += sum(float(t["worker"].get("cost_usd") or 0) for t in rec["tasks"])
    rec["total_cost_usd"] = cost
    rec["wall_ms"] = int((time.time() - started) * 1000)
    out.write_text(json.dumps(rec, indent=2, ensure_ascii=False))
    return f"ok danger={o['danger']} tasks={len(tasks)} ${cost:.2f} {rec['wall_ms']/1000:.0f}s"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cases", required=True, help="comma-separated case ids or 'all'")
    ap.add_argument("--reps", default="1,2")
    ap.add_argument("--parallel-cases", type=int, default=1)
    a = ap.parse_args()
    ids = case_ids() if a.cases == "all" else a.cases.split(",")
    reps = [int(r) for r in a.reps.split(",")]
    for r in reps:
        if r not in INPUT_DIR:
            raise SystemExit(f"rep must be 1 or 2, got {r}")
    stop, streak = threading.Event(), [0]
    jobs = [(c, r) for r in reps for c in ids]

    def go(job):
        c, r = job
        if stop.is_set():
            return
        try:
            status = run_one(c, r)
        except SystemExit as e:
            print(f"{time.strftime('%H:%M:%S')} {e}", flush=True)
            stop.set()
            return
        except Exception as e:
            (RUNS / f"rep{r}").mkdir(parents=True, exist_ok=True)
            log_failure(RUNS / f"rep{r}", f"{c} exception {e!r}")
            status = f"fail {e!r}"
        print(f"{time.strftime('%H:%M:%S')} {c} rep{r}: {status} | total ${total_spend():.2f}", flush=True)
        if status.startswith("fail"):
            streak[0] += 1
            if streak[0] >= 6:
                print("STOP: 6 failures in a row", flush=True)
                stop.set()
        elif status != "skip":
            streak[0] = 0

    with ThreadPoolExecutor(max_workers=max(1, a.parallel_cases)) as ex:
        list(ex.map(go, jobs))


if __name__ == "__main__":
    main()
