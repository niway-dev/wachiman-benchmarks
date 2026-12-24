#!/usr/bin/env python3
"""Estimate judged precision from a random sample of pull requests, with one judge outside Harbor.

usage: python3 -I judge_sample.py make <label> <pass> <judge> [--comments 60] [--batch 15] [--seed 1]
       python3 -I judge_sample.py score <label> <pass> <judge>

`make` shuffles the pull requests that have unmatched comments, keeps whole pull requests until the sample holds at
least --comments, and writes one prompt per pull request with the benchmark's own judge instruction. Only two lines of it
change: where the checkout is and where the answer goes. Batches are lists of prompts for one judge session each.
`score` applies the benchmark's rule (real, on the diff, P0 to P2) and scales the sample to every unmatched comment.

One judge is not the published method: there, two judges must agree, so the estimate here is an upper-leaning one.
"""
import argparse
import ast
import hashlib
import json
import os
import random
import re
from pathlib import Path

WORK = Path(os.environ.get("VB_WORK", Path.home() / ".cache/wachiman-validation-bench"))
UP = WORK / "upstream"

ap = argparse.ArgumentParser()
ap.add_argument("action", choices=["make", "score"])
ap.add_argument("label")
ap.add_argument("passno", type=int)
ap.add_argument("judge")
ap.add_argument("--comments", type=int, default=60)
ap.add_argument("--batch", type=int, default=15)
ap.add_argument("--seed", type=int, default=1)
A = ap.parse_args()
GRADES = WORK / "runs" / A.label / "grades" / f"pass-{A.passno}"
OUT = WORK / "judge" / A.label / f"pass-{A.passno}" / A.judge


def instruction():
    tree = ast.parse((UP / "judge/src/validation_bench_judge/judge.py").read_text())
    return next(ast.literal_eval(n.value) for n in tree.body
                if isinstance(n, ast.Assign) and n.targets[0].id == "INSTRUCTION")


def fence(tag, text):
    return f"<{tag}>\n" + re.sub(rf"</({tag})", r"<\\/\1", text, flags=re.I) + f"\n</{tag}>"


def once(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)


def gradings():
    return {p.parent.name: json.loads(p.read_text()) for p in sorted(GRADES.glob("*/grading.json"))}


def make():
    if OUT.exists():
        raise SystemExit(f"{OUT} exists; a sample is drawn once")
    rows = {r["task"]: r for r in map(json.loads, (UP / "data/validation-bench-v0.1.jsonl").open())}
    pool = {t: g["unmatchedComments"] for t, g in gradings().items() if g["unmatchedComments"]}
    order = sorted(pool)
    random.Random(A.seed).shuffle(order)
    picked, total = [], 0
    while total < A.comments and order:
        picked.append(order.pop(0))
        total += len(pool[picked[-1]])
    batches = [[]]
    for i, task in enumerate(picked, 1):
        name = f"pr-{i:02d}"
        d = OUT / name
        d.mkdir(parents=True)
        claims = [{"id": hashlib.sha256(f"{task}\n{c['filePath']}:{c['line']}\n{c['body']}".encode()).hexdigest()[:16],
                   **{k: c[k] for k in ("filePath", "line", "body")}} for c in pool[task]]
        claims.sort(key=lambda c: c["id"])
        text = once(instruction(), "The repository is checked out at the head",
                    f"The repository is at {WORK / 'snap' / task}, checked out at the head")
        text = once(text, "/logs/artifacts/judgments.json", str(d / "judgments.json"))
        body = "\n\n".join(f"### {c['id']}\n" + fence("comment", f"{c['filePath']}:{c['line']}\n\n{c['body']}")
                           for c in claims)
        parts = {"@TITLE@": fence("pr-title", rows[task]["title"]),
                 "@DESCRIPTION@": fence("pr-description", rows[task]["description"] or ""), "@CLAIMS@": body}
        text = re.sub("|".join(parts), lambda m: parts[m[0]], text)
        (d / "prompt.md").write_text(text)
        (d / "claims.json").write_text(json.dumps({"task": task, "claims": claims}, indent=1))
        if sum(n for _, n in batches[-1]) + len(claims) > A.batch and batches[-1]:
            batches.append([])
        batches[-1].append((name, len(claims)))
    (OUT / "batches.json").write_text(json.dumps(batches))
    print(f"{total} comments of {sum(map(len, pool.values()))}, {len(picked)} pull requests of {len(pool)}")
    for i, b in enumerate(batches, 1):
        print(f"batch {i}: {sum(n for _, n in b)} comments: {' '.join(n for n, _ in b)}")
    print(OUT)


def score():
    g = gradings()
    comments = sum(len(x["reviewComments"]) for x in g.values())
    unmatched = sum(len(x["unmatchedComments"]) for x in g.values())
    clusters, why, bad = [], {}, []
    for d in sorted(OUT.glob("pr-*")):
        ids = [c["id"] for c in json.loads((d / "claims.json").read_text())["claims"]]
        if not (d / "judgments.json").exists():
            bad.append(f"{d.name}: not answered")
            continue
        js = json.loads((d / "judgments.json").read_text())["judgments"]
        ok = all(type(j.get("real")) is bool and type(j.get("onDiff")) is bool
                 and j.get("severity") in ("p0", "p1", "p2", "p3") for j in js)
        if not ok or sorted(j["id"] for j in js) != sorted(ids):
            bad.append(f"{d.name}: invalid answer")
            continue
        for j in js:
            k = "not real" if not j["real"] else "off the diff" if not j["onDiff"] else j["severity"]
            why[k] = why.get(k, 0) + 1
        clusters.append((sum(j["real"] and j["onDiff"] and j["severity"] != "p3" for j in js), len(js)))
    print("\n".join(bad))
    if not clusters:
        return
    n = sum(b for _, b in clusters)
    rng = random.Random(0)
    boot = []
    for _ in range(10000):  # whole pull requests are resampled, because comments on one are not independent
        s = [rng.choice(clusters) for _ in clusters]
        boot.append(sum(a for a, _ in s) / sum(b for _, b in s))
    boot.sort()
    rate = sum(a for a, _ in clusters) / n

    def precision(r):
        return 100 * (comments - unmatched + r * unmatched) / comments
    print(f"judged {n} comments on {len(clusters)} pull requests: {why}")
    print(f"unmatched comments that are real: {100 * rate:.1f}% (95%: {100 * boot[250]:.1f} to {100 * boot[9750]:.1f})")
    print(f"strict precision {precision(0):.1f}, estimated precision {precision(rate):.1f} "
          f"(95%: {precision(boot[250]):.1f} to {precision(boot[9750]):.1f})")


make() if A.action == "make" else score()
