#!/usr/bin/env python3
"""Write runs/usage.tsv from the `wachiman-cost {...}` lines of every Wachiman stderr log.
A run with several lines (several batches or calls) is summed. Claude Code (C-*) runs have none and are skipped.
columns: case, arm, repeat, turns, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, cost_usd
"""
import glob, json, os, re

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..")))
KEYS = ["turns", "input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens", "cost_usd"]
rows = []
for path in sorted(glob.glob(os.path.join(HERE, "runs", "*", "*.stderr.log"))):
    case = os.path.basename(os.path.dirname(path))
    m = re.match(r"^(.*?)(?:\.(r\d+))?\.stderr\.log$", os.path.basename(path))
    arm, rep = m.group(1), m.group(2) or "r1"
    tot, n = dict.fromkeys(KEYS, 0), 0
    for line in open(path, errors="replace"):
        if line.startswith("wachiman-cost "):
            d = json.loads(line[len("wachiman-cost "):])
            n += 1
            for k in KEYS:
                tot[k] += d.get(k) or 0
    if n:
        rows.append([case, arm, rep] + [round(tot[k], 6) if k == "cost_usd" else int(tot[k]) for k in KEYS])
with open(os.path.join(HERE, "runs", "usage.tsv"), "w") as f:
    f.write("\t".join(["case", "arm", "repeat"] + KEYS) + "\n")
    for r in rows:
        f.write("\t".join(map(str, r)) + "\n")
print(len(rows), "runs")
