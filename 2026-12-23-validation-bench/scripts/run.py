#!/usr/bin/env python3
"""Run Wachiman over Validation Bench on the signed-in Claude subscription, unattended and restartable.

usage: python3 -I run.py <label> [--passes 3] [--queues 3] [--only REGEX] [--group work|confirm] [--set NAME=VALUE] [--after-others]

--group reviews one group of order.tsv instead of all 168. --set turns an engine switch on; every other WACHIMAN_* variable of the
shell is dropped. trial.py calls this with both.

One pass reviews all 168 pull requests once, in a fixed shuffled order, so the reviews finished at any moment are a fair
sample of the set. Pass 2 starts only when pass 1 is complete. Every review is one file, runs/<label>/pass-N/<task>.json;
a finished one is never run again, so the same command resumes after a stop.

The run waits, without losing work, when
  - another benchmark is running on this machine (--after-others). At the start there must be 15 minutes in a row with no
    other benchmark and a load below MAX_LOAD (default 6): on a loaded machine the engine's code index hits its time limit,
    which changes the review,
  - the week's subscription use reaches MAX_WEEK percent (default 85),
  - Claude refuses a call (usage limit, expired sign-in): that review is discarded and tried again.
Touch runs/<label>/STOP to end it after the reviews in flight.
"""
import argparse
import hashlib
import json
import os
import random
import re
import subprocess
import threading
import time
from pathlib import Path

HOME = Path.home()
WORK = Path(os.environ.get("VB_WORK", HOME / ".cache/wachiman-validation-bench"))
ENGINE = Path(os.environ.get("WACHIMAN_DIR", HOME / ".cache/wachiman-bench-engines/27d3179c"))
MODEL, EFFORT = os.environ.get("MODEL", "claude-opus-5-5"), os.environ.get("EFFORT", "high")
PROFILE, PROFILE_DIR = os.environ.get("REVIEW_PROFILE", "personal"), HOME / ".claude-personal"
BUDGET, MAX_WEEK = os.environ.get("BUDGET", "10"), int(os.environ.get("MAX_WEEK", "85"))
HERE = Path(__file__).resolve().parent
OTHERS = re.compile(r"chain\.sh|run-weekly\.sh|martian_step|judge_shim|martian/scripts/|wachiman-martian")
MAX_LOAD = float(os.environ.get("MAX_LOAD", "6"))  # one-minute load average, only checked before the first review
MAX_TRIES = 4  # tries that fail for the review's own reasons; waits for the account do not count

ap = argparse.ArgumentParser()
ap.add_argument("label")
ap.add_argument("--passes", type=int, default=3)
ap.add_argument("--queues", type=int, default=3)
ap.add_argument("--only")
ap.add_argument("--group", choices=("work", "confirm"))
ap.add_argument("--set", action="append", default=[], metavar="NAME=VALUE")
ap.add_argument("--after-others", action="store_true")
A = ap.parse_args()
RUN = WORK / "runs" / A.label
RUN.mkdir(parents=True, exist_ok=True)
lock = threading.Lock()
account_ok = threading.Event()
account_ok.set()


def log(line):
    with lock, open(RUN / "run.log", "a") as f:
        f.write(f"{time.strftime('%F %T')} {line}\n")


def env():
    e = {k: v for k, v in os.environ.items() if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE") and not k.startswith("WACHIMAN_")}
    e.update(WACHIMAN_DIR=str(ENGINE), WACHIMAN_MODEL=MODEL, WACHIMAN_EFFORT=EFFORT, WACHIMAN_BUDGET_USD=BUDGET,
             WACHIMAN_NO_UPDATE_CHECK="1", TMPDIR=str(WORK / "tmp"), **dict(x.split("=", 1) for x in A.set))
    return e


def others():
    out = subprocess.run(["ps", "-eo", "pid=,args="], capture_output=True, text=True).stdout.splitlines()
    return [l for l in out if OTHERS.search(l) and str(WORK) not in l and "ps -eo" not in l]


def week_used():
    try:
        p = subprocess.run([str(HOME / ".local/bin/claude"), "-p", "/usage"], capture_output=True, text=True, timeout=90,
                           cwd=WORK / "tmp", env={**env(), "CLAUDE_CONFIG_DIR": str(PROFILE_DIR)}, stdin=subprocess.DEVNULL)
        m = re.search(r"Current week \(all models\): (\d+)% used", p.stdout)
        return int(m.group(1)) if m else None
    except subprocess.TimeoutExpired:
        return None


def watch_account():
    """Every 10 minutes: hold new reviews above MAX_WEEK."""
    while True:
        used = week_used()
        log(f"week {used if used is not None else 'unknown'}% used, {done_count()} reviews done")
        if used is not None and used >= MAX_WEEK:
            if account_ok.is_set():
                log(f"HOLD: week at {used}%, the limit for this run is {MAX_WEEK}%")
            account_ok.clear()
        elif not account_ok.is_set():
            account_ok.set()
            log("RESUME")
        time.sleep(600)


def done_count():
    return sum(1 for _ in RUN.glob("pass-*/validation-bench-*.json"))


def wait_turn():
    said = False
    while True:
        busy = A.after_others and others()
        if account_ok.is_set() and not busy:
            return
        if busy and not said:
            log(f"waiting for another benchmark: {busy[0][:140]}")
            said = True
        if (RUN / "STOP").exists():
            return
        time.sleep(30)


def ensure_input(r):
    out = WORK / "inputs" / f"{r['task']}.json"
    if not out.exists():
        pr = WORK / "inputs" / f"{r['task']}.pr"
        pr.write_text(json.dumps({k: r[k] for k in ("repo", "pr", "title", "description")}))
        tmp = out.with_suffix(".part")
        # snapshot.sh leaves HEAD detached, which `wachiman local` refuses: name the same commit as a branch
        subprocess.run(["git", "-C", str(WORK / "snap" / r["task"]), "checkout", "-q", "-B", "pull-request"], check=True)
        p = subprocess.run(["bun", "--no-env-file", str(HERE / "make-input.ts"), str(ENGINE), str(pr), str(WORK / "snap" / r["task"]), str(tmp)],
                           capture_output=True, text=True, env=env(), cwd=ENGINE)
        if p.returncode:
            raise RuntimeError("input: " + p.stderr[-400:])
        tmp.rename(out)
    return out


def review(r, n):
    out = RUN / f"pass-{n}" / f"{r['task']}.json"
    own = 0
    while not out.exists() and own < MAX_TRIES:
        wait_turn()
        while not (WORK / "snap" / r["task"]).exists() and not (RUN / "STOP").exists():
            time.sleep(60)  # fetch.py has not brought it yet
        if (RUN / "STOP").exists():
            return
        part, err = out.with_suffix(".part"), out.with_suffix(".stderr")
        t = time.time()
        try:
            src = ensure_input(r)
            with open(err, "w") as e:
                code = subprocess.run(["wachiman", "local", "--input", str(src), "--repo-dir", str(WORK / "snap" / r["task"]),
                                       "--format", "json", "--profile", PROFILE, "--output", str(part)],
                                      stdout=subprocess.DEVNULL, stderr=e, stdin=subprocess.DEVNULL, env=env(),
                                      cwd=WORK / "tmp", timeout=5400).returncode
            res = json.loads(part.read_text()) if part.exists() and part.stat().st_size else None
        except (RuntimeError, subprocess.SubprocessError, json.JSONDecodeError) as x:
            code, res = f"{type(x).__name__}: {x}", None
        stop = (res or {}).get("execution", {}).get("stop")
        head = f"pass {n} {r['task'].removeprefix('validation-bench-')} exit {str(code)[:300]} stop {stop} {time.time() - t:.0f}s"
        # budget, turns and timeout are the product's own limits: that is the review a user would get
        if stop in ("complete", "budget", "turns", "timeout"):
            x = res["execution"]
            part.rename(out)
            log(f"{head} ${x['costUsdEstimate']:.2f} findings {len(res['findings'])}")
            return
        text = err.read_text()[-3000:] if err.exists() else ""
        # Is it the account or this review? The log can quote the reviewed code, so ask Claude instead of reading it:
        # with an expired sign-in or no network, /usage gives no figure.
        if stop == "quota" or week_used() is None:
            log(f"{head} ACCOUNT (usage limit, sign-in or network), again in 15 min")
            time.sleep(900)
        else:
            own += 1
            log(f"{head} FAILED try {own}/{MAX_TRIES}: {text.strip()[-300:]!r}")
            time.sleep(60)


rows = [json.loads(l) for l in (WORK / "upstream/data/validation-bench-v0.1.jsonl").read_text().splitlines()]
rows = [{k: r[k] for k in ("task", "repo", "pr", "title", "description")} for r in rows]  # the bugs stay behind
rows.sort(key=lambda r: r["task"])
random.Random(20261223).shuffle(rows)
if A.only:
    rows = [r for r in rows if re.search(A.only, r["task"])]
if A.group:
    WORK_SIZE = json.loads((HERE.parent / "changes.json").read_text())["workSize"]
    order = [l.split("\t")[1] for l in (HERE.parent / "order.tsv").read_text().splitlines()[1:]]
    chosen = set(order[:WORK_SIZE] if A.group == "work" else order[WORK_SIZE:])
    rows = [r for r in rows if r["task"] in chosen]
meta = {"engine": ENGINE.name, "model": MODEL, "effort": EFFORT, "budgetUsd": BUDGET, "profile": PROFILE, "queues": A.queues,
        "claude": subprocess.run([str(HOME / ".local/bin/claude"), "--version"], capture_output=True, text=True).stdout.strip(),
        "upstream": "96e5d547", "tasks": len(rows), "group": A.group, "set": A.set, "passes": A.passes,
        "scripts": {f: hashlib.sha256((HERE / f).read_bytes()).hexdigest()[:12] for f in ("run.py", "make-input.ts")},
        "started": time.strftime("%FT%T%z")}
with open(RUN / "run-meta.jsonl", "a") as f:
    f.write(json.dumps(meta) + "\n")
log(f"START {json.dumps(meta)}")

if A.after_others:
    quiet, last = 0, None
    while quiet < 30 and not (RUN / "STOP").exists():  # 30 checks, 30 s apart
        load = os.getloadavg()[0]
        why = "another benchmark is running" if others() else "the machine is loaded" if load > MAX_LOAD else None
        if why != last:
            log(f"waiting: {why} (load {load:.1f})" if why else f"quiet (load {load:.1f}): reviews start after 15 minutes like this")
            last = why
        quiet = 0 if why else quiet + 1
        time.sleep(30)
    log("the machine is free: reviews start")
threading.Thread(target=watch_account, daemon=True).start()

# each pass, then one more sweep over all of them for reviews that failed four times
for n in [*range(1, A.passes + 1), *range(1, A.passes + 1)]:
    (RUN / f"pass-{n}").mkdir(exist_ok=True)
    todo = list(rows)

    def queue():
        while True:
            with lock:
                # the next one already on disk, so a slow download does not hold the reviews
                r = next((x for x in todo if (WORK / "snap" / x["task"]).exists()), todo[0] if todo else None)
                if r:
                    todo.remove(r)
            if r is None or (RUN / "STOP").exists():
                return
            review(r, n)

    threads = [threading.Thread(target=queue) for _ in range(A.queues)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    have = sum((RUN / f"pass-{n}" / f"{r['task']}.json").exists() for r in rows)
    log(f"PASS {n} DONE {have}/{len(rows)}")
    if (RUN / "STOP").exists():
        log("STOPPED by the STOP file")
        break
log("RUN DONE")
