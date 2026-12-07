"""Unit tests for the pure parts of the one-command rerun. They spend nothing and need no network.
run: python3 -m unittest discover -s scripts -p 'test_*.py'   (this file and test_run_arm.py)
"""
import argparse, os, sys, tempfile, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import balance
import bench_lib as L
import pool
import rerun


class Args(unittest.TestCase):
    def test_defaults(self):
        a = L.parse_args(["--label", "v1.25.0"], env={"HOME": "/h"})
        self.assertEqual(a.label, "v1.25.0")
        self.assertEqual(a.arms, ["A"])
        self.assertEqual(a.repeats, 3)
        self.assertEqual(a.cases, L.ALL_CASES)
        self.assertEqual(len(a.cases), 8)
        self.assertEqual(a.budget, 15.0)
        self.assertEqual(a.wachiman, "wachiman")
        self.assertEqual(a.work_dir, "/h/.cache/wachiman-bench-tmp/work")
        self.assertFalse(a.dry_run)

    def test_label_required_and_safe(self):
        with self.assertRaises(SystemExit):
            L.parse_args([])
        with self.assertRaises(SystemExit):
            L.parse_args(["--label", "../escape"])

    def test_lists_and_validation(self):
        a = L.parse_args(["--label", "x", "--arms", "A,C-dev-isolated", "--cases", "s-001,t3-git-timeout",
                          "--repeats", "1", "--budget", "2.5", "--dry-run", "--wachiman", "bun /e/bin/wachiman"])
        self.assertEqual(a.arms, ["A", "C-dev-isolated"])
        self.assertEqual(a.cases, ["s-001", "t3-git-timeout"])
        self.assertEqual((a.repeats, a.budget, a.dry_run, a.wachiman), (1, 2.5, True, "bun /e/bin/wachiman"))
        for bad in (["--arms", "Z"], ["--arms", "C-dev"], ["--cases", "nope"], ["--repeats", "0"], ["--budget", "0"]):
            with self.assertRaises(SystemExit):
                L.parse_args(["--label", "x"] + bad)


class Plan(unittest.TestCase):
    def test_plan_order_and_tags(self):
        p = L.plan_runs(["s-001", "t3-git-timeout"], ["A", "C-dev-isolated"], 2)
        self.assertEqual(len(p), 8)
        self.assertEqual(p[0], ("s-001", "A", ""))      # first repeat has no tag, like the baseline files
        self.assertEqual(p[1], ("s-001", "C-dev-isolated", ""))
        self.assertEqual(p[2], ("t3-git-timeout", "A", ""))   # repeat-major: a budget stop leaves whole passes
        self.assertEqual(p[4], ("s-001", "A", "r2"))

    def test_budget_gate(self):
        self.assertTrue(L.budget_allows(0.0, 15))
        self.assertTrue(L.budget_allows(14.99, 15))
        self.assertFalse(L.budget_allows(15.0, 15))
        self.assertFalse(L.budget_allows(20, 15))

    def test_estimate_from_baseline(self):
        rows = [["s-001", "A", "0.04"], ["s-008", "A", "0.06"], ["s-001", "C-dev", "0.19"],  # contaminated: ignored
                ["t3-git-timeout", "A", "0.30"], ["t3-git-timeout", "A.r2", "0.50"],
                ["t3-git-timeout", "C-dev-isolated", "0.20"], ["s-001", "A.r2", "CAPTURE_FAILED"]]
        runs = L.plan_runs(["s-001", "t3-git-timeout"], ["A", "C-dev-isolated"], 2)
        total, per, missing = L.estimate_cost(runs, rows)
        self.assertAlmostEqual(per[("demo", "A")], 0.05)      # mean of the two valid demo A rows
        self.assertAlmostEqual(per[("hard", "A")], 0.40)
        self.assertIn(("demo", "C-dev-isolated"), missing)    # only the contaminated C-dev exists
        # 2 demo A runs x 0.05 + 2 hard A runs x 0.40 + 2 hard C runs x 0.20
        self.assertAlmostEqual(total, 0.10 + 0.80 + 0.40)


class JudgeEstimate(unittest.TestCase):
    def test_items_per_run_from_baseline(self):
        key = {"1": {"set": "hard", "arm": "A", "case": "h", "repeat": "r1"}, "2": {"set": "hard", "arm": "A", "case": "h", "repeat": "r1"},
               "3": {"set": "hard", "arm": "A", "case": "h", "repeat": "r2"}, "4": {"set": "demo-shop", "arm": "A", "case": "s-001", "repeat": "r1"}}
        items, usd = L.estimate_judge(L.plan_runs(["h", "s-001"], ["A"], 1), key, per_item=0.1)
        self.assertAlmostEqual(items, 1.5 + 1.0)
        self.assertAlmostEqual(usd, 0.25)


class Judge(unittest.TestCase):
    def test_parse_fenced_json(self):
        text = 'Here you go\n```json\n[{"item_id":"n-0001","verdict":"real","severity_judged":"low","cluster":"a-b","matches_known":"-","reason":"x"}]\n```'
        rows, missing = L.parse_judge_json(text, ["n-0001", "n-0002"])
        self.assertEqual(rows[0]["verdict"], "real")
        self.assertEqual(missing, ["n-0002"])

    def test_rejects_bad_verdict_and_unknown_ids(self):
        text = '[{"item_id":"n-0001","verdict":"maybe","cluster":"a"},{"item_id":"zzz","verdict":"real","cluster":"a"}]'
        rows, missing = L.parse_judge_json(text, ["n-0001"])
        self.assertEqual(rows, [])
        self.assertEqual(missing, ["n-0001"])

    def test_defaults_for_blank_fields(self):
        rows, _ = L.parse_judge_json('[{"item_id":"n-1","verdict":"style","cluster":"c"}]', ["n-1"])
        self.assertEqual((rows[0]["severity_judged"], rows[0]["matches_known"]), ("-", "-"))

    def test_tab_and_newline_cleaned_in_reason(self):
        rows, _ = L.parse_judge_json('[{"item_id":"n-1","verdict":"false","cluster":"c","reason":"a\\tb\\nc"}]', ["n-1"])
        self.assertEqual(rows[0]["reason"], "a b c")

    def test_matches_known_is_forced_to_a_key_id(self):
        rows = [{"matches_known": "key"}, {"matches_known": "a subtotal of exactly 10000 (file x)"}, {"matches_known": "-"},
                {"matches_known": "something else"}]
        L.normalize_matches(rows, ["key"])
        self.assertEqual([r["matches_known"] for r in rows], ["key", "key", "-", "key"])
        rows = [{"matches_known": "9055-r5-i06 (in passing)"}, {"matches_known": "something else"}, {"matches_known": "key"}]
        L.normalize_matches(rows, ["9055-r5-i01", "9055-r5-i06"])
        self.assertEqual([r["matches_known"] for r in rows], ["9055-r5-i06", "-", "-"])
        rows = [{"matches_known": "key"}]
        L.normalize_matches(rows, [])
        self.assertEqual(rows[0]["matches_known"], "-")

    def test_cluster_listing(self):
        ver = {"f-1": {"verdict": "real", "cluster": "c1", "reason": "r1"}, "f-2": {"verdict": "false", "cluster": "c2", "reason": "r2"},
               "f-3": {"verdict": "real-minor", "cluster": "c1", "reason": "r3"}}
        key = {"f-1": {"case": "x"}, "f-2": {"case": "x"}, "f-3": {"case": "x"}}
        got = L.baseline_clusters(key, ver, "x")
        self.assertEqual([c for c, _ in got], ["c1"])


class Scoring(unittest.TestCase):
    SPEC = [{"file": "a/b.ts", "lines": (52, 57)}]

    def test_caught_needs_key_file_lines_and_match(self):
        it = [{"file": "a/b.ts", "line": "60", "matches_known": "key", "verdict": "real"}]
        self.assertTrue(L.demo_caught(self.SPEC, it))
        self.assertFalse(L.demo_caught(self.SPEC, [dict(it[0], line="68")]))       # outside +-10
        self.assertFalse(L.demo_caught(self.SPEC, [dict(it[0], file="a/c.ts")]))    # right cause, wrong file
        self.assertFalse(L.demo_caught(self.SPEC, [dict(it[0], matches_known="-")]))
        self.assertTrue(L.demo_caught(self.SPEC, [dict(it[0], line="")]))           # no line: file match only

    def test_false_positives_are_medium_or_higher(self):
        it = [{"severity": "low"}, {"severity": "medium"}, {"severity": "high"}]
        self.assertEqual(L.demo_false_positives(it), 2)

    def test_key_yml_parse(self):
        yml = "kind: defect\nbaseline: baseline-v2\nexpected:\n  - file: x/y.ts\n    lines: [52, 57]\n    must_mention: boom: bang\n"
        spec = L.parse_key_yml(yml)
        self.assertEqual(spec["kind"], "defect")
        self.assertEqual(spec["expected"], [{"file": "x/y.ts", "lines": (52, 57), "must_mention": "boom: bang"}])
        self.assertEqual(L.parse_key_yml("kind: clean\nexpected: none\n")["expected"], [])


class Calibration(unittest.TestCase):
    def test_sample_is_seeded_and_stratified(self):
        ver = {f"f-{i}": {"verdict": v} for i, v in enumerate(["real"] * 20 + ["false"] * 20 + ["style"] * 20 + ["real-minor"] * 20)}
        key = {k: {"case": "c%d" % (int(k[2:]) % 3)} for k in ver}
        a = L.sample_items(key, ver, 12, seed=7, cases=None)
        b = L.sample_items(key, ver, 12, seed=7, cases=None)
        self.assertEqual(a, b)
        self.assertEqual(len(a), 12)
        self.assertEqual({ver[i]["verdict"] for i in a}, {"real", "false", "style", "real-minor"})
        self.assertNotEqual(a, L.sample_items(key, ver, 12, seed=8, cases=None))
        only = L.sample_items(key, ver, 12, seed=7, cases=["c0"])
        self.assertTrue(all(key[i]["case"] == "c0" for i in only))

    def test_agreement(self):
        base = {"1": {"verdict": "real", "cluster": "a"}, "2": {"verdict": "real-minor", "cluster": "b"},
                "3": {"verdict": "false", "cluster": "c"}, "4": {"verdict": "style", "cluster": "d"}}
        new = {"1": {"verdict": "real", "cluster": "a"}, "2": {"verdict": "real", "cluster": "other"},
               "3": {"verdict": "style", "cluster": "c"}, "4": {"verdict": "real", "cluster": "d"}}
        m = L.calibration_metrics(base, new)
        self.assertEqual(m["n"], 4)
        self.assertEqual(m["exact"], 1)            # only item 1
        self.assertEqual(m["real_or_minor"], 3)    # 1, 2, 3 agree on real-or-minor vs not; 4 does not
        self.assertEqual(m["cluster_pairs"], 2)    # base real/minor and judge real/minor: items 1, 2
        self.assertEqual(m["cluster_same"], 1)


class Report(unittest.TestCase):
    def test_balance_rows_and_recall_join(self):
        key = {"f-1": {"item_id": "f-1", "set": "hard", "case": "h", "arm": "A", "repeat": "r1"},
               "f-2": {"item_id": "f-2", "set": "hard", "case": "h", "arm": "A", "repeat": "r2"},
               "f-3": {"item_id": "f-3", "set": "hard", "case": "h", "arm": "A", "repeat": "r2"}}
        ver = {"f-1": {"verdict": "real", "cluster": "x", "matches_known": "key"},
               "f-2": {"verdict": "real-minor", "cluster": "y", "matches_known": "-"},
               "f-3": {"verdict": "false", "cluster": "z", "matches_known": "-"}}
        costs = [["h", "A", "0.30"], ["h", "A.r2", "0.50"]]
        rows = balance.balance_rows(key, ver, costs)
        r = rows[("hard", "A")]
        self.assertEqual((r["runs"], round(r["cost"], 2), r["false"], r["distinct_real"], r["distinct_minor"], r["key_hits"]),
                         (2, 0.8, 1, 1, 1, 1))
        rec = balance.recall(key, ver)
        self.assertEqual(rec[("hard", "A")], {"one_pass": 1.0, "all_passes": 2, "passes": 2})

    def test_comparison_markdown_has_both_columns(self):
        base = {("hard", "A"): dict(runs=9, cost=3.6, items=23, real=4, minor=11, style=8, false=0, unver=0,
                                    distinct_real=2, distinct_minor=9, key_hits=1)}
        new = {("hard", "A"): dict(runs=3, cost=1.2, items=7, real=2, minor=3, style=2, false=1, unver=0,
                                   distinct_real=2, distinct_minor=2, key_hits=1)}
        md = L.comparison_markdown(base, new, {("hard", "A"): {"one_pass": 4.0, "all_passes": 8, "passes": 3}},
                                   {("hard", "A"): {"one_pass": 4.5, "all_passes": 11, "passes": 3}}, "v9")
        self.assertIn("| hard | A | 0.40 | 0.40 |", md)   # cost per run: 3.6/9 and 1.2/3
        self.assertIn("v9", md)


class PitchArms(unittest.TestCase):
    """The five Wachiman pitch arms and their result parsing. run-arm.sh builds their command: test_run_arm.py."""

    def test_w_arms_are_allowed_and_the_pitch_matrix_parses(self):
        for arm in L.W_ARMS:
            self.assertEqual(L.parse_args(["--label", "x", "--arms", arm]).arms, [arm])
        matrix = ",".join(L.PITCH_ARMS)
        self.assertEqual(L.PITCH_ARMS, ["C-dev-isolated", "W-own-instead", "W-own-instead-vsonnet",
                                        "W-own-beside", "W-default-graph", "W-default-v2"])
        self.assertEqual(L.parse_args(["--label", "x", "--arms", matrix]).arms, L.PITCH_ARMS)

    def test_unknown_w_arm_is_refused(self):
        for bad in ("W-own", "W-own-instead-vsonnet2", "W-default-v3"):
            with self.assertRaises(SystemExit):
                L.parse_args(["--label", "x", "--arms", bad])

    def test_plan_tags_w_arm_repeats(self):
        p = L.plan_runs(["s-001"], ["W-own-instead-vsonnet"], 2)
        self.assertEqual(p, [("s-001", "W-own-instead-vsonnet", ""), ("s-001", "W-own-instead-vsonnet", "r2")])

    def test_w_arm_cost_estimate_has_no_baseline_and_is_reported_missing(self):
        rows = [["s-001", "A", "0.04"]]
        runs = L.plan_runs(["s-001"], ["W-own-instead"], 1)
        total, per, missing = L.estimate_cost(runs, rows)
        self.assertEqual(total, 0.0)
        self.assertEqual(missing, [("demo", "W-own-instead")])

    def test_w_arm_costs_and_findings_join_by_arm_name(self):
        key = {"f-1": {"item_id": "f-1", "set": "hard", "case": "h", "arm": "W-own-instead-vsonnet", "repeat": "r1"},
               "f-2": {"item_id": "f-2", "set": "hard", "case": "h", "arm": "W-own-instead-vsonnet", "repeat": "r2"}}
        ver = {"f-1": {"verdict": "real", "cluster": "x", "matches_known": "-"},
               "f-2": {"verdict": "false", "cluster": "y", "matches_known": "-"}}
        costs = [["h", "W-own-instead-vsonnet", "0.30"], ["h", "W-own-instead-vsonnet.r2", "0.50"]]
        r = balance.balance_rows(key, ver, costs)[("hard", "W-own-instead-vsonnet")]
        self.assertEqual((r["runs"], round(r["cost"], 2), r["false"], r["distinct_real"]), (2, 0.8, 1, 1))

    def test_comparison_row_without_baseline(self):
        new = {("hard", "W-default-v2"): dict(runs=3, cost=1.2, items=5, real=2, minor=1, style=1, false=0, unver=0,
                                              distinct_real=2, distinct_minor=1, key_hits=1)}
        md = L.comparison_markdown({}, new, {}, {("hard", "W-default-v2"): {"one_pass": 2.0, "all_passes": 2, "passes": 3}}, "v9")
        self.assertIn("| hard | W-default-v2 | - | 0.40 | 0 / 3 | 0 / 2 | 0 / 1 | 0 / 0 | 0 / 1 | - / 2.0 | - / 2 |", md)

    def test_parse_name_of_w_arm_file(self):
        self.assertEqual(pool.parse_name("/x/s-001/W-own-instead-vsonnet.r2.json"), ("s-001", "W-own-instead-vsonnet", "r2"))
        self.assertEqual(pool.parse_name("/x/ao-9055/W-default-v2.json"), ("ao-9055", "W-default-v2", "r1"))

    def test_v2_result_findings_parse_with_extra_fields(self):
        doc = {"format": "wachiman.review-result/2", "execution": {"costUsdEstimate": 0.31},
               "hunkLedger": {"covered": 3, "total": 3},
               "findings": [{"path": "src/a.ts", "line": 12, "severity": "blocker", "title": "Race", "body": "Lock is released early.",
                             "sources": ["own-prompt"], "origin": "introduced", "verification": {"verdict": "inconclusive"},
                             "tier": "high"}]}
        self.assertEqual(list(pool.wachiman_findings(doc)), [("src/a.ts", 12, "high", "Race. Lock is released early.")])
        self.assertEqual(list(pool.wachiman_findings({"findings": []})), [])


class PitchReport(unittest.TestCase):
    """rerun.make_report on a run that has only W arms: no baseline rows, the report still builds."""

    def test_report_lists_w_arms_against_an_empty_baseline_side(self):
        with tempfile.TemporaryDirectory() as d:
            os.makedirs(os.path.join(d, "judging"))
            with open(os.path.join(d, "costs.tsv"), "w") as f:
                f.write("ao-9055\tW-own-instead\t0.40\t100\tclaude-sonnet-5-5\trc=0\n")
            with open(os.path.join(d, "judging", "pool-key.tsv"), "w") as f:
                f.write("item_id\tset\tcase\tarm\trepeat\nn-0001\thard\tao-9055\tW-own-instead\tr1\n")
            with open(os.path.join(d, "judging", "verdicts.tsv"), "w") as f:
                f.write("\t".join(L.COLUMNS) + "\n")
                f.write("n-0001\treal\tmedium\tpitch-cluster\t-\tfound\n")
            args = argparse.Namespace(label="pitch", arms=["W-own-instead"], cases=["ao-9055"], repeats=1, budget=15.0)
            meta = {"wachiman": {"command": "wachiman", "version": "1.27.0", "commit": None, "dirty": False},
                    "model": "claude-sonnet-5-5", "effort": "high", "spend_usd": 0.4}
            text = rerun.make_report(args, d, meta, [])
            self.assertIn("| hard | W-own-instead | - | 0.40 | 0 / 1 | 0 / 1 |", text)
            self.assertTrue(os.path.exists(os.path.join(d, "report.md")))


if __name__ == "__main__":
    unittest.main()
