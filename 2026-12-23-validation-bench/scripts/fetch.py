#!/usr/bin/env python3
"""Rebuild every Validation Bench pull request on disk with the benchmark's own snapshot.sh.

usage: python3 -I fetch.py [work dir]      (default ~/.cache/wachiman-validation-bench)
Needs <work dir>/upstream, a checkout of greptileai/validation-bench. Finished snapshots are kept, so it can be restarted.
"""
import json
import os
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

WORK = Path(sys.argv[1] if len(sys.argv) > 1 else "~/.cache/wachiman-validation-bench").expanduser()
UP = WORK / "upstream"
rows = [json.loads(l) for l in (UP / "data/validation-bench-v0.1.jsonl").read_text().splitlines()]


def fetch(r):
    dest, part = WORK / "snap" / r["task"], WORK / "snap" / (r["task"] + ".part")
    if dest.exists():
        return r["task"], "kept"
    if part.exists():
        shutil.rmtree(part)
    # the exact arguments the benchmark bakes into this task's image
    docker = (UP / "tasks" / r["task"] / "environment/Dockerfile").read_text()
    line = next(l for l in docker.splitlines() if "validation-bench-snapshot " in l and l.startswith("RUN"))
    args = line.split("validation-bench-snapshot ", 1)[1].split()
    p = subprocess.run(["sh", str(UP / "scripts/snapshot.sh"), *args], capture_output=True, text=True,
                       env={**os.environ, "SNAPSHOT_DIR": str(part)})
    if p.returncode:
        return r["task"], "FAILED " + p.stderr.strip()[-300:]
    # run.py does this only when it builds the input; when inputs are reused, `wachiman local` refuses a detached HEAD
    subprocess.run(["git", "-C", str(part), "checkout", "-q", "-B", "pull-request"], check=True)
    part.rename(dest)
    return r["task"], "ok"


with ThreadPoolExecutor(int(os.environ.get("JOBS", "4"))) as pool:
    for i, (task, state) in enumerate(pool.map(fetch, rows), 1):
        print(f"{i}/{len(rows)} {task} {state}", flush=True)
have = sum((WORK / "snap" / r["task"]).exists() for r in rows)
print(f"FETCH DONE {have}/{len(rows)}", flush=True)
sys.exit(0 if have == len(rows) else 1)
