#!/usr/bin/env python3
"""Try one engine change from changes.json: review, grade, compare, write the result. No agent is needed while it runs.

usage: python3 -I trial.py list                              rewrites CHANGES.md and prints it
       python3 -I trial.py check <change> [--group G]        what it would run and cost; calls no model
       python3 -I trial.py start <change> [--group G]        in the background (a systemd user unit); the same command resumes
       python3 -I trial.py status                            how far the running trials are; calls no model
       python3 -I trial.py stop <change>                     ends after the reviews in flight
       python3 -I trial.py run <change> [--group G]          the same as start, in this terminal

G is work (default) or confirm. confirm needs a GOES ON from work. Only one trial runs at a time.
"""
import argparse
import json
import os
import re
import socket
import subprocess
import sys
import time
from pathlib import Path

HOME = Path.home()
WORK = Path(os.environ.get("VB_WORK", HOME / ".cache/wachiman-validation-bench"))
ENGINES = HOME / ".cache/wachiman-bench-engines"
HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
QUEUES, GRADERS = os.environ.get("QUEUES", "7"), os.environ.get("GRADERS", "3")
ap = argparse.ArgumentParser()
ap.add_argument("do", choices=("list", "check", "start", "status", "stop", "run"))
ap.add_argument("change", nargs="?")
ap.add_argument("--group", default="work", choices=("work", "confirm"))
A = ap.parse_args()
plan = json.loads((ROOT / "changes.json").read_text())
base = plan["baseline"]
order = [l.split("\t")[1] for l in (ROOT / "order.tsv").read_text().splitlines()[1:]]
groups = {"work": order[:plan["workSize"]], "confirm": order[plan["workSize"]:]}


def model(c):
    return c.get("model", base["model"])


def result(change, group):
    f = ROOT / f"results/{change}-{group}.json"
    return json.loads(f.read_text()) if f.exists() else None


def graded(label, tasks):
    return sum((WORK / "runs" / label / "grades/pass-1" / t / "reward.json").exists() for t in tasks)


def reviewed(label, tasks):
    return sum((WORK / "runs" / label / "pass-1" / f"{t}.json").exists() for t in tasks)


def listing():
    labels = json.loads((ROOT / "labels.json").read_text())["bugs"]
    missed = [labels[i["issueId"]] for t in groups["work"] for i in
              json.loads((WORK / "runs" / base["label"] / "grades/pass-1" / t / "grading.json").read_text())["issueResults"] if not i["found"]]

    def cell(c, g):
        if c.get("isBaseline"):
            return "baseline of its model" if graded(c["id"], groups[g]) == len(groups[g]) else ""
        r = result(c["id"], g)
        rival = f" against `{c['against']}`" if "against" in c else ""
        return f"[{r['verdict']}](results/{c['id']}-{g}.md){rival}, P0+P1 {r['severe']['change']:+.1f}, all {r['all']['change']:+.1f}" if r else "" if c["engine"] else "not built"

    rows = [f"| `{c['id']}` | {c['idea']} | {', '.join(f'`{a}`' for a in c['aims']) or 'none'} | "
            f"{sum(m['question'] in c['aims'] for m in missed) or ''} | {cell(c, 'work')} | {cell(c, 'confirm')} |" for c in plan["changes"]]
    text = "\n".join(["# Changes to try, in order", "", "Written by `scripts/trial.py list` from `changes.json` and `results/`. Edit `changes.json`, not this file.",
                      "", f"Within reach: how many of the {len(missed)} bugs pass 1 missed on Work are of the kinds the change aims at. It is a ceiling, not a forecast.",
                      "", "| Change | Idea | Aims at | Within reach | Work | Confirm |", "| --- | --- | --- | --- | --- | --- |", *rows, ""])
    (ROOT / "CHANGES.md").write_text(text)
    return text


def check(c):
    """Everything that can be wrong before the first model call."""
    if not c["engine"]:
        raise SystemExit(f"{c['id']} is an idea: it has no engine yet. Build it, put the engine in {ENGINES}/<commit> and write the commit in changes.json")
    engine = ENGINES / c["engine"]
    if not (engine / "src").is_dir() or not (engine / "node_modules").exists():
        raise SystemExit(f"{engine} is missing or has no node_modules")
    for name in c["set"]:
        if subprocess.run(["grep", "-rqw", name, str(engine / "src")]).returncode:
            raise SystemExit(f"engine {c['engine']} never reads {name}: the change would do nothing")
    if A.group == "confirm" and not c.get("isBaseline") and (result(c["id"], "work") or {}).get("verdict") != "GOES ON":
        raise SystemExit(f"{c['id']} has no GOES ON from work")
    tasks = groups[A.group]
    rival = c.get("against", base["label"])
    if not c.get("isBaseline"):
        if model(c) != model(next((x for x in plan["changes"] if x["id"] == rival), {})):
            raise SystemExit(f"{c['id']} and {rival} run on different models: name a rival on the same one with \"against\"")
        if graded(rival, tasks) < len(tasks):
            raise SystemExit(f"{rival} is not graded on every pull request of this group: run it first")
    want, f = {"engine": c["engine"], "set": c["set"], "model": model(c), "effort": base["effort"]}, WORK / "runs" / c["id"] / "trial.json"
    if f.exists() and json.loads(f.read_text()) != want:
        raise SystemExit(f"runs/{c['id']} was made with another configuration. Give the new one another id")
    cost = [json.loads((WORK / "runs" / rival / "pass-1" / f"{t}.json").read_text())["execution"] for t in tasks]
    left = len(tasks) - reviewed(c["id"], tasks)
    print(f"{c['id']} on {A.group}: {left} of {len(tasks)} reviews left, on {model(c)}. {rival} took ${sum(x['costUsdEstimate'] for x in cost):.0f} at list price "
          f"and about {sum(x['durationMs'] for x in cost) / 60000 / int(QUEUES):.0f} minutes with {QUEUES} in parallel, before grading.", flush=True)
    return want, f


def units():
    out = subprocess.run(["systemctl", "--user", "list-units", "vb-trial-*", "--plain", "--no-legend"], capture_output=True, text=True).stdout
    return [l.split()[0] for l in out.splitlines() if l.strip()]


def run(c):
    want, f = check(c)
    tasks, runs = groups[A.group], WORK / "runs" / c["id"]
    runs.mkdir(parents=True, exist_ok=True)
    f.write_text(json.dumps(want))
    (runs / "STOP").unlink(missing_ok=True)
    env = {**os.environ, "WACHIMAN_DIR": str(ENGINES / c["engine"]), "MODEL": model(c), "EFFORT": base["effort"]}
    if reviewed(c["id"], tasks) < len(tasks):
        subprocess.run([sys.executable, "-I", str(HERE / "run.py"), c["id"], "--passes", "1", "--queues", QUEUES, "--group", A.group,
                        *(f"--set={k}={v}" for k, v in c["set"].items())], env=env, check=True)
    if reviewed(c["id"], tasks) < len(tasks):
        raise SystemExit(f"stopped with {reviewed(c['id'], tasks)} of {len(tasks)} reviews: start it again to continue (see {runs}/run.log)")
    if graded(c["id"], tasks) < len(tasks):
        with socket.socket() as s:
            s.bind(("127.0.0.1", 0))
            port = s.getsockname()[1]
        (WORK / "grading").mkdir(exist_ok=True)
        shim = subprocess.Popen([sys.executable, "-I", str(HERE / "matcher_shim.py"), "--log", str(WORK / f"grading/{c['id']}.jsonl"), "--port", str(port),
                                 "--concurrency", str(3 * int(GRADERS))], env={**os.environ, "CLAUDE_CONFIG_DIR": str(HOME / ".claude-personal")})
        try:
            time.sleep(2)
            for n in range(6):  # a refused call fails that review only; wait longer each time, up to 75 minutes in all
                subprocess.run([sys.executable, "-I", str(HERE / "grade.py"), c["id"], "--only-pass", "1", "--jobs", GRADERS],
                               env={**os.environ, "ANTHROPIC_BASE_URL": f"http://127.0.0.1:{port}", "ANTHROPIC_API_KEY": "unused"})
                if graded(c["id"], tasks) == len(tasks):
                    break
                time.sleep(300 * n)
        finally:
            shim.terminate()
    if not c.get("isBaseline"):
        subprocess.run([sys.executable, "-I", str(HERE / "compare.py"), c["id"], "--group", A.group], check=True)
    listing()


if A.do == "list":
    print(listing())
elif A.do == "status":
    live = units()
    for c in plan["changes"]:
        unit = next((u for u in live if re.fullmatch(rf"vb-trial-{re.escape(c['id'])}-(work|confirm)\.service", u)), None)
        for g, tasks in groups.items():
            n = reviewed(c["id"], tasks)
            if n or (unit and f"-{g}." in unit):
                r = result(c["id"], g)
                ready = c.get("isBaseline") and graded(c["id"], tasks) == len(tasks)
                state = "running" if unit and f"-{g}." in unit else r["verdict"] if r else "baseline, ready" if ready else "not running, unfinished"
                print(f"{c['id']} {g}: {n}/{len(tasks)} reviewed, {graded(c['id'], tasks)}/{len(tasks)} graded, {state}")
    print(f"{len(live)} running")
else:
    c = next((c for c in plan["changes"] if c["id"] == A.change), None) or sys.exit(f"changes.json has no change {A.change!r}")
    if A.do == "check":
        check(c)
    elif A.do == "stop":
        (WORK / "runs" / c["id"] / "STOP").touch()
        print("it ends after the reviews in flight")
    elif A.do == "run":
        run(c)
    else:
        check(c)
        if units():
            raise SystemExit(f"{units()[0]} is running: one trial at a time")
        unit = f"vb-trial-{c['id']}-{A.group}"
        subprocess.run(["systemd-run", "--user", "--collect", "--quiet", f"--unit={unit}", f"--setenv=PATH={os.environ['PATH']}", f"--setenv=VB_WORK={WORK}",
                        f"--setenv=QUEUES={QUEUES}", f"--setenv=GRADERS={GRADERS}", sys.executable, "-I", str(HERE / "trial.py"), "run", c["id"],
                        "--group", A.group], check=True)
        print(f"started {unit}. Follow it with: trial.py status, or journalctl --user -u {unit}")
