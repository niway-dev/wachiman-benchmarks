#!/usr/bin/env python3
"""Phase 2: joins three-phase/candidates.json with the scorer's answers (scores.json), applies R1 per run, writes
three-phase/phase2.json: {"<case>.<rN>": {"cost_scorer": usd, "items": [{item_id, severity, behaves, r1, r1_rank, kept}]}}."""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..", "..")))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import r1

T = os.path.join(HERE, "three-phase")
cands = json.load(open(os.path.join(T, "candidates.json")))
scores = json.load(open(os.path.join(T, "scores.json")))
out = {}
for run, r in cands.items():
    items = [{"item_id": c["item_id"], "severity": c["severity"], "behaves": scores[c["item_id"]]["behaves"]} for c in r["candidates"]]
    r1.score(items)
    r1.cut(items)
    out[run] = {"cost_scorer": sum(scores[c["item_id"]]["cost"] for c in r["candidates"]), "items": items}
json.dump(out, open(os.path.join(T, "phase2.json"), "w"), indent=1)
for run, r in out.items():
    print(run, "n", len(r["items"]), "tail", sum(not i["kept"] for i in r["items"]), [(i["item_id"], i["severity"][0], i["behaves"], i["r1_rank"]) for i in r["items"]])
