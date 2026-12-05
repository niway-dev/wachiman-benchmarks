#!/usr/bin/env python3
"""Phase 1 candidates of the three-phase pipeline: the findings of each existing C-dev-isolated run on the hard cases,
as already split into the pool. judging/pool-key.tsv gives only the item ids of a (case, arm, repeat);
judging/pool.tsv gives file, line, severity and text. Writes three-phase/candidates.json:
{"<case>.<rN>": {"cost_phase1": usd, "candidates": [{item_id, file, line, severity, text}]}}.
Checks that every candidate has a blind verdict."""
import csv, glob, json, os, sys

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..", "..")))
J = os.path.join(HERE, "judging")
CASES = ["ao-9055", "t3-git-timeout", "t3-detach-session"]
REPEATS = ["r1", "r2", "r3"]


def tsv(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def run_costs(arm):
    """usd per (case, repeat) from runs/costs.tsv; the first repeat carries no suffix there."""
    out = {}
    for line in open(os.path.join(HERE, "runs", "costs.tsv")):
        c = line.rstrip("\n").split("\t")
        if len(c) < 3 or c[0] not in CASES:
            continue
        name, _, rep = c[1].partition(".")
        if name == arm:
            out[(c[0], rep or "r1")] = float(c[2])
    return out


def build(arm="C-dev-isolated"):
    pool = {r["item_id"]: r for r in tsv(os.path.join(J, "pool.tsv"))}
    runs = {}
    for k in tsv(os.path.join(J, "pool-key.tsv")):
        if k["arm"] == arm and k["case"] in CASES:
            runs.setdefault((k["case"], k["repeat"]), []).append(k["item_id"])
    costs = run_costs(arm)
    out = {}
    for case in CASES:
        for rep in REPEATS:
            ids = sorted(runs.get((case, rep), []))
            out[f"{case}.{rep}"] = {
                "cost_phase1": costs[(case, rep)],
                "candidates": [
                    {"item_id": i, "file": pool[i]["file"], "line": pool[i]["line"], "severity": pool[i]["severity_as_reported"], "text": pool[i]["text"]}
                    for i in ids
                ],
            }
    return out


if __name__ == "__main__":
    data = build()
    judged = {r["item_id"] for p in glob.glob(os.path.join(J, "verdicts-*.tsv")) for r in tsv(p)}
    missing = [c["item_id"] for r in data.values() for c in r["candidates"] if c["item_id"] not in judged]
    if missing:
        sys.exit(f"candidates without a verdict: {missing}")
    os.makedirs(os.path.join(HERE, "three-phase"), exist_ok=True)
    json.dump(data, open(os.path.join(HERE, "three-phase", "candidates.json"), "w"), indent=1)
    print({k: len(v["candidates"]) for k, v in data.items()}, "total", sum(len(v["candidates"]) for v in data.values()))
