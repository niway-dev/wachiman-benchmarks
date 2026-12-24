#!/usr/bin/env python3
"""What a graded run would score without its comments on tests, docs and cleanup. Counts only, and it calls no model.

Usage: VB_WORK=<work folder> python3 -I scripts/by_topic.py <run label>... [--group work|confirm]

A bug credited to a dropped comment counts as lost, although a kept comment might match it too: the bugs left are a lower bound.
"""
import argparse
import json
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK = Path(os.environ.get("VB_WORK", Path.home() / ".cache/wachiman-validation-bench"))
DROP = {"tests", "docs", "cleanup"}
ap = argparse.ArgumentParser()
ap.add_argument("labels", nargs="+")
ap.add_argument("--group", default="work", choices=("work", "confirm"))
A = ap.parse_args()
order = [l.split("\t")[1] for l in (ROOT / "order.tsv").read_text().splitlines()[1:]]
size = json.loads((ROOT / "changes.json").read_text())["workSize"]
tasks = order[:size] if A.group == "work" else order[size:]
bugs = json.loads((ROOT / "labels.json").read_text())["bugs"]


def flat(text):
    return " ".join(text.split())


print("| Run | Comments counted | P0+P1 found | All bugs found | Strict precision | Comments |\n| --- | --- | --- | --- | --- | --- |")
for label in A.labels:
    run = WORK / "runs" / label
    for name, drop in (("all", set()), ("without tests, docs and cleanup", DROP)):
        comments = matched = severe = found = total = total_severe = 0
        for t in tasks:
            findings = json.loads((run / "pass-1" / f"{t}.json").read_text())["findings"]
            grading = json.loads((run / "grades/pass-1" / t / "grading.json").read_text())
            unmatched = {flat(c["body"]) for c in grading["unmatchedComments"]}

            def kept(body):
                return next(f["topic"] for f in findings if flat(body).startswith(flat(f["title"]))) not in drop

            for c in grading["reviewComments"]:
                if kept(c["body"]):
                    comments += 1
                    matched += flat(c["body"]) not in unmatched
            for i in grading["issueResults"]:
                serious = bugs[i["issueId"]]["severity"] != "P2"
                total, total_severe = total + 1, total_severe + serious
                if i["found"] and kept(i["matchedComment"]["body"]):
                    found, severe = found + 1, severe + serious
        print(f"| `{label}` | {name} | {severe}/{total_severe} | {found}/{total} | {100 * matched / max(1, comments):.1f}% | {comments} |")
