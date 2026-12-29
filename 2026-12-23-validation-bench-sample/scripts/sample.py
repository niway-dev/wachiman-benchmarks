#!/usr/bin/env python3
"""Put Validation Bench's pull requests in one fixed order, balanced at every prefix.

Usage: python3 -I sample.py <validation-bench-v0.1.jsonl> > order.tsv

Reads the repository, the number of changed files and the number and severity of the labelled bugs.
It never reads or prints what a bug is.
"""
import collections
import hashlib
import json
import sys

SEED = "wachiman-validation-bench-sample-1"


def key(row):
    return hashlib.sha256(f"{SEED}:{row['repo']}#{row['pr']}".encode()).hexdigest()


def third(value, values):
    ranked = sorted(values)
    return "low" if value <= ranked[len(ranked) // 3] else "mid" if value <= ranked[2 * len(ranked) // 3] else "high"


with open(sys.argv[1]) as f:
    rows = [json.loads(line) for line in f]
bug_counts = [len(r["bugs"]) for r in rows]
file_counts = [r["changed_files"] for r in rows]

strata = collections.defaultdict(list)
for r in rows:
    severe = "severe" if any(b["severity"] in ("P0", "P1") for b in r["bugs"]) else "minor"
    strata[severe, third(len(r["bugs"]), bug_counts), third(r["changed_files"], file_counts)].append(r)

# The k-th of n pull requests of a stratum sits at (k + 0.5) / n, so a prefix holds each stratum in proportion.
placed = []
for name, members in strata.items():
    for k, r in enumerate(sorted(members, key=key)):
        placed.append(((k + 0.5) / len(members), key(r), "/".join(name), r))
placed.sort(key=lambda p: p[:2])

print("position\ttask\trepo\tpr\tstratum")
for i, (_, _, name, r) in enumerate(placed, 1):
    print(f"{i}\t{r['task']}\t{r['repo']}\t{r['pr']}\t{name}")
