#!/usr/bin/env python3
"""Where the comments and the bugs of a graded run sit: code, test or doc files. Counts only, no bug or comment text.

Usage: VB_WORK=<work folder> python3 -I scripts/by_file_kind.py <run label>
"""
import json, os, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORK = Path(os.environ.get("VB_WORK", Path.home() / ".cache/wachiman-validation-bench"))
RUN = WORK / "runs" / sys.argv[1]
order = [l.split("\t")[1] for l in (ROOT / "order.tsv").read_text().splitlines()[1:]]
labels = json.loads((ROOT / "labels.json").read_text())["bugs"]
size = json.loads((ROOT / "changes.json").read_text())["workSize"]
TEST = r"(^|/)(tests?|__tests__|spec|testing|testdata|fixtures|e2e|__mocks__)(/|$)|[._-](test|spec)s?\.|_test\.|(^|/)test_|Tests?\.\w+$"
DOC = r"\.(md|mdx|rst|txt|adoc)$|(^|/)docs?/"


def kind(path):
    return "test" if re.search(TEST, path) else "doc" if re.search(DOC, path) else "code"


def flat(text):
    return " ".join(text.split())


print("group\tfiles\tshare of the diff\tcomments\tmatch a bug\tP0+P1 found\tother bugs found")
for group, tasks in (("work", order[:size]), ("confirm", order[size:])):
    diff, comments, matched, severe, other = Counter(), Counter(), Counter(), Counter(), Counter()
    for t in tasks:
        for f in json.loads((WORK / "inputs" / f"{t}.json").read_text())["files"]:
            diff[kind(f["filename"])] += len(f.get("patch") or "")
        findings = json.loads((RUN / "pass-1" / f"{t}.json").read_text())["findings"]
        grading = json.loads((RUN / "grades/pass-1" / t / "grading.json").read_text())
        unmatched = [flat(c["body"]) for c in grading["unmatchedComments"]]
        place = lambda body: kind(next(f["path"] for f in findings if body.startswith(flat(f["title"]))))
        for c in grading["reviewComments"]:
            body = flat(c["body"])
            comments[place(body)] += 1
            matched[place(body)] += body not in unmatched
        for i in grading["issueResults"]:
            if i["found"]:
                (other if labels[i["issueId"]]["severity"] == "P2" else severe)[place(flat(i["matchedComment"]["body"]))] += 1
    for k in ("code", "test", "doc"):
        print(group, k, f"{100 * diff[k] / sum(diff.values()):.0f}%", comments[k], matched[k], severe[k], other[k], sep="\t")
