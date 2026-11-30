"""Build blind scoring packages: per PR, the reference defects and every run's findings.

usage: python3 build.py <run-dir>...   (run from this directory)
Writes packages/<pr>.md and runs-key.tsv (anonymous run code -> run directory).
"""
import csv, json, os, random, re, sys
from collections import defaultdict

key = list(csv.DictReader(open("key.tsv"), delimiter="\t"))
events = [r for r in csv.DictReader(open("../events.tsv"), delimiter="\t")]
runs = sys.argv[1:]
rng = random.Random(20261129)
codes = [f"R{i+1}" for i in range(len(runs))]
rng.shuffle(codes)
with open("runs-key.tsv", "w") as f:
    f.write("code\trun\n")
    for c, r in sorted(zip(codes, runs)):
        f.write(f"{c}\t{os.path.basename(r.rstrip('/'))}\n")
by_pr = defaultdict(list)
for e in events:
    by_pr[e["pr"]].append(e)
fcount = 0
for pr, evs in by_pr.items():
    out = [f"# PR {pr}\n"]
    for e in evs:
        eid = e["id"]
        out.append(f"\n## Event {eid}: reviewed range {e['base']}..{e['head']}\n")
        out.append("\n### Reference defects\n")
        for k in key:
            if k["event"] == eid:
                out.append(f"\n#### {k['defect']} `{k['loc']}`\n\n{k['text']}\n")
        out.append("\n### Findings\n")
        for c, r in sorted(zip(codes, runs)):
            p = os.path.join(r, f"{eid}.json")
            if not os.path.exists(p):
                out.append(f"\n(run {c}: no review for this event)\n")
                continue
            d = json.load(open(p))
            for n, f in enumerate(d.get("findings") or [], 1):
                fid = f"{eid}-{c}-f{n:02d}"
                fcount += 1
                body = re.sub(r"\s+", " ", f.get("body", "")).strip()[:1200]
                out.append(f"\n#### {fid} `{f.get('path')}:{f.get('line')}`\n\n{f.get('title','')}\n\n{body}\n")
    open(f"packages/{pr}.md", "w").write("".join(out))
print(f"{len(by_pr)} packages, {fcount} findings, {len(runs)} runs")
