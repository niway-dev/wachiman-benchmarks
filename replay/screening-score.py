#!/usr/bin/env python3
"""Pre-match the findings of a screening run to the answer key by file and line range.

usage: python3 -I screening-score.py [--tolerance N] [--verified] <results-dir>

Reads run-<k>/<id>.json (or <id>.verified.json with --verified) and replay/screening-key.tsv. A
finding is a candidate for a key defect when its path ends with the key's path and its line lies
within [line_start - N, line_end + N] (default N = 10); a key row with no lines matches on the
path alone. This is a pre-match by location, not a verdict: it never reads wording, so a finding
on the right lines can still be about something else, and a real finding on other lines stays
unmatched. A judge reads both lists. Writes score.tsv (one row per defect and run) and
unmatched.md (every finding no defect claimed, grouped by run and case, for the judge) into the
results folder, and prints the per-run totals.
"""
import csv
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def load_key():
    key = {}
    with open(HERE / "screening-key.tsv", newline="") as fh:
        for row in csv.DictReader(fh, delimiter="\t"):
            key.setdefault(row["case"], []).append(row)
    return key


def candidate(finding, defect, tol):
    path = finding.get("path", "")
    if not (path == defect["path"] or path.endswith("/" + defect["path"]) or defect["path"].endswith("/" + path)):
        return False
    if not defect["line_start"]:
        return True
    line = finding.get("line")
    if line is None:
        return False
    return int(defect["line_start"]) - tol <= line <= int(defect["line_end"] or defect["line_start"]) + tol


def main(argv):
    tol, verified, args = 10, False, []
    i = 0
    while i < len(argv):
        if argv[i] == "--tolerance":
            tol = int(argv[i + 1]); i += 2
        elif argv[i] == "--verified":
            verified = True; i += 1
        else:
            args.append(argv[i]); i += 1
    if len(args) != 1:
        sys.exit(__doc__)
    root = Path(args[0])
    key = load_key()
    rows, unmatched = [], []
    for run in sorted(p for p in root.glob("run-*") if p.is_dir()):
        for res in sorted(run.glob("*.json")):
            if res.name.endswith(".verified.json") != verified:
                continue
            case = res.name.split(".")[0]
            findings = json.loads(res.read_text()).get("findings", [])
            claimed = set()
            for d in key.get(case, []):
                hits = [n for n, f in enumerate(findings) if candidate(f, d, tol)]
                claimed.update(hits)
                rows.append([run.name, case, d["defect"], d["severity"], len(hits),
                             "; ".join(f"{findings[n]['path']}:{findings[n].get('line')}" for n in hits)])
            for n, f in enumerate(findings):
                if n not in claimed:
                    unmatched.append((run.name, case, f))
    with open(root / "score.tsv", "w") as fh:
        fh.write("run\tcase\tdefect\tseverity\tcandidate_findings\tlocations\n")
        for r in rows:
            fh.write("\t".join(str(x) for x in r) + "\n")
    with open(root / "unmatched.md", "w") as fh:
        fh.write("# Findings no key defect claimed by location\n\nA judge rules on each: real (a defect the key lacks), style or false.\n")
        cur = None
        for run, case, f in unmatched:
            if (run, case) != cur:
                fh.write(f"\n## {run} / {case}\n\n")
                cur = (run, case)
            fh.write(f"- `{f.get('path')}:{f.get('line')}` [{f.get('severity')} · {f.get('topic')}] {f.get('title')}\n")
    by_run = {}
    for r in rows:
        t = by_run.setdefault(r[0], [0, 0])
        t[0] += 1
        t[1] += 1 if r[4] else 0
    for run, (total, hit) in sorted(by_run.items()):
        print(f"{run}: {hit} of {total} key defects have a finding on their lines (candidates, not verdicts)")
    print(f"{len(unmatched)} findings unmatched, listed in {root / 'unmatched.md'}")


if __name__ == "__main__":
    main(sys.argv[1:])
