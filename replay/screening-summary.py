#!/usr/bin/env python3
"""Cost and verdict summary of a screening results folder, as TSV on stdout.

usage: python3 -I screening-summary.py <results-dir>

One row per run-<k>/<id>.json: review cost (sum of cost_usd over the .cost lines, an API-price
estimate on the subscription), findings, and, when <id>.verified.json exists, the verifier's cost
(from <id>.verify.log) and how many findings it supported, refuted, left inconclusive or did not
reach. A totals row per run closes each run.
"""
import json
import sys
from pathlib import Path


def cost_lines(path):
    total, calls = 0.0, 0
    if path.exists():
        for line in path.read_text().splitlines():
            if line.startswith("wachiman-cost "):
                try:
                    c = json.loads(line[len("wachiman-cost "):])
                except ValueError:
                    continue
                calls += 1
                total += c.get("cost_usd") or c.get("countedUsd") or 0.0
    return total, calls


def verdicts(path):
    counts = {"supported": 0, "refuted": 0, "inconclusive": 0, "unverified": 0}
    findings = json.loads(path.read_text()).get("findings", [])
    for f in findings:
        status = (f.get("verification") or {}).get("status", "unverified")
        counts[status if status in counts else "unverified"] += 1
    return len(findings), counts


def main(root):
    cols = ["run", "case", "findings", "review_usd", "review_calls", "verify_usd", "supported", "refuted", "inconclusive", "unverified"]
    print("\t".join(cols))
    for run in sorted(p for p in Path(root).glob("run-*") if p.is_dir()):
        tot = {"findings": 0, "review": 0.0, "verify": 0.0, "v": False}
        for res in sorted(p for p in run.glob("*.json") if not p.name.endswith(".verified.json")):
            case = res.stem
            n, _ = verdicts(res)
            rc, calls = cost_lines(run / f"{case}.cost")
            ver = run / f"{case}.verified.json"
            if ver.exists():
                _, c = verdicts(ver)
                vc, _ = cost_lines(run / f"{case}.verify.log")
                vals = [f"{vc:.4f}", c["supported"], c["refuted"], c["inconclusive"], c["unverified"]]
                tot["verify"] += vc
                tot["v"] = True
            else:
                vals = ["", "", "", "", ""]
            tot["findings"] += n
            tot["review"] += rc
            print("\t".join(str(x) for x in [run.name, case, n, f"{rc:.4f}", calls, *vals]))
        print("\t".join(str(x) for x in [run.name, "TOTAL", tot["findings"], f"{tot['review']:.4f}", "", f"{tot['verify']:.4f}" if tot["v"] else "", "", "", "", ""]))


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
