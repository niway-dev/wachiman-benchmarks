"""Tests for run_meta.py. They spend nothing and need no network; they build tiny git repositories.
run: python3 -I -m unittest discover -s 2026-12-18-reviewbench-pilot/scripts -p 'test_*.py'
"""
import contextlib
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run_meta as M

GIT = ["git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false"]


def make_repo(path, files, executable=()):
    path.mkdir(parents=True, exist_ok=True)
    subprocess.run(["git", "init", "-q", str(path)], check=True)
    for name, text in files.items():
        (path / name).parent.mkdir(parents=True, exist_ok=True)
        (path / name).write_text(text)
        if name in executable:
            os.chmod(path / name, 0o755)
    subprocess.run([*GIT, "-C", str(path), "add", "-A"], check=True)
    subprocess.run([*GIT, "-C", str(path), "commit", "-q", "-m", "init"], check=True)
    return subprocess.run(["git", "-C", str(path), "rev-parse", "HEAD"], capture_output=True, text=True,
                          check=True).stdout.strip()


class Case(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        self.dir = Path(self._tmp.name)
        self.wach_sha = make_repo(self.dir / "wachiman", {"bin/wachiman": "#!/bin/sh\necho 2.0.0-beta.9\n"},
                                  executable=("bin/wachiman",))
        self.rb_sha = make_repo(self.dir / "ReviewBench", {"corpus/test/test.json": "[]", "corpus/manifest.json": "{}"})
        self.golden, self.findings = self.dir / "golden", self.dir / "findings"
        for d, names in ((self.golden, ("b-1.json", "a-2.json")), (self.findings, ("x.json",))):
            d.mkdir()
            for n in names:
                (d / n).write_text(json.dumps({"n": n}))
        (self.dir / "models.json").write_text("{}")
        self.env = {"WACHIMAN_BIN": str(self.dir / "wachiman/bin/wachiman"), "PATH": os.environ["PATH"]}
        self.out = self.dir / "run" / "run-meta.json"

    def review_args(self):
        return ["review", str(self.out), "--rb", str(self.dir / "ReviewBench"), "--label", "L", "--model",
                "claude-sonnet-5-5", "--effort", "high", "--budget", "10", "--queues", "2", "--profile", "personal"]

    def judge_args(self):
        return ["judge", str(self.out), "--rb", str(self.dir / "ReviewBench"), "--golden", str(self.golden),
                "--manifest", str(self.dir / "ReviewBench/corpus/manifest.json"), "--findings", str(self.findings),
                "--judge-models", str(self.dir / "models.json"), "--provider", "anthropic", "--model",
                "claude-sonnet-5", "--concurrency", "4"]

    def run_main(self, args, env=None):
        err = io.StringIO()
        with contextlib.redirect_stderr(err):
            code = M.main(args, self.env if env is None else env)
        return code, err.getvalue()

    def doc(self):
        return json.loads(self.out.read_text())


class WachimanCommit(Case):
    def test_records_commit_and_version_from_the_checkout_of_the_executable(self):
        code, err = self.run_main(self.review_args())
        self.assertEqual((code, err), (0, ""))
        w = self.doc()["review"]["wachiman"]
        self.assertEqual((w["version"], w["git_sha"], w["git_dirty"]), ("2.0.0-beta.9", self.wach_sha, False))

    def test_a_dirty_checkout_is_recorded_as_dirty(self):
        (self.dir / "wachiman/bin/wachiman").write_text("#!/bin/sh\necho 2.0.0-beta.9\n# edited\n")
        self.run_main(self.review_args())
        self.assertTrue(self.doc()["review"]["wachiman"]["git_dirty"])

    def test_pinned_commit_wins_and_must_be_a_full_sha(self):
        pinned = "a" * 40
        self.run_main(self.review_args(), {**self.env, "WACHIMAN_GIT_SHA": pinned})
        w = self.doc()["review"]["wachiman"]
        self.assertEqual((w["git_sha"], w["git_dirty"], w["git_sha_source"]), (pinned, None, "WACHIMAN_GIT_SHA"))
        code, err = self.run_main(self.review_args(), {**self.env, "WACHIMAN_GIT_SHA": "main"})
        self.assertEqual(code, 2)
        self.assertIn("40 lowercase hex", err)

    def test_an_executable_outside_any_checkout_is_refused(self):
        lone = self.dir / "bin-only"
        lone.mkdir()
        (lone / "wachiman").write_text("#!/bin/sh\necho 1.0.0\n")
        os.chmod(lone / "wachiman", 0o755)
        code, err = self.run_main(self.review_args(), {**self.env, "WACHIMAN_BIN": str(lone / "wachiman")})
        self.assertEqual(code, 2)
        self.assertIn("set WACHIMAN_GIT_SHA or WACHIMAN_REPO", err)
        self.assertFalse(self.out.exists())

    def test_no_executable_is_refused(self):
        code, err = self.run_main(self.review_args(), {"PATH": str(self.dir)})
        self.assertEqual(code, 2)
        self.assertIn("no `wachiman` executable", err)


class Sections(Case):
    def test_review_records_model_effort_budget_and_reviewbench_commit(self):
        self.run_main(self.review_args())
        r = self.doc()["review"]
        self.assertEqual((r["model"], r["effort"], r["budget_usd"], r["queues"]), ("claude-sonnet-5-5", "high", "10", "2"))
        self.assertEqual(r["reviewbench"]["git_sha"], self.rb_sha)
        self.assertEqual(r["test_json_sha256"], M.sha256_file(self.dir / "ReviewBench/corpus/test/test.json"))

    def test_judge_adds_its_section_and_keeps_the_review_section(self):
        self.run_main(self.review_args())
        before = self.doc()["review"]
        code, err = self.run_main(self.judge_args())
        self.assertEqual((code, err), (0, ""))
        doc = self.doc()
        self.assertEqual(doc["review"], before)
        j = doc["judge"]
        self.assertEqual(j["golden_dir"]["files"], 2)
        self.assertEqual(j["golden_dir"]["sha256"], M.sha256_dir(self.golden)["sha256"])
        self.assertEqual(j["converter_sha256"], M.sha256_file(Path(M.__file__).with_name("to_reviewbench.py")))
        self.assertEqual(j["judge_models_sha256"], M.sha256_file(self.dir / "models.json"))
        self.assertEqual((j["provider"], j["model"], j["concurrency"]), ("anthropic", "claude-sonnet-5", "4"))
        self.assertEqual(doc["schema"], 1)

    def test_judge_alone_does_not_need_wachiman(self):
        code, _ = self.run_main(self.judge_args(), {"PATH": str(self.dir)})
        self.assertEqual(code, 0)

    def test_golden_hash_changes_with_content_not_with_directory_name(self):
        first = M.sha256_dir(self.golden)
        copy = self.dir / "elsewhere"
        copy.mkdir()
        for p in self.golden.iterdir():
            (copy / p.name).write_text(p.read_text())
        self.assertEqual(M.sha256_dir(copy), first)
        (copy / "a-2.json").write_text("{}")
        self.assertNotEqual(M.sha256_dir(copy)["sha256"], first["sha256"])

    def test_empty_or_missing_directory_is_refused(self):
        (self.dir / "empty").mkdir()
        for d in (self.dir / "empty", self.dir / "nope"):
            with self.assertRaises(M.Unresolved):
                M.sha256_dir(d)

    def test_a_corrupt_run_meta_is_not_overwritten(self):
        self.out.parent.mkdir()
        self.out.write_text("{not json")
        code, err = self.run_main(self.review_args())
        self.assertEqual(code, 2)
        self.assertEqual(self.out.read_text(), "{not json")

    def test_a_rerun_of_the_same_run_keeps_the_original_section(self):
        self.run_main(self.review_args())
        self.run_main(self.judge_args())
        before = self.out.read_text()
        for args in (self.review_args(), self.judge_args()):
            self.assertEqual(self.run_main(args)[0], 0)
        self.assertEqual(self.out.read_text(), before)

    def test_a_different_wachiman_commit_does_not_replace_the_review_section(self):
        self.run_main(self.review_args())
        before = self.out.read_text()
        code, err = self.run_main(self.review_args(), {**self.env, "WACHIMAN_GIT_SHA": "a" * 40})
        self.assertEqual(code, 2)
        self.assertIn("wachiman.git_sha", err)
        self.assertEqual(self.out.read_text(), before)

    def test_a_different_model_does_not_replace_the_review_section(self):
        self.run_main(self.review_args())
        before = self.out.read_text()
        args = self.review_args()
        args[args.index("--model") + 1] = "other-model"
        code, err = self.run_main(args)
        self.assertEqual(code, 2)
        self.assertIn("model", err)
        self.assertEqual(self.out.read_text(), before)

    def test_changed_golden_files_do_not_replace_the_judge_section(self):
        self.run_main(self.judge_args())
        before = self.out.read_text()
        (self.golden / "a-2.json").write_text("{}")
        code, err = self.run_main(self.judge_args())
        self.assertEqual(code, 2)
        self.assertIn("golden_dir.sha256", err)
        self.assertEqual(self.out.read_text(), before)

    def test_queues_may_change_on_a_resume(self):
        self.run_main(self.review_args())
        args = self.review_args()
        args[args.index("--queues") + 1] = "4"
        self.assertEqual(self.run_main(args)[0], 0)
        self.assertEqual(self.doc()["review"]["queues"], "2")


if __name__ == "__main__":
    unittest.main()
