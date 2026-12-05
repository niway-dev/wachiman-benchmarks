#!/usr/bin/env python3
"""Calibrate the scripted judge against the baseline verdicts. See scripts/calibrate-judge.sh."""
import argparse, collections, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import balance, bench_io as io, bench_lib as L
from rerun import CHUNK, pool_rows


def main(argv):
    home = os.environ.get("HOME", os.path.expanduser("~"))
    p = argparse.ArgumentParser(prog="calibrate-judge.sh")
    p.add_argument("--label", required=True, type=L._label, help="output goes to runs/<label>/calibration.{md,json}")
    p.add_argument("--sample", type=L._positive(int), default=30)
    p.add_argument("--seed", type=int, default=66)
    p.add_argument("--cases", type=L._csv_choice(L.ALL_CASES, "case"), default=None, help="limit the sample to these cases (default all)")
    p.add_argument("--work-dir", default=os.path.join(home, ".cache", "wachiman-bench-tmp", "work"))
    p.add_argument("--budget", type=L._positive(float), default=5.0, help="USD for the judge calls")
    args = p.parse_args(argv)
    runs_dir = os.path.join(io.HERE, "runs", args.label)
    os.makedirs(runs_dir, exist_ok=True)
    key, ver, pool_ = balance.load_key(), balance.load_verdicts(), pool_rows(os.path.join(io.HERE, "judging", "pool.tsv"))
    ids = L.sample_items(key, ver, args.sample, args.seed, args.cases)
    cases = sorted({key[i]["case"] for i in ids})
    sources = io.ensure_sources(args.work_dir, cases)
    work_label = os.path.join(args.work_dir, args.label)
    by_case = collections.defaultdict(list)
    for i in ids:
        by_case[key[i]["case"]].append(i)
    new, spent = {}, 0.0
    for case in cases:
        io.build_case(case, sources, work_label)
        base = open(os.path.join(work_label, case, "base-A.sha")).read().strip()
        key_rows = io.demo_key_table(sources["DEMO_SHOP"], case)[1] if case in L.DEMO_CASES else io.load_key_table(case)
        names = L.baseline_clusters(key, ver, case)
        for i in range(0, len(by_case[case]), CHUNK):
            if not L.budget_allows(spent, args.budget):
                io.log(f"budget ${args.budget:.2f} reached; the rest of the sample is not re-judged")
                break
            chunk = by_case[case][i:i + CHUNK]
            items = [dict(item_id=x, file=pool_[x]["file"], line=pool_[x]["line"],
                          severity_as_reported=pool_[x]["severity_as_reported"], text=pool_[x]["text"]) for x in chunk]
            rows, missing, cost, _ = io.judge_items(case, items, os.path.join(work_label, case, "A"), base, names, key_rows)
            spent += cost
            new.update({r["item_id"]: r for r in rows})
            io.log(f"calibration {case}: {len(rows)}/{len(chunk)} judged, ${cost:.3f}")
    m = L.calibration_metrics({i: ver[i] for i in ids}, new)
    md = L.calibration_markdown(m, len(ids), args.seed, args.cases or sorted({key[i]["case"] for i in key}))
    md += f"\nItems judged {m['n']} of {len(ids)} sampled. Judge spend ${spent:.2f}. The baseline cluster names of the case were given to the judge, as in a rerun, " \
          "so cluster agreement measures reuse, not independent naming.\n"
    with open(os.path.join(runs_dir, "calibration.md"), "w") as f:
        f.write(md)
    with open(os.path.join(runs_dir, "calibration.json"), "w") as f:
        json.dump({"metrics": m, "sample": ids, "seed": args.seed, "spend_usd": round(spent, 4),
                   "pairs": [{"item_id": i, "baseline": ver[i]["verdict"], "judge": new[i]["verdict"],
                              "baseline_cluster": ver[i]["cluster"], "judge_cluster": new[i]["cluster"]} for i in ids if i in new]}, f, indent=1)
    with open(os.path.join(runs_dir, "judge-costs.tsv"), "a") as f:
        f.write(f"calibration\t{spent:.6f}\t{m['n']}\t{len(ids)}\n")
    print(md)


if __name__ == "__main__":
    main(sys.argv[1:])
