#!/usr/bin/env python3
"""One command to rerun the custom-prompts benchmark after an engine change and compare it with the baseline.
See scripts/rerun.sh and the README ("How to rerun")."""
import collections, csv, json, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import balance, bench_io as io, bench_lib as L, pool

HERE = io.HERE
SEED = 66
CHUNK = 12            # findings per judge call


def build_pool(runs_dir, label_dir):
    """Append the findings of runs not yet pooled to runs/<label>/judging/{pool,pool-key}.tsv. Ids are n-0001, ..."""
    jd = os.path.join(runs_dir, "judging")
    os.makedirs(jd, exist_ok=True)
    kp, pp = os.path.join(jd, "pool-key.tsv"), os.path.join(jd, "pool.tsv")
    seen, last = set(), 0
    if os.path.exists(kp):
        for r in balance.read_tsv(kp):
            seen.add((r["case"], r["arm"], r["repeat"]))
            last = max(last, int(r["item_id"].split("-")[1]))
    items = []
    for case in sorted(d for d in os.listdir(runs_dir) if os.path.isdir(os.path.join(runs_dir, d)) and d != "judging"):
        for fn in sorted(os.listdir(os.path.join(runs_dir, case))):
            if not fn.endswith(".json"):
                continue
            c, arm, rep = pool.parse_name(os.path.join(runs_dir, case, fn))
            if (c, arm, rep) in seen:
                continue
            doc = json.load(open(os.path.join(runs_dir, case, fn)))
            it = pool.wachiman_findings(doc) if "findings" in doc else pool.claude_findings(doc.get("result") or "")
            for file_, line, sev, text in it:
                if text:
                    items.append((c, file_, line, sev, text, "demo-shop" if c in pool.DEMO else "hard", arm, rep))
            seen.add((c, arm, rep))
    import random
    random.Random(SEED).shuffle(items)
    esc = lambda s: str(s).replace("\\", "\\\\").replace("\t", "\\t").replace("\r", "").replace("\n", "\\n")
    fresh_p, fresh_k = not os.path.exists(pp), not os.path.exists(kp)
    with open(pp, "a") as p, open(kp, "a") as k:
        if fresh_p: p.write("item_id\tcase\tfile\tline\tseverity_as_reported\ttext\n")
        if fresh_k: k.write("item_id\tset\tcase\tarm\trepeat\n")
        for i, (case, file_, line, sev, text, st, arm, rep) in enumerate(items, last + 1):
            iid = f"n-{i:04d}"
            p.write("\t".join([iid, case, esc(file_), esc(line), sev, esc(text)]) + "\n")
            k.write("\t".join([iid, st, case, arm, rep]) + "\n")
    return len(items)


def pool_rows(path):
    unesc = lambda s: s.replace("\\n", "\n").replace("\\t", "\t").replace("\\\\", "\\")
    return {r["item_id"]: {**r, "file": unesc(r["file"]), "line": unesc(r["line"]), "text": unesc(r["text"])}
            for r in balance.read_tsv(path)}


def judge_pending(args, runs_dir, work_label, sources, base_key, base_ver):
    """Judge every pooled finding that has no verdict yet, per case, in chunks. Gated by the budget."""
    jd = os.path.join(runs_dir, "judging")
    vpath, jcosts = os.path.join(jd, "verdicts.tsv"), os.path.join(runs_dir, "judge-costs.tsv")
    pool_ = pool_rows(os.path.join(jd, "pool.tsv"))
    done = {r["item_id"]: r for r in balance.read_tsv(vpath)} if os.path.exists(vpath) else {}
    by_case = collections.defaultdict(list)
    for iid, r in pool_.items():
        if iid not in done:
            by_case[r["case"]].append(iid)
    for case in sorted(by_case):
        base = open(os.path.join(work_label, case, "base-A.sha")).read().strip()
        repo = os.path.join(work_label, case, "A")
        if case in L.DEMO_CASES:
            _, key_rows = io.demo_key_table(sources["DEMO_SHOP"], case)
        else:
            key_rows = io.load_key_table(case)
        ids = by_case[case]
        for i in range(0, len(ids), CHUNK):
            if not L.budget_allows(io.spent(runs_dir), args.budget):
                io.log(f"budget {args.budget} reached: {sum(len(v) for v in by_case.values()) - len(done)} findings stay unjudged")
                return
            chunk = ids[i:i + CHUNK]
            rows_new = [dict(item_id=x, file=pool_[x]["file"], line=pool_[x]["line"],
                             severity_as_reported=pool_[x]["severity_as_reported"], text=pool_[x]["text"]) for x in chunk]
            names = L.baseline_clusters(base_key, base_ver, case)
            seen_names = {n for n, _ in names}
            names += [(r["cluster"], r["reason"]) for r in done.values()
                      if pool_[r["item_id"]]["case"] == case and r["verdict"] in L.FOUND and r["cluster"] not in seen_names
                      and not seen_names.add(r["cluster"])]
            rows, missing, cost, _ = io.judge_items(case, rows_new, repo, base, names, key_rows)
            for attempt in range(1):   # one retry for findings the judge skipped
                if not missing or not L.budget_allows(io.spent(runs_dir) + cost, args.budget):
                    break
                again = [r for r in rows_new if r["item_id"] in missing]
                more, missing, c2, _ = io.judge_items(case, again, repo, base, names, key_rows)
                rows += more; cost += c2
            io.write_verdicts(vpath, rows)
            with open(jcosts, "a") as f:
                f.write(f"{case}\t{cost:.6f}\t{len(rows)}\t{len(chunk)}\n")
            done.update({r["item_id"]: r for r in rows})
            io.log(f"judged {case}: {len(rows)}/{len(chunk)} findings, ${cost:.3f}")


def score_demo(runs_dir, sources):
    """caught / false positives per demo case and run, from key.yml (README, Scoring)."""
    jd = os.path.join(runs_dir, "judging")
    key, ver, pool_ = balance.load_key(os.path.join(jd, "pool-key.tsv")), balance.load_verdicts([os.path.join(jd, "verdicts.tsv")]), \
        pool_rows(os.path.join(jd, "pool.tsv"))
    runs = collections.defaultdict(list)
    for iid, k in key.items():
        if k["case"] in L.DEMO_CASES and iid in ver:
            runs[(k["case"], k["arm"], k["repeat"])].append({"file": pool_[iid]["file"], "line": pool_[iid]["line"],
                                                            "severity": pool_[iid]["severity_as_reported"],
                                                            "matches_known": ver[iid]["matches_known"]})
    out = []
    for case, arm, rep in sorted({(c, a, r) for c, a, r in runs} | {(r[0], *_split(r[1])) for r in io.read_costs(os.path.join(runs_dir, "costs.tsv")) if r[0] in L.DEMO_CASES}):
        spec, _ = io.demo_key_table(sources["DEMO_SHOP"], case)
        items = runs.get((case, arm, rep), [])
        out.append({"case": case, "arm": arm, "repeat": rep, "kind": spec["kind"],
                    "caught": L.demo_caught(spec["expected"], items) if spec["expected"] else "",
                    "fp": L.demo_false_positives(items) if spec["kind"] == "clean" else ""})
    return out


def _split(tag):
    arm, _, rep = tag.partition(".")
    return arm, rep or "r1"


def make_report(args, runs_dir, meta, demo_scores):
    jd = os.path.join(runs_dir, "judging")
    cases = set(args.cases)
    bkey, bver, bcosts = balance.load_key(), balance.load_verdicts(), balance.load_costs()
    nkey = balance.load_key(os.path.join(jd, "pool-key.tsv")) if os.path.exists(os.path.join(jd, "pool-key.tsv")) else {}
    nver = balance.load_verdicts([os.path.join(jd, "verdicts.tsv")]) if os.path.exists(os.path.join(jd, "verdicts.tsv")) else {}
    ncosts = io.read_costs(os.path.join(runs_dir, "costs.tsv"))
    arms = {L.norm_arm(a) for a in args.arms}
    base = {sa: r for sa, r in balance.balance_rows(bkey, bver, bcosts, cases=cases, quiet=True).items() if sa[1] in arms}
    new = balance.balance_rows(nkey, nver, ncosts, cases=cases, quiet=True)
    unjudged = [i for i in nkey if i not in nver]
    brec = {sa: r for sa, r in balance.recall(bkey, bver, cases).items() if sa[1] in arms}
    nrec = balance.recall(nkey, nver, cases)
    w = meta["wachiman"]
    lines = [f"# Rerun {args.label} against the baseline", "",
             f"- Engine: `{w['command']}`, version {w['version']}, commit {(w['commit'] or 'unknown')[:10]}"
             f"{' (dirty checkout)' if w['dirty'] else ''}",
             f"- Arms: {', '.join(args.arms)}. Cases: {', '.join(args.cases)}. Repeats: {args.repeats}. Model {meta['model']}, effort {meta['effort']}.",
             f"- Spend: ${meta['spend_usd']:.2f} of a ${args.budget:.2f} budget (runs and judge).",
             "- Baseline: engine 1.24.0 (the numbers in the README), limited to the same arms and cases as this run. The baseline has "
             "1 run per case for demo-shop and up to 3 for the hard cases, so counts of runs differ unless you rerun with the same repeats.",
             ""]
    if unjudged:
        lines += [f"**{len(unjudged)} findings have no verdict (budget or judge failure); counts below miss them.**", ""]
    lines += ["## Comparison", "", L.comparison_markdown(base, new, brec, nrec, args.label),
              "Distinct counts are (case, cluster) pairs. Recall, 1 pass is the mean over single repeats (one repeat of every case) "
              "of distinct real or real-minor clusters; all passes is the union over the repeats. Key hits come from the judge's "
              "`matches_known` column. Cost is per run, API-equivalent, judge excluded.", ""]
    if demo_scores:
        lines += ["## Demo-shop key (key.yml, file and lines +-10)", "", "| Case | Arm | Repeat | Kind | Caught | Medium-or-higher findings on a clean change |", "|---|---|---|---|---|---|"]
        for s in demo_scores:
            c = {True: "yes", False: "no", "": "-"}[s["caught"]]
            lines.append(f"| {s['case']} | {s['arm']} | {s['repeat']} | {s['kind']} | {c} | {s['fp'] if s['fp'] != '' else '-'} |")
        lines.append("")
    cal = os.path.join(runs_dir, "calibration.md")
    if os.path.exists(cal):
        lines += [open(cal).read().strip(), ""]
    else:
        lines += ["## Judge calibration", "", "Not run for this label. The baseline verdicts came from a different judge setup, so the "
                  f"scripted judge's labels may not match them. Run `scripts/calibrate-judge.sh --label {args.label}`.", ""]
    text = "\n".join(lines)
    with open(os.path.join(runs_dir, "report.md"), "w") as f:
        f.write(text)
    return text


def dry_run(args, runs):
    bcosts = balance.load_costs()
    total, per, missing = L.estimate_cost(runs, bcosts)
    items, judge_usd = L.estimate_judge(runs, balance.load_key())
    print(f"Plan for label {args.label}: {len(runs)} runs ({len(args.cases)} cases x {len(args.arms)} arms x {args.repeats} repeats)")
    print(f"Engine command: {args.wachiman}\nWork dir: {args.work_dir}\nOutput: runs/{args.label}/")
    for case, arm, rep in runs:
        est = per.get((L.set_of(case), arm))
        print(f"  {case}\t{arm}\t{rep or 'r1'}\t{'~$%.2f' % est if est is not None else 'no baseline cost'}")
    print(f"Estimated run cost from baseline per-run means: ${total:.2f}")
    print(f"Estimated judge cost: ~{items:.0f} findings x ${L.JUDGE_USD_PER_ITEM:.2f} = ${judge_usd:.2f}")
    if missing:
        print("No baseline cost for: " + ", ".join(f"{s}/{a}" for s, a in missing) + " (not in the estimate)")
    print(f"Estimated total ${total + judge_usd:.2f}; budget ${args.budget:.2f}" + ("  (the estimate EXCEEDS the budget)" if total + judge_usd > args.budget else ""))
    print("Dry run: nothing fetched, run or spent.")


def main(argv):
    args = L.parse_args(argv)
    runs = L.plan_runs(args.cases, args.arms, args.repeats)
    if args.dry_run:
        return dry_run(args, runs)
    runs_dir = os.path.join(HERE, "runs", args.label)
    os.makedirs(runs_dir, exist_ok=True)
    work_label = os.path.join(args.work_dir, args.label)
    io.bench_tmp()
    info = io.engine_info(args.wachiman)
    if any(a in args.arms for a in ("E0", "E1", "E2", "E3")) and not os.environ.get("WACHIMAN_ENGINE_DIR"):
        raise SystemExit("arms E0 to E3 need WACHIMAN_ENGINE_DIR")
    sources = io.ensure_sources(args.work_dir, args.cases)
    for case in args.cases:
        io.build_case(case, sources, work_label)
    stopped = False
    for case, arm, rep in runs:
        tag = arm + (f".{rep}" if rep else "")
        if io.run_done(runs_dir, case, tag):
            io.log(f"skip {case} {tag}: already done")
            continue
        if not L.budget_allows(io.spent(runs_dir), args.budget):
            io.log(f"budget ${args.budget:.2f} reached (spent ${io.spent(runs_dir):.2f}): stopping before {case} {tag}")
            stopped = True
            break
        io.run_arm(case, arm, rep, work_label, runs_dir, args.wachiman)
    io.write_meta(runs_dir, args, info, io.spent(runs_dir))
    build_pool(runs_dir, work_label)
    bkey, bver = balance.load_key(), balance.load_verdicts()
    judge_pending(args, runs_dir, work_label, sources, bkey, bver)
    meta = io.write_meta(runs_dir, args, info, io.spent(runs_dir))
    meta["stopped_by_budget"] = stopped
    demo = score_demo(runs_dir, sources) if any(c in L.DEMO_CASES for c in args.cases) else []
    print(make_report(args, runs_dir, meta, demo))


if __name__ == "__main__":
    main(sys.argv[1:])
