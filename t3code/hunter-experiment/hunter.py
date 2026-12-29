#!/usr/bin/env python3
"""Hazard hunter driver: one `claude -p` call per (case, config, repetition).

Adapted from ../judge-experiment/judge.py (same call shape, copied, not imported).
Each call reads the first reviewer's stored run 1 for a case from
../judge-experiment/runs/baseline/<case id>.json, the reviewed commit's detached
worktree and its diff, and answers with a verdict list.

Outputs go to runs/<config>-rep<N>/<case id>.json. Resumable: an existing output
is skipped. A failed call is logged to runs/<config>-rep<N>/failures.log, its raw
output saved under runs/<config>-rep<N>/failed/, and the driver moves on.

Environment: HUNTER_FORK (default /tmp/t3code-fork), HUNTER_WORK (default
/tmp/t3code-hunter), HUNTER_TOTAL_STOP_USD (default 45).
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
JUDGE_DIR = HERE.parent / "judge-experiment"
FORK = Path(os.environ.get("HUNTER_FORK", "/tmp/t3code-fork"))
WORK = Path(os.environ.get("HUNTER_WORK", "/tmp/t3code-hunter"))
CLAUDE = Path.home() / ".local/bin/claude"
PROFILE_DIR = Path.home() / ".wachiman/claude-personal"
SETTINGS = JUDGE_DIR / "claude-code.settings.json"
PROMPT = HERE / "hunter-prompt-v1.md"
CASES = JUDGE_DIR / "cases-new.tsv"
INPUTS = JUDGE_DIR / "runs" / "baseline"
TOOLS = "Read,Grep,Glob"
DISALLOWED = "Bash,Read(//proc/**),Grep(//proc/**),Glob(//proc/**)"
CALL_BUDGET_USD = 3.0
TOTAL_STOP_USD = float(os.environ.get("HUNTER_TOTAL_STOP_USD", "45"))
TIMEOUT_S = 40 * 60

CONFIGS = {
    "sonnet-high": ("claude-sonnet-5-5", "high"),
}

SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["verdicts"],
    "properties": {
        "verdicts": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["note_index", "verdict", "summary", "evidence"],
                "properties": {
                    "note_index": {"type": ["integer", "null"]},
                    "verdict": {"enum": ["breaks", "safe", "cannot_tell", "covered"]},
                    "item": {"type": "string"},
                    "summary": {"type": "string"},
                    "scenario": {"type": "string"},
                    "location": {"type": "string"},
                    "consequence": {"type": "string"},
                    "severity": {"enum": ["high", "medium", "low", "none"]},
                    "introduced_by_change": {"type": "boolean"},
                    "safe_line": {"type": "string"},
                    "missing": {"type": "string"},
                    "covered_by": {"type": ["integer", "null"]},
                    "evidence": {"type": "array", "items": {"type": "string"}},
                },
            },
        }
    },
}

_git_lock = threading.Lock()  # worktree creation touches shared git metadata


def git(*args: str, cwd: Path = FORK) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout


def ensure_checkout(sha: str) -> Path:
    path = WORK / f"wt-{sha[:12]}"
    with _git_lock:
        if not (path / ".git").exists():
            WORK.mkdir(parents=True, exist_ok=True)
            git("worktree", "add", "--detach", str(path), sha)
        head = git("rev-parse", "HEAD", cwd=path).strip()
    if head != sha:
        raise RuntimeError(f"checkout {path} is at {head}, expected {sha}")
    return path


def ensure_diff(base: str, head: str) -> Path:
    d = WORK / "diffs"
    d.mkdir(parents=True, exist_ok=True)
    path = d / f"{head[:12]}.diff"
    with _git_lock:
        if not path.exists():
            tmp = path.with_suffix(".tmp")
            tmp.write_text(git("diff", "--no-color", base, head))
            tmp.replace(path)
    return path


def fmt_findings(findings: list[dict]) -> str:
    if not findings:
        return "(none)"
    out = []
    for i, f in enumerate(findings):
        out.append(
            f"[{i}] {f.get('path')}:{f.get('line')} ({f.get('severity')}) {f.get('title')}\n    {f.get('body', '').strip()}"
        )
    return "\n\n".join(out)


def fmt_contracts(contracts: list[dict]) -> str:
    if not contracts:
        return "(none)"
    return "\n\n".join(f"[{i}] {json.dumps(c, indent=2, ensure_ascii=False)}" for i, c in enumerate(contracts))


def build_prompt(template: str, run: dict, checkout: Path, diff_path: Path) -> str:
    change = run["change"]
    files = run.get("coverage", {}).get("expected", [])
    values = {
        "checkout": str(checkout),
        "head_sha": change["head"]["sha"],
        "base_sha": change["base"]["sha"],
        "title": change.get("title", ""),
        "changed_files": "\n".join(f"  - `{f}`" for f in files) or "  (see the diff)",
        "diff_path": str(diff_path),
        "findings": fmt_findings(run.get("findings", [])),
        "contracts": fmt_contracts(run.get("contracts", [])),
    }
    prompt = template
    for k, v in values.items():
        prompt = prompt.replace("{" + k + "}", v)
    return prompt


def total_spend() -> float:
    """Sum of the cost recorded in every output (and failed record) under runs/."""
    total = 0.0
    for p in (HERE / "runs").rglob("*.json"):
        try:
            d = json.loads(p.read_text())
        except Exception:
            continue
        if isinstance(d, dict):
            total += float(d.get("cost_usd") or 0)
    return total


def case_ids() -> list[str]:
    with open(CASES, newline="") as f:
        return [row["id"] for row in csv.DictReader(f, delimiter="\t")]


_budget_lock = threading.Lock()


def run_one(case_id: str, config: str, template: str, out_dir: Path) -> str:
    out = out_dir / f"{case_id}.json"
    if out.exists():
        return "skip"
    with _budget_lock:
        spent = total_spend()
        if spent >= TOTAL_STOP_USD:
            raise SystemExit(f"STOP: running total ${spent:.2f} reached ${TOTAL_STOP_USD}")
    model, effort = CONFIGS[config]
    input_path = INPUTS / f"{case_id}.json"
    run = json.loads(input_path.read_text())
    head, base = run["change"]["head"]["sha"], run["change"]["base"]["sha"]
    checkout = ensure_checkout(head)
    diff_path = ensure_diff(base, head)
    prompt = build_prompt(template, run, checkout, diff_path)
    args = [
        str(CLAUDE), "-p", "--model", model, "--effort", effort,
        "--max-budget-usd", str(CALL_BUDGET_USD),
        "--restricted", "--strict-mcp-config", "--tools", TOOLS,
        "--settings", str(SETTINGS),
        "--add-dir", str(checkout), "--add-dir", str(diff_path.parent),
        "--allowedTools", TOOLS, "--disallowedTools", DISALLOWED,
        "--no-session-persistence", "--output-format", "json",
        "--json-schema", json.dumps(SCHEMA),
    ]
    env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
    env["CLAUDE_CONFIG_DIR"] = str(PROFILE_DIR)
    scratch = tempfile.mkdtemp(prefix="hazard-hunter-")
    started = time.time()
    try:
        proc = subprocess.run(args, input=prompt, cwd=scratch, env=env, capture_output=True, text=True, timeout=TIMEOUT_S)
        stdout, stderr, status = proc.stdout, proc.stderr, proc.returncode
    except subprocess.TimeoutExpired as e:
        stdout = e.stdout.decode() if isinstance(e.stdout, bytes) else (e.stdout or "")
        stderr, status = "timeout", -1
    finally:
        shutil.rmtree(scratch, ignore_errors=True)
    wall_ms = int((time.time() - started) * 1000)
    record = {
        "format": "hazard-hunter/1",
        "input": str(input_path.relative_to(HERE.parent.parent)),
        "case": case_id,
        "config": config, "model": model, "effort": effort,
        "prompt": PROMPT.name,
        "prompt_sha256": hashlib.sha256(template.encode()).hexdigest(),
        "reviewed_commit": head, "base_commit": base,
        "wall_ms": wall_ms,
    }
    try:
        raw = json.loads(stdout)
    except Exception:
        raw = None
    if raw is not None:
        record.update({
            "cost_usd": raw.get("total_cost_usd"),
            "duration_ms": raw.get("duration_ms"),
            "num_turns": raw.get("num_turns"),
            "usage": raw.get("usage"),
            "is_error": raw.get("is_error"),
            "subtype": raw.get("subtype"),
            "model_usage": raw.get("modelUsage"),
        })
    so = raw.get("structured_output") if raw else None
    ok = raw is not None and not raw.get("is_error") and isinstance(so, dict) and "verdicts" in so
    if not ok:
        failed = out_dir / "failed"
        failed.mkdir(parents=True, exist_ok=True)
        record.update({"status": status, "stderr_tail": (stderr or "")[-3000:], "stdout_tail": (stdout or "")[-5000:]})
        (failed / f"{out.stem}.{int(started)}.json").write_text(json.dumps(record, indent=2, ensure_ascii=False))
        with open(out_dir / "failures.log", "a") as log:
            log.write(f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {out.name} status={status} cost={record.get('cost_usd')} {(stderr or '')[-300:]!r}\n")
        return "fail"
    record["verdicts"] = so["verdicts"]
    record["result_text"] = raw.get("result")
    out.write_text(json.dumps(record, indent=2, ensure_ascii=False))
    cost = float(record.get("cost_usd") or 0)
    return f"ok ${cost:.2f} {wall_ms/1000:.0f}s {raw.get('num_turns')} turns {len(so['verdicts'])} entries"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default="sonnet-high", choices=list(CONFIGS))
    ap.add_argument("--rep", type=int, required=True, help="repetition number; outputs go to runs/<config>-rep<N>/")
    ap.add_argument("--parallel", type=int, default=3)
    ap.add_argument("--only", help="run a single case id")
    a = ap.parse_args()
    template = PROMPT.read_text()
    out_dir = HERE / "runs" / f"{a.config}-rep{a.rep}"
    out_dir.mkdir(parents=True, exist_ok=True)
    ids = case_ids()
    if a.only:
        if a.only not in ids:
            raise SystemExit(f"unknown case id {a.only}")
        ids = [a.only]
    stop = threading.Event()
    streak = [0]

    def work(cid: str) -> None:
        if stop.is_set():
            return
        try:
            status = run_one(cid, a.config, template, out_dir)
        except SystemExit as e:
            print(f"{time.strftime('%H:%M:%S')} {e}", flush=True)
            stop.set()
            return
        except Exception as e:  # log and continue
            with open(out_dir / "failures.log", "a") as log:
                log.write(f"{time.strftime('%Y-%m-%dT%H:%M:%S')} {cid} exception {e!r}\n")
            status = f"fail {e!r}"
        print(f"{time.strftime('%H:%M:%S')} {cid} {a.config} rep{a.rep}: {status} | total ${total_spend():.2f}", flush=True)
        if status.startswith("fail"):
            streak[0] += 1
            if streak[0] >= 8:
                print("STOP: 8 failures in a row", flush=True)
                stop.set()
        elif status != "skip":
            streak[0] = 0

    with ThreadPoolExecutor(max_workers=max(1, a.parallel)) as ex:
        list(ex.map(work, ids))


if __name__ == "__main__":
    main()
