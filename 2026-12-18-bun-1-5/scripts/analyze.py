import csv, statistics as st, sys, os
# Usage: python3 analyze.py <folder holding the <machine>-*.tsv files>
root = sys.argv[1]
K = {"linux-desktop": 0.037, "mac-mini": 0.154, "macbook-pro": 0.186}  # sampler CPU per wall second, measured with `measure.py ... "sleep 30"`
med = lambda xs: st.median(xs) if xs else float("nan")
for host in ["linux-desktop", "mac-mini", "macbook-pro"]:
    d = f"{root}"
    if not os.path.exists(f"{d}/{host}-micro.tsv"): continue
    print(f"\n######## {host}: {open(d+f'/{host}-hw.txt').read().strip()}")
    m = {}
    for row in csv.reader(open(f"{d}/{host}-micro.tsv"), delimiter="\t"):
        m.setdefault(row[3], {}).setdefault(row[2], []).append(float(row[4]))
    print("micro (median ns/op, 1.4.5 -> 1.5.0, speedup)")
    for case, v in m.items():
        a, b = med(v.get("bin145", [])), med(v.get("bin150", []))
        print(f"  {case:48s} {a:14.1f} {b:14.1f}  {a/b:6.2f}x")
    idle = {}
    for row in csv.reader(open(f"{d}/{host}-idle.tsv"), delimiter="\t"):
        idle.setdefault(row[2], []).append((int(row[3]), int(row[4]), int(row[5])))
    print("idle server: requests in 20 s, idle CPU ms over 120 s, RSS MB")
    for b, v in idle.items(): print(f"  {b}: {v}")
    rows = list(csv.DictReader(open(f"{d}/{host}-results.tsv"), delimiter="\t"))
    groups = {}
    for r in rows:
        if r["phase"] == "tests" and r["round"] == "0": continue
        groups.setdefault((r["phase"], r["label"]), []).append(r)
    print("phase/label: n, wall med, cpu adj med, peak single MB med, workers sum MB med, fail set")
    for (p, l), rs in groups.items():
        w = [float(r["wall_s"]) for r in rs]; c = [float(r["cpu_s"]) - float(r["wall_s"]) * K[host] for r in rs]
        print(f"  {p:7s} {l:40s} n={len(rs)} wall={med(w):8.2f} cpu={med(c):8.2f} rss={med([float(r['peak_rss_mb']) for r in rs]):6.0f} tree={med([float(r['peak_tree_rss_mb']) for r in rs]):6.0f} exit={set(r['exit'] for r in rs)} fail={sorted(set(r['fail'] for r in rs))}")
