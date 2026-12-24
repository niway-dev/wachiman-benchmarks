#!/usr/bin/env python3
"""Count distinct High bugs per reviewer on wachiman-41, from stored blind verdicts. Calls no model.

Usage: python3 -I high_overlap.py <eval dir holding key/, judged/ and judged-cross/>

High is a finding judged real-critical or real-important. Two findings are one bug when the judge gave them
the same cluster. Pairs are compared only on the pull requests both reviewed.
"""
import collections
import glob
import itertools
import json
import sys

HIGH = ("real-critical", "real-important")
OURS = ("sonnet", "opus", "wachiman")

root = sys.argv[1]
key = {}
for path in glob.glob(f"{root}/key/*.json"):
    with open(path) as f:
        key.update(json.load(f))

for judge in ("judged", "judged-cross"):
    high, reviewed = collections.defaultdict(set), collections.defaultdict(set)
    false, where, model = collections.Counter(), {}, None
    for path in glob.glob(f"{root}/{judge}/*.json"):
        with open(path) as f:
            case = json.load(f)
        cid = case["case_id"]
        if key.get(cid, {}).get("mode") != "representative":
            continue
        model = case["judge_model"]
        tools = {label: arm["tool"] for label, arm in key[cid]["arms"].items()}
        for tool in tools.values():
            reviewed[tool].add(cid)
        for finding in case["findings"]:
            tool = tools[finding["arm_label"]]
            false[tool] += finding["verdict"] == "false-positive"
            if finding["verdict"] in HIGH:
                bug = (cid, finding["cluster_id"] or finding["finding_id"])
                high[tool].add(bug)
                where[bug] = (finding["evidence_location"], finding["defect_class"])
    ours = sorted(t for t in reviewed if t.startswith(OURS))
    rivals = sorted(t for t in reviewed if t not in ours)
    print(f"\n{model}")
    for tool in ours + rivals:
        print(f"  {tool}: {len(reviewed[tool])} PRs, {len(high[tool])} High, {false[tool]} false")
    for mine, rival in itertools.product(ours, rivals):
        shared = reviewed[mine] & reviewed[rival]
        a, b = ({bug for bug in high[t] if bug[0] in shared} for t in (mine, rival))
        print(f"  {mine} vs {rival}: {len(shared)} PRs, {len(a)} vs {len(b)}, {len(a & b)} shared")
    found = set().union(*(high[t] for t in ours))
    missed = set().union(*(high[t] for t in rivals)) - found
    print(f"  all ours together: {len(found)} High; only a rival found: {len(missed)}")
    for part in (0, 1):
        print("   ", dict(collections.Counter(where[bug][part] for bug in missed)))
