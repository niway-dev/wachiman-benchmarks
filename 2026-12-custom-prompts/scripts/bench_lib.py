"""Pure parts of the one-command rerun: arguments, plan, budget gate, cost estimate, judge output parsing,
key scoring, calibration metrics and the comparison table. No network, no subprocess, no spend."""
import argparse, collections, json, os, random, re, statistics

DEMO_CASES = ["s-001", "s-008", "s-027", "s-009", "s-012"]
HARD_CASES = ["ao-9055", "t3-git-timeout", "t3-detach-session"]
ALL_CASES = DEMO_CASES + HARD_CASES
W_ARMS = ["W-own-instead", "W-own-instead-vsonnet", "W-own-beside", "W-default-graph", "W-default-v2"]
ARMS = ["A", "B-dev", "B-std", "D", "D-dev", "C-dev-isolated", "C-std-isolated", "E0", "E1", "E2", "E3"] + W_ARMS
# The pitch matrix: the baseline Claude Code arm and the five Wachiman arms (run-arm.sh documents each one).
PITCH_ARMS = ["C-dev-isolated"] + W_ARMS
VERDICTS = ["real", "real-minor", "style", "false", "unverifiable"]
FOUND = ("real", "real-minor")
COLUMNS = ["item_id", "verdict", "severity_judged", "cluster", "matches_known", "reason"]


def _csv_choice(allowed, what):
    def conv(text):
        items = [t for t in text.split(",") if t]
        bad = [t for t in items if t not in allowed]
        if bad or not items:
            raise argparse.ArgumentTypeError(f"unknown {what}: {','.join(bad) or '(empty)'}; allowed: {','.join(allowed)}")
        return items
    return conv


def _positive(kind):
    def conv(text):
        try:
            v = kind(text)
        except ValueError:
            raise argparse.ArgumentTypeError(f"not a number: {text}")
        if v <= 0:
            raise argparse.ArgumentTypeError("must be greater than 0")
        return v
    return conv


def _label(text):
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", text):
        raise argparse.ArgumentTypeError("use letters, digits, '.', '_' and '-' only")
    return text


def parse_args(argv, env=None):
    env = os.environ if env is None else env
    home = env.get("HOME", os.path.expanduser("~"))
    p = argparse.ArgumentParser(prog="rerun.sh", description="Rerun the custom-prompts benchmark and compare with the baseline.")
    p.add_argument("--label", required=True, type=_label, help="name of this run, e.g. v1.25.0; output goes to runs/<label>/")
    p.add_argument("--wachiman", default="wachiman", help="command that starts the engine (default: wachiman on PATH); "
                   "a local checkout works too, e.g. /path/to/wachiman/bin/wachiman")
    p.add_argument("--arms", type=_csv_choice(ARMS, "arm"), default=["A"], help="comma list (default A)")
    p.add_argument("--repeats", type=_positive(int), default=3)
    p.add_argument("--cases", type=_csv_choice(ALL_CASES, "case"), default=list(ALL_CASES), help="comma list (default all 8)")
    p.add_argument("--work-dir", default=os.path.join(home, ".cache", "wachiman-bench-tmp", "work"))
    p.add_argument("--budget", type=_positive(float), default=15.0, help="USD; no run or judge call starts once spend reaches it")
    p.add_argument("--dry-run", action="store_true", help="print the plan and the estimated cost; spend nothing")
    return p.parse_args(argv)


def plan_runs(cases, arms, repeats):
    """(case, arm, rep). The first repeat has an empty tag, like the baseline files (A.json, A.r2.json)."""
    return [(c, a, "" if r == 1 else f"r{r}") for r in range(1, repeats + 1) for c in cases for a in arms]


def budget_allows(spent, budget):
    return spent < budget


def set_of(case):
    return "demo" if case.startswith("s-") else "hard"


def norm_arm(arm):
    return arm.replace("-isolated", "")


def estimate_cost(runs, cost_rows):
    """Estimate from the mean baseline cost per (set, arm). Returns (total, per (set, arm), missing (set, arm))."""
    seen = collections.defaultdict(list)
    for row in cost_rows:
        arm = row[1]
        if arm in ("C-dev", "C-std"):
            continue
        try:
            seen[(set_of(row[0]), arm.partition(".")[0])].append(float(row[2]))
        except ValueError:
            continue
    per, total, missing = {}, 0.0, []
    for case, arm, _ in runs:
        k = (set_of(case), arm)
        if k not in seen:
            if k not in missing:
                missing.append(k)
            continue
        per[k] = statistics.mean(seen[k])
        total += per[k]
    return total, per, missing


JUDGE_USD_PER_ITEM = 0.02   # measured in the smoke run: about $0.02 per judged finding (small sample)


def estimate_judge(runs, key, per_item=JUDGE_USD_PER_ITEM):
    """Estimated judge spend: the mean number of baseline findings per run of each (set, arm), times a cost per item.
    Returns (items, usd)."""
    n_runs, n_items = collections.defaultdict(set), collections.Counter()
    for k in key.values():
        sa = (k["set"] if k["set"] == "hard" else "demo", norm_arm(k["arm"]))
        n_runs[sa].add((k["case"], k["repeat"]))
        n_items[sa] += 1
    items = 0.0
    for case, arm, _ in runs:
        sa = (set_of(case), norm_arm(arm))
        if n_runs[sa]:
            items += n_items[sa] / len(n_runs[sa])
    return items, items * per_item


def _clean_cell(v):
    return re.sub(r"\s+", " ", str(v if v is not None else "")).strip()


def parse_judge_json(text, expected_ids):
    """Parse the judge answer: a JSON array (optionally fenced) of objects with the verdict columns.
    Rows with an unknown id or a verdict outside the rubric are dropped. Returns (rows, missing_ids)."""
    m = re.search(r"```(?:json)?\s*(\[.*?\])\s*```", text, re.S) or re.search(r"(\[\s*\{.*\}\s*\])", text, re.S)
    raw = []
    if m:
        try:
            raw = json.loads(m.group(1))
        except ValueError:
            raw = []
    want, rows, got = set(expected_ids), [], set()
    for r in raw if isinstance(raw, list) else []:
        if not isinstance(r, dict):
            continue
        iid = _clean_cell(r.get("item_id"))
        verdict = _clean_cell(r.get("verdict"))
        if iid not in want or iid in got or verdict not in VERDICTS:
            continue
        cluster = _clean_cell(r.get("cluster")) or "unclustered"
        rows.append({"item_id": iid, "verdict": verdict, "severity_judged": _clean_cell(r.get("severity_judged")) or "-",
                     "cluster": cluster, "matches_known": _clean_cell(r.get("matches_known")) or "-",
                     "reason": _clean_cell(r.get("reason"))})
        got.add(iid)
    return rows, [i for i in expected_ids if i not in got]


def normalize_matches(rows, key_ids):
    """matches_known must be one of the key ids or '-'. A judge sometimes writes the defect's description instead of its id:
    with one key id any non-dash answer means that id; with several, the id must appear in the answer."""
    for r in rows:
        v = r["matches_known"]
        if v in key_ids or v == "-":
            continue
        hit = [k for k in key_ids if re.search(r"(?<![\w-])" + re.escape(k) + r"(?![\w-])", v)]
        r["matches_known"] = hit[0] if hit else (key_ids[0] if len(key_ids) == 1 else "-")
    if not key_ids:
        for r in rows:
            r["matches_known"] = "-"
    return rows


def baseline_clusters(key, ver, case):
    """[(cluster, example reason)] of the real or real-minor baseline items of one case, sorted by name."""
    seen = {}
    for iid, k in key.items():
        v = ver.get(iid)
        if k["case"] == case and v and v["verdict"] in FOUND and v["cluster"] not in seen:
            seen[v["cluster"]] = v.get("reason", "")
    return sorted(seen.items())


def parse_key_yml(text):
    """The few fields of a demo-shop scenario key.yml the scorer needs (no yaml dependency)."""
    spec = {"kind": "", "expected": []}
    cur = None
    for ln in text.splitlines():
        m = re.match(r"^kind:\s*(.*)$", ln)
        if m:
            spec["kind"] = m.group(1).strip()
            continue
        m = re.match(r"^\s*-\s*file:\s*(.*)$", ln)
        if m:
            cur = {"file": m.group(1).strip(), "lines": None, "must_mention": ""}
            spec["expected"].append(cur)
            continue
        m = re.match(r"^\s+lines:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]", ln)
        if m and cur is not None:
            cur["lines"] = (int(m.group(1)), int(m.group(2)))
            continue
        m = re.match(r"^\s+must_mention:\s*(.*)$", ln)
        if m and cur is not None:
            cur["must_mention"] = m.group(1).strip()
    return spec


def demo_caught(expected, items, slack=10):
    """Caught = a finding the judge matched to the key, in the key's file, within +-slack lines (README, Scoring).
    A finding without a line number is accepted on the file alone."""
    for e in expected:
        for it in items:
            if it.get("matches_known") in (None, "", "-") or it.get("file") != e["file"]:
                continue
            line = str(it.get("line") or "").strip()
            if not line.isdigit() or e["lines"] is None or e["lines"][0] - slack <= int(line) <= e["lines"][1] + slack:
                return True
    return False


def demo_false_positives(items):
    """s-012 (clean refactor): findings reported at medium or higher (Wachiman blocker/fix, Claude Code high/medium)."""
    return sum(1 for it in items if it.get("severity") in ("high", "medium"))


def sample_items(key, ver, n, seed, cases):
    """A seeded sample of baseline item ids spread over cases and verdicts (round robin over case x verdict buckets)."""
    buckets = collections.defaultdict(list)
    for iid in sorted(ver):
        k = key.get(iid)
        if k is None or (cases is not None and k["case"] not in cases):
            continue
        buckets[(k["case"], ver[iid]["verdict"])].append(iid)
    rng = random.Random(seed)
    order = sorted(buckets)
    rng.shuffle(order)
    for b in buckets.values():
        rng.shuffle(b)
    out = []
    while len(out) < n and any(buckets.values()):
        for b in order:
            if buckets[b] and len(out) < n:
                out.append(buckets[b].pop())
    return out


def calibration_metrics(base, new):
    """Agreement of a re-judge with the baseline verdicts on the ids both have."""
    ids = [i for i in base if i in new]
    exact = sum(base[i]["verdict"] == new[i]["verdict"] for i in ids)
    rom = sum((base[i]["verdict"] in FOUND) == (new[i]["verdict"] in FOUND) for i in ids)
    pairs = [i for i in ids if base[i]["verdict"] in FOUND and new[i]["verdict"] in FOUND]
    same = sum(base[i]["cluster"] == new[i]["cluster"] for i in pairs)
    return {"n": len(ids), "exact": exact, "real_or_minor": rom, "cluster_pairs": len(pairs), "cluster_same": same}


def pct(a, b):
    return f"{100 * a / b:.0f}%" if b else "n/a"


def calibration_markdown(m, sample_size, seed, cases):
    return "\n".join([
        "## Judge calibration",
        "",
        "The baseline verdicts came from a different judge setup, so the scripted judge was re-run on a fixed random sample of "
        f"baseline items (seed {seed}, {sample_size} sampled over {', '.join(cases) if cases else 'all cases'}, "
        "spread over cases and verdicts) and compared with the baseline verdicts.",
        "",
        "| Measure | Agreement |",
        "|---|---|",
        f"| Exact verdict | {m['exact']}/{m['n']} ({pct(m['exact'], m['n'])}) |",
        f"| Real or real-minor versus not | {m['real_or_minor']}/{m['n']} ({pct(m['real_or_minor'], m['n'])}) |",
        f"| Same cluster, where both say real or real-minor | {m['cluster_same']}/{m['cluster_pairs']} ({pct(m['cluster_same'], m['cluster_pairs'])}) |",
        "",
    ])


def _per_run(r):
    return r["cost"] / r["runs"] if r["runs"] else float("nan")


def comparison_markdown(base, new, base_recall, new_recall, label):
    head = ("| Set | Arm | Cost/run baseline | Cost/run " + label + " | Runs (base / new) | Distinct real (base / new) | "
            "Distinct real-minor (base / new) | False items (base / new) | Key hits (base / new) | "
            "Recall, 1 pass (base / new) | Recall, all passes (base / new) |")
    lines = [head, "|" + "---|" * 11]
    zero = dict(runs=0, cost=0.0, distinct_real=0, distinct_minor=0, false=0, key_hits=0)
    for sa in sorted(new):
        b, n = base.get(sa, zero), new[sa]
        br, nr = base_recall.get(sa), new_recall.get(sa)
        rc = lambda r, k: ("-" if r is None else (f"{r[k]:.1f}" if k == "one_pass" else str(r[k])))
        bc = "-" if not b["runs"] else f"{_per_run(b):.2f}"
        nc = "-" if not n["runs"] else f"{_per_run(n):.2f}"
        lines.append(f"| {sa[0]} | {sa[1]} | {bc} | {nc} | {b['runs']} / {n['runs']} | {b['distinct_real']} / {n['distinct_real']} | "
                     f"{b['distinct_minor']} / {n['distinct_minor']} | {b['false']} / {n['false']} | {b['key_hits']} / {n['key_hits']} | "
                     f"{rc(br, 'one_pass')} / {rc(nr, 'one_pass')} | {rc(br, 'all_passes')} / {rc(nr, 'all_passes')} |")
    return "\n".join(lines) + "\n"
