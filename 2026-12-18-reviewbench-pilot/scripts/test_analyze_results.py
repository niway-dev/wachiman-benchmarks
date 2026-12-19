"""Tests for analyze_results.py. They spend nothing and need no network.
run: python3 -I -m unittest discover -s 2026-12-18-reviewbench-pilot/scripts -p 'test_*.py'

Synthetic case. The scored golden list G has four records; the corpus findings list T omits G1, so every
index after it is shifted by one in T. The details use G indices, as the judge writes them.
"""
import contextlib
import copy
import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import analyze_results as A

PR_KEY = "owner_repo_7-abcdef12"
HERE = Path(__file__).resolve().parent
PILOT = HERE.parent / "data"
REVIEWBENCH = Path(os.environ.get("REVIEWBENCH_DIR", Path.home() / ".cache/wachiman-reviewbench/ReviewBench"))


def rec(file, sev, cat, tp="tp"):
    return {"file": file, "start_line": 1, "end_line": 2, "message": f"golden {file}", "tp_fp": tp, "severity": sev,
            "category": cat, "context_required": "diff-only", "scope": "introduced-by-pr", "difficulty": "easy"}


G = [rec("a.py", "high", "correctness"), rec("b.py", "high", "security"), rec("c.py", "medium", "correctness"),
     rec("d.py", "low", "testing", tp="fp")]
T = [G[0], G[2], G[3]]  # the corpus findings file: G1 is missing


def golden_doc(findings):
    return {"pr_key": PR_KEY, "pr": {"repo": "https://github.com/owner/repo", "pr_number": 7,
                                     "base": "b" * 40, "head": "abcdef12" + "0" * 32}, "findings": findings}


def cand(i, status, **kw):
    base = {"file": f"f{i}.py", "start_line": 1, "end_line": 1, "message": f"candidate {i}", "status": status,
            "covered_golden_indices": []}
    base.update(kw)
    return base


def matched(i, gi, covered):
    g = G[gi]
    return cand(i, "matched_tp" if g["tp_fp"] == "tp" else "matched_fp", matched_golden_index=gi,
                covered_golden_indices=covered, golden_tp_fp=g["tp_fp"], golden_severity=g["severity"],
                golden_category=g["category"])


DETAILS = [{"pr_key": PR_KEY, "candidate_findings": [
    matched(0, 0, [0]), matched(1, 2, [2]),
    cand(2, "novel_tp", classifier_tp_fp="tp", classifier_severity="high", classifier_category="security")]}]


def counts(**kw):
    base = dict.fromkeys(A.INT_FIELDS, 0)
    base.update(kw)
    return base


METRICS = {
    "overall": counts(candidate_count=3, golden_tp_count=3, matched_count=2, matched_tp_count=2, unmatched_count=1,
                      unmatched_tp_count=1, novel_tp_count=1, golden_covered_count=2),
    "by_severity": {
        "high": counts(candidate_count=2, golden_tp_count=2, matched_count=1, matched_tp_count=1, unmatched_count=1,
                       unmatched_tp_count=1, novel_tp_count=1, golden_covered_count=1),
        "medium": counts(candidate_count=1, golden_tp_count=1, matched_count=1, matched_tp_count=1,
                         golden_covered_count=1),
        "low": counts()},
    "by_category": {
        "correctness": counts(candidate_count=2, golden_tp_count=2, matched_count=2, matched_tp_count=2,
                              golden_covered_count=2),
        "security": counts(candidate_count=1, golden_tp_count=1, unmatched_count=1, unmatched_tp_count=1,
                           novel_tp_count=1),
        "testing": counts()}}


def write(path, doc):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(doc))


class Case(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.dir = Path(self._tmp.name)
        self.golden = self.dir / "golden"
        write(self.golden / f"{PR_KEY}.json", golden_doc(G))
        raw = (self.golden / f"{PR_KEY}.json").read_text()
        self.results = {
            "pr_count": 1, "macro": copy.deepcopy({"overall": METRICS["overall"]}),
            "micro": copy.deepcopy(METRICS), "per_pr": [{"pr_key": PR_KEY, "metrics": copy.deepcopy(METRICS)}],
            "eval_config": {"golden_hash": A.expected_golden_hash({PR_KEY: raw})}}
        self.details = copy.deepcopy(DETAILS)
        self.paths = {"results": self.dir / "results.json", "details": self.dir / "results.details.json"}

    def analyze(self, **kw):
        return A.analyze(self.results, self.details, self.golden, **kw)

    def cli(self, *extra, golden=None):
        write(self.paths["results"], self.results)
        write(self.paths["details"], self.details)
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = A.main(["--results", str(self.paths["results"]), "--golden", str(golden or self.golden), *extra])
        return code, out.getvalue(), err.getvalue()


class Reconciliation(Case):
    def test_scored_golden_list_reconciles(self):
        run = self.analyze()
        self.assertEqual(run.errors, [])
        self.assertEqual(run.prs[PR_KEY]["covered"], {0, 2})

    def test_the_corpus_findings_list_fails_fast(self):
        """The pilot's mistake: resolving G indices against T. The judge scored G, so T must not reconcile."""
        wrong = self.dir / "wrong-golden"
        write(wrong / f"{PR_KEY}.json", golden_doc(T))
        run = A.analyze(self.results, self.details, wrong)
        text = "\n".join(run.errors)
        self.assertIn("eval_config.golden_hash", text)  # the set is not the one that was scored
        self.assertIn("not the list the judge scored", text)  # C1 matched G2, which T shifts to a low false positive
        self.assertNotIn(PR_KEY, run.prs)

    def test_wrong_list_fails_even_when_the_hash_is_forged(self):
        wrong = self.dir / "wrong-golden"
        write(wrong / f"{PR_KEY}.json", golden_doc(T))
        self.results["eval_config"]["golden_hash"] = A.expected_golden_hash(
            {PR_KEY: (wrong / f"{PR_KEY}.json").read_text()})
        run = A.analyze(self.results, self.details, wrong)
        self.assertTrue(any("not the list the judge scored" in e for e in run.errors))

    def test_shifted_index_out_of_range(self):
        short = self.dir / "short-golden"
        write(short / f"{PR_KEY}.json", golden_doc(G[:2]))
        run = A.analyze(self.results, self.details, short)
        self.assertTrue(any("outside the 2 records" in e for e in run.errors))

    def test_cli_exit_codes_and_no_table_on_failure(self):
        code, out, err = self.cli()
        self.assertEqual((code, err), (0, ""))
        self.assertIn("| high | 1 / 2 | 50.0% |", out)
        wrong = self.dir / "wrong-golden"
        write(wrong / f"{PR_KEY}.json", golden_doc(T))
        code, out, err = self.cli(golden=wrong)
        self.assertEqual(code, 1)
        self.assertEqual(out, "")
        self.assertIn("RECONCILIATION FAILED", err)

    def test_missing_golden_file(self):
        (self.golden / f"{PR_KEY}.json").unlink()
        run = self.analyze()
        self.assertTrue(any("no golden file" in e for e in run.errors))

    def test_pr_missing_from_details_or_results(self):
        self.details = []
        self.assertTrue(any("results.json only" in e for e in self.analyze().errors))
        self.details = copy.deepcopy(DETAILS)
        self.results["per_pr"] = []
        self.results["pr_count"] = 0
        self.assertTrue(any("results.details.json only" in e for e in self.analyze().errors))

    def test_pr_missing_from_results_against_the_corpus(self):
        corpus = [{"repo": "https://github.com/owner/repo", "pr_number": 7, "head": "abcdef12" + "0" * 32},
                  {"repo": "https://github.com/owner/other", "pr_number": 9, "head": "1234567890" + "0" * 30}]
        run = self.analyze(corpus=corpus)
        self.assertTrue(any("owner_other_9-12345678: in the corpus file, missing from results.json" in e
                            for e in run.errors))

    def test_per_pr_total_disagrees(self):
        self.results["per_pr"][0]["metrics"]["by_severity"]["high"]["golden_covered_count"] = 2
        run = self.analyze()
        self.assertEqual([e for e in run.errors if "by_severity.high.golden_covered_count" in e][0][:len(PR_KEY)],
                         PR_KEY)

    def test_micro_total_disagrees(self):
        self.results["micro"]["by_category"]["security"]["golden_tp_count"] = 2
        run = self.analyze()
        self.assertTrue(any(e.startswith("micro: by_category.security.golden_tp_count") for e in run.errors))

    def test_candidate_count_disagrees(self):
        self.results["per_pr"][0]["metrics"]["overall"]["candidate_count"] = 4
        errors = self.analyze().errors
        self.assertTrue(any("candidate_count is 4" in e for e in errors))
        self.assertTrue(any("4 in results.json, 3 candidates in details" in e or
                            "candidate_count 4 in results.json" in e for e in errors))

    def test_stratum_missing_from_results(self):
        del self.results["per_pr"][0]["metrics"]["by_severity"]["low"]
        self.assertTrue(any("by_severity.low is missing from results.json" in e for e in self.analyze().errors))

    def test_matched_status_must_agree_with_the_golden_record(self):
        self.details[0]["candidate_findings"][1]["status"] = "matched_fp"
        self.assertTrue(any("status matched_fp but G2 is tp" in e for e in self.analyze().errors))

    def test_novel_candidate_cannot_carry_a_match(self):
        self.details[0]["candidate_findings"][2]["matched_golden_index"] = 0
        self.assertTrue(any("carries matched_golden_index" in e for e in self.analyze().errors))

    def test_bool_is_not_an_index(self):
        self.details[0]["candidate_findings"][0]["covered_golden_indices"] = [True]
        self.assertTrue(any("covered_golden_indices has True" in e for e in self.analyze().errors))

    def test_missing_golden_hash_is_a_mismatch(self):
        self.results["eval_config"] = {}
        self.assertTrue(any("golden_hash" in e for e in self.analyze().errors))

    def test_unfiltered_golden_only(self):
        self.results["eval_config"]["excluded_producers"] = ["x"]
        with self.assertRaises(A.InputError):
            self.analyze()
        self.assertEqual(self.cli()[0], 2)

    def test_unsafe_pr_key_is_refused_before_any_path_is_built(self):
        self.results["per_pr"][0]["pr_key"] = "../../etc/passwd"
        with self.assertRaises(A.InputError):
            self.analyze()
        self.assertEqual(self.cli()[0], 2)

    def test_unreadable_input_is_exit_2(self):
        out, err = io.StringIO(), io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
            code = A.main(["--results", str(self.dir / "nope.json"), "--golden", str(self.golden)])
        self.assertEqual(code, 2)


class FindingsFile(Case):
    def candidates(self, n=3):
        return {"findings": [{"file": f"f{i}.py", "start_line": 1, "end_line": 1, "message": f"candidate {i}"}
                             for i in range(n)]}

    def test_matching_findings_file(self):
        findings = self.dir / "findings"
        write(findings / "owner_repo_7.json", self.candidates())
        self.assertEqual(self.analyze(findings_dir=findings).errors, [])

    def test_findings_count_differs(self):
        findings = self.dir / "findings"
        write(findings / "owner_repo_7.json", self.candidates(2))
        self.assertTrue(any("has 2 findings, details have 3 candidates" in e
                            for e in self.analyze(findings_dir=findings).errors))

    def test_findings_text_differs(self):
        findings = self.dir / "findings"
        doc = self.candidates()
        doc["findings"][1]["message"] = "edited"
        write(findings / "owner_repo_7.json", doc)
        self.assertTrue(any("C1: message differs" in e for e in self.analyze(findings_dir=findings).errors))

    def test_findings_file_missing(self):
        findings = self.dir / "findings"
        findings.mkdir()
        self.assertTrue(any("cannot read" in e for e in self.analyze(findings_dir=findings).errors))


class Report(Case):
    def test_official_numbers_come_from_results_and_annotations_stay_separate(self):
        ann = self.dir / "ann.json"
        write(ann, [{"pr_key": PR_KEY, "golden_index": 1, "label": "alternate-anchor", "note": "reported elsewhere"}])
        code, out, err = self.cli("--annotations", str(ann), "--json", str(self.dir / "bd.json"))
        self.assertEqual((code, err), (0, ""))
        report = json.loads((self.dir / "bd.json").read_text())
        self.assertEqual(report["official"]["high"], {"covered": 1, "tp": 2})
        self.assertEqual([h["covered"] for h in report["reconstructed"]["highs"]], [True, False])
        self.assertEqual(report["diagnostic"]["by_label"]["alternate-anchor"][0]["official_credit"], False)
        self.assertIn("not part of any official count", out)
        self.assertEqual(report["reconstructed"]["by"]["severity"]["high"], [1, 2])

    def test_no_annotations_no_diagnostic_section(self):
        code, out, _ = self.cli()
        self.assertEqual(code, 0)
        self.assertNotIn("Diagnostic annotations", out)

    def test_annotation_naming_no_golden_record_is_a_mismatch(self):
        ann = self.dir / "ann.json"
        write(ann, [{"pr_key": PR_KEY, "golden_index": 9, "label": "alternate-anchor"}])
        code, out, err = self.cli("--annotations", str(ann))
        self.assertEqual((code, out), (1, ""))
        self.assertIn("does not name a golden record", err)

    def test_annotation_with_unknown_label_is_a_mismatch(self):
        ann = self.dir / "ann.json"
        write(ann, [{"pr_key": PR_KEY, "golden_index": 1, "label": "looks-fine"}])
        self.assertEqual(self.cli("--annotations", str(ann))[0], 1)


@unittest.skipUnless((REVIEWBENCH / "golden").is_dir(),
                     "the ReviewBench checkout at 5aab619 is not here; set REVIEWBENCH_DIR to run this")
class FrozenPilot(unittest.TestCase):
    """The pilot's frozen outputs against the golden set it was scored on."""

    @classmethod
    def setUpClass(cls):
        cls.results = json.loads((PILOT / "scoring/results.json").read_text())
        cls.details = json.loads((PILOT / "scoring/results.details.json").read_text())
        cls.scored = A.analyze(cls.results, cls.details, REVIEWBENCH / "golden", PILOT / "findings",
                            json.loads((REVIEWBENCH / "corpus/test/test.json").read_text()))

    def test_reconciles_with_no_mismatch(self):
        self.assertEqual(self.scored.errors, [])
        self.assertEqual(len(self.scored.prs), 25)

    def test_overall_and_high_recall(self):
        report = A.build_report(self.scored, self.results, None)
        self.assertEqual((report["official"]["golden_covered"], report["official"]["golden_tp"]), (126, 342))
        self.assertEqual(report["official"]["high"], {"covered": 18, "tp": 35})

    def test_apilix_credits_g1_g2_g6_g19(self):
        key = next(k for k in self.scored.prs if k.startswith("cmik_apilix_12-"))
        highs = [h for h in A.high_records(self.scored) if h["pr_key"] == key]
        self.assertEqual(len(highs), 10)
        self.assertEqual([h["golden_index"] for h in highs if h["covered"]], [1, 2, 6, 19])

    def test_the_corpus_findings_list_is_not_the_scored_list(self):
        """The pilot's mistake, on the real data: G indices read as positions in corpus/test/findings.json."""
        corpus_findings = json.loads((REVIEWBENCH / "corpus/test/findings.json").read_text())
        key = next(k for k in self.scored.prs if k.startswith("cmik_apilix_12-"))
        self.assertNotEqual(len(corpus_findings[key]), len(self.scored.prs[key]["golden"]))
        with tempfile.TemporaryDirectory() as tmp:
            for k, built in self.scored.prs.items():
                doc = {"pr_key": k, "findings": corpus_findings[k]}
                (Path(tmp) / f"{k}.json").write_text(json.dumps(doc))
            wrong = A.analyze(self.results, self.details, tmp)
        self.assertTrue(wrong.errors)
        self.assertTrue(any("not the set the judge scored" in e for e in wrong.errors))
        self.assertTrue(any(e.startswith(key) and "golden/" in e or e.startswith(key) for e in wrong.errors))

if __name__ == "__main__":
    unittest.main()


class BoundedReads(Case):
    def test_a_crlf_golden_file_still_reconciles(self):
        path = self.golden / f"{PR_KEY}.json"
        crlf = json.dumps(golden_doc(G), indent=1).replace("\n", "\r\n").encode()
        path.write_bytes(crlf)
        self.results["eval_config"]["golden_hash"] = A.expected_golden_hash({PR_KEY: crlf.decode()})
        self.assertEqual(self.analyze().errors, [])

    def test_a_golden_file_over_the_cap_is_refused_before_it_is_parsed(self):
        orig = A.MAX_GOLDEN_BYTES
        A.MAX_GOLDEN_BYTES = 10
        self.addCleanup(setattr, A, "MAX_GOLDEN_BYTES", orig)
        with self.assertRaises(A.InputError) as cm:
            self.analyze()
        self.assertIn("larger than 10 bytes", str(cm.exception))

    def test_a_golden_file_that_is_not_utf8_is_refused(self):
        (self.golden / f"{PR_KEY}.json").write_bytes(b"\xff\xfe{}")
        with self.assertRaises(A.InputError):
            self.analyze()

    def test_read_json_over_the_cap_is_refused(self):
        p = self.dir / "big.json"
        p.write_text("[" + "1," * 50 + "1]")
        with self.assertRaises(A.InputError):
            A.read_json(p, "results", limit=20)


class Linear(unittest.TestCase):
    def test_thousands_of_distinct_categories_rebuild_quickly(self):
        import time
        n = 5000
        golden = [rec(f"f{i}.py", "high", f"cat{i}") for i in range(n)]
        t0 = time.monotonic()
        out = A.rebuild_all(golden, set(range(0, n, 2)), {i: i for i in range(0, n, 2)}, {})
        self.assertLess(time.monotonic() - t0, 2.0)
        self.assertEqual(out["overall"]["golden_covered_count"], n // 2)
        self.assertEqual(len(out["by_category"]), n)
