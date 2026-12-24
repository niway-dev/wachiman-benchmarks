#!/usr/bin/env python3
"""Grade finished Wachiman reviews with Validation Bench's own matcher, then print recall and strict precision.

usage: ANTHROPIC_API_KEY=... python3 -I grade.py <label> [--severe] [--only-pass N] [--jobs 3] [--dry-run | --summary-only]

Each finding becomes one comment, title first, in the benchmark's review.json; graders/dist/review-score.js, unmodified,
does the matching. A graded review is never graded again, so the same command continues while run.py is still working.
--severe grades only `blocker` and `fix` findings, in a folder of its own (the second figure of the protocol).
--dry-run counts the pairs left and estimates their price, and calls nothing.

Strict precision counts only comments that match a labelled bug. The published precision also credits unlabelled comments
that two judges confirm, so strict precision is a lower bound of it and never comparable with the published column.
"""
import argparse
import json
import os
import statistics
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

WORK = Path(os.environ.get("VB_WORK", Path.home() / ".cache/wachiman-validation-bench"))
UP = WORK / "upstream"
SEVERITY = {"blocker": "P0", "fix": "P1", "consider": "P2", "info": "P2"}  # the matcher never reads it

ap = argparse.ArgumentParser()
ap.add_argument("label")
ap.add_argument("--severe", action="store_true")
ap.add_argument("--only-pass", type=int)
ap.add_argument("--jobs", type=int, default=3)
ap.add_argument("--dry-run", action="store_true")
ap.add_argument("--summary-only", action="store_true")
A = ap.parse_args()
RUN = WORK / "runs" / A.label
OUT = RUN / ("grades-severe" if A.severe else "grades")


def truth_path(task):
    return UP / "tasks" / task / "tests/ground_truth.json"


def convert(path):
    found = json.loads(path.read_text())["findings"]
    unknown = {f["severity"] for f in found} - SEVERITY.keys()
    if unknown:
        raise SystemExit(f"{path.name}: unknown severity {unknown}")
    if A.severe:
        found = [f for f in found if f["severity"] in ("blocker", "fix")]
    return {"comments": [{"file_path": f["path"], "start_line": f.get("line"), "end_line": f.get("line"),
                          "severity": SEVERITY[f["severity"]], "body": f"{f['title']}\n\n{f['body']}"} for f in found]}


def grade(path):
    out = OUT / path.parent.name / path.stem
    out.mkdir(parents=True, exist_ok=True)
    (out / "review.json").write_text(json.dumps(convert(path)))
    p = subprocess.run(["bun", "--no-env-file", str(UP / "graders/dist/review-score.js"), str(out / "review.json"),
                        str(truth_path(path.stem)), str(out), "--precision"], capture_output=True, text=True, cwd=out)
    if p.returncode:
        print(f"FAILED {path.parent.name} {path.stem}: {p.stderr.strip()[-300:]}", flush=True)


reviews = sorted(RUN.glob(f"pass-{A.only_pass or '*'}/validation-bench-*.json"))
left = [p for p in reviews if not (OUT / p.parent.name / p.stem / "reward.json").exists()]
if A.dry_run:
    pairs = chars = 0
    for p in left:
        issues = json.loads(truth_path(p.stem).read_text())["issues"]
        for c in convert(p)["comments"]:
            for i in issues:
                pairs += 1
                chars += min(len(c["body"]), 800) + len(i["description"]) + sum(min(len(b), 300) for b in i.get("commentBodies", []))
    print(f"{len(left)} reviews to grade, {pairs} pairs, {chars / max(pairs, 1):.0f} characters a pair before the fixed prompt")
    raise SystemExit
if not A.summary_only:
    if left and not os.environ.get("ANTHROPIC_API_KEY"):
        raise SystemExit("Set ANTHROPIC_API_KEY")
    with ThreadPoolExecutor(A.jobs) as pool:
        list(pool.map(grade, left))

print(f"{'pass':<8}{'PRs':>5}{'P0+P1':>12}{'recall':>8}{'all bugs':>12}{'per-PR':>8}{'comments':>10}{'strict P':>10}{'$ / PR':>8}")
groups = {}
for f in OUT.glob("pass-*/*/reward.json"):
    src = RUN / f.parent.parent.name / f"{f.parent.name}.json"
    groups.setdefault(f.parent.parent.name, []).append((json.loads(f.read_text()), json.loads(src.read_text())["execution"]["costUsdEstimate"]))
if len(groups) > 1:
    groups["all"] = [x for g in list(groups.values()) for x in g]
for name, rows in sorted(groups.items(), key=lambda g: (g[0] == "all", g[0])):
    t = {k: sum(r[k] for r, _ in rows) for k in ("found", "issues", "comments", "matched_comments", "found_p0", "found_p1", "issues_p0", "issues_p1")}
    hit, all_ = t["found_p0"] + t["found_p1"], t["issues_p0"] + t["issues_p1"]
    print(f"{name:<8}{len(rows):>5}{f'{hit}/{all_}':>12}{100 * hit / max(all_, 1):>7.1f}%{t['found']:>6}/{t['issues']:<5}"
          f"{100 * statistics.mean(r['recall'] for r, _ in rows if 'recall' in r):>7.1f}%{t['comments']:>10}"
          f"{100 * t['matched_comments'] / max(t['comments'], 1):>9.1f}%{statistics.mean(c for _, c in rows):>8.2f}")
