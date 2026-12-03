"""Build blind scoring packages: per case, all findings of both arms, arm labels removed, shuffled.
usage: python3 -I blind.py <runs-dir> <cases.tsv> <out-dir>"""
import csv, json, random, sys, os
runs, cases_tsv, out = sys.argv[1:4]
rng = random.Random(20261203)
cases = {r["id"]: r for r in csv.DictReader(open(cases_tsv), delimiter="\t")}
ids = sorted(f[:-5] for f in os.listdir(os.path.join(runs, "patrol")) if f.endswith(".json"))
key = {}
os.makedirs(os.path.join(out, "packages"), exist_ok=True)
for n, cid in enumerate(ids, 1):
    items = []
    for arm in ("patrol", "detective"):
        p = os.path.join(runs, arm, cid + ".json")
        if not os.path.exists(p): continue
        for f in json.load(open(p)).get("findings") or []:
            items.append((arm, f))
    rng.shuffle(items)
    c = cases[cid]
    label = f"C{n}"
    lines = [f"# Case {label}", "", f"**golden_cause:** {c['golden_cause']}", "",
             f"**golden_location:** {c['golden_location']}", "", f"**class:** {c['class']}", "",
             f"## Findings ({len(items)})", ""]
    for i, (arm, f) in enumerate(items, 1):
        fid = f"{label}-F{i:02d}"
        key[fid] = {"case": cid, "arm": arm, "path": f.get("path"), "line": f.get("line"), "title": f.get("title")}
        lines += [f"### {fid}", "", f"- location: `{f.get('path')}:{f.get('line')}`", f"- severity: {f.get('severity')}",
                  f"- title: {f.get('title')}", "", (f.get("body") or "").strip(), ""]
    open(os.path.join(out, "packages", label + ".md"), "w").write("\n".join(lines))
    key[label] = cid
json.dump(key, open(os.path.join(out, "key.json"), "w"), indent=1)
print(len(ids), "cases,", sum(1 for k in key if "-F" in k), "findings")
