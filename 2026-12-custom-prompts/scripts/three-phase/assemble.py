#!/usr/bin/env python3
"""Joins phase 2 (phase2.json), phase 3 (verifier/*.json) and the blind verdicts (judging/verdicts-*.tsv) into
three-phase/<case>.<rN>.<arm>.json, three-phase/summary.tsv and three-phase/scoring.tsv.
Buckets per arm: shown (not tail and not refuted), tail (3P only: R1 tail, shown collapsed, not verified), dropped (refuted).
Raw C-dev (all candidates shown), A and E0 (all findings shown) come from pool-key.tsv and runs/costs.tsv."""
import csv, glob, json, os, sys
from collections import defaultdict

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..", "..")))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import candidates as cand

T = os.path.join(HERE, "three-phase")
CLASSES = ["real", "real-minor", "style", "false", "unverifiable"]
verdict = {}
for p in glob.glob(os.path.join(HERE, "judging", "verdicts-*.tsv")):
    for r in cand.tsv(p):
        verdict[r["item_id"]] = r
cands = json.load(open(os.path.join(T, "candidates.json")))
phase2 = json.load(open(os.path.join(T, "phase2.json")))
runs = list(cands)
summary, buckets = [], defaultdict(list)  # arm -> [(case, item_id, bucket)]
for run in runs:
    case, rep = run.split(".")
    p2 = {i["item_id"]: i for i in phase2[run]["items"]}
    for arm in ("3P", "V-all"):
        f = os.path.join(T, "verifier", f"{run}.{arm}.json")
        if not os.path.exists(f):
            continue
        v = json.load(open(f))
        vd = {x["item_id"]: x for x in v["verdicts"]}
        rows = []
        for c in cands[run]["candidates"]:
            i = p2[c["item_id"]]
            tail = arm == "3P" and not i["kept"]
            x = vd.get(c["item_id"])
            b = "tail" if tail else ("dropped" if x["verdict"] == "refuted" else "shown")
            rows.append({"item_id": c["item_id"], "behaves": i["behaves"], "r1": i["r1"], "r1_rank": i["r1_rank"],
                         "kept": (i["kept"] if arm == "3P" else None), "verdict": x["verdict"] if x else None, "bucket": b})
            buckets[arm].append((case, c["item_id"], b))
        n = lambda b: sum(r["bucket"] == b for r in rows)
        cs = round(phase2[run]["cost_scorer"], 6) if arm == "3P" else 0
        json.dump({"case": case, "repeat": rep, "arm": arm, "verifier_model": v["verifier_model"], "verifier_status": v["status"],
                   "cost_phase1": cands[run]["cost_phase1"], "cost_scorer": cs, "cost_verifier": v["cost_verifier"], "candidates": rows},
                  open(os.path.join(T, f"{run}.{arm}.json"), "w"), indent=1)
        total = cands[run]["cost_phase1"] + cs + v["cost_verifier"]
        summary.append([case, rep, arm, round(cands[run]["cost_phase1"], 4), round(cs, 4), round(v["cost_verifier"], 4), round(total, 4),
                        len(rows), n("shown"), n("tail"), n("dropped")])
with open(os.path.join(T, "summary.tsv"), "w") as f:
    f.write("case\trepeat\tarm\tcost_phase1\tcost_scorer\tcost_verifier\tcost_total\tn_candidates\tn_shown\tn_tail\tn_dropped\n")
    for r in summary:
        f.write("\t".join(map(str, r)) + "\n")

# raw arms: every finding shown
key = cand.tsv(os.path.join(HERE, "judging", "pool-key.tsv"))
raw_cost = {}
for arm, name in (("C-dev raw", "C-dev-isolated"), ("A", "A"), ("E0", "E0")):
    for k in key:
        if k["arm"] == name and k["case"] in cand.CASES:
            buckets[arm].append((k["case"], k["item_id"], "shown"))
    cs = cand.run_costs(name)
    raw_cost[arm] = sum(cs.values()) / len(cs)
cost = {a: raw_cost[a] for a in raw_cost}
for arm in ("V-all", "3P"):
    rows = [r for r in summary if r[2] == arm]
    if rows:
        cost[arm] = sum(r[6] for r in rows) / len(rows)

with open(os.path.join(T, "scoring.tsv"), "w") as f:
    cols = ["arm", "runs", "cost_per_run"] + [f"{b}_{c}_{k}" for b in ("shown", "tail", "dropped") for c in CLASSES[:4] for k in ("n", "distinct")]
    f.write("\t".join(cols) + "\n")
    for arm in ("C-dev raw", "V-all", "3P", "A", "E0"):
        if arm not in buckets:
            continue
        row = [arm, len([r for r in summary if r[2] == arm]) or 9, round(cost[arm], 4)]
        for b in ("shown", "tail", "dropped"):
            for c in CLASSES[:4]:
                items = [(case, i) for case, i, bb in buckets[arm] if bb == b and verdict[i]["verdict"] == c]
                row += [len(items), len({(case, verdict[i]["cluster"]) for case, i in items})]
        f.write("\t".join(map(str, row)) + "\n")
print(open(os.path.join(T, "scoring.tsv")).read())
