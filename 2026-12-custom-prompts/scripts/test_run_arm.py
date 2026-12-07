"""run-arm.sh for the Wachiman pitch arms, with a stub engine: checks the flags and the WACHIMAN_* environment each arm
passes, and that the cost is captured. The stub records its arguments and writes a minimal result. Spends nothing.
run: python3 -m unittest discover -s scripts -p 'test_*.py'
"""
import os, stat, subprocess, tempfile, unittest

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # the 2026-12-custom-prompts folder
RUN_ARM = os.path.join(HERE, "scripts", "run-arm.sh")
DEV_PROMPT = os.path.join(HERE, "prompts", "dev.md")
CASE = "s-001"

STUB = r'''#!/usr/bin/env bash
# Stub engine: record the arguments and the WACHIMAN_* variables, write a result with a cost to --output.
printf '%s\n' "$@" > "$STUB_LOG.args"
env | grep '^WACHIMAN_' | sort > "$STUB_LOG.wachiman-vars" || true
out=""
while [ $# -gt 0 ]; do [ "$1" = --output ] && out=$2; shift; done
printf '%s' '{"execution":{"costUsdEstimate":0.25},"findings":[]}' > "$out"
'''


class RunArmPitchArms(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="run-arm-test-")
        self.work = os.path.join(self.tmp, "work")
        os.makedirs(os.path.join(self.work, CASE))
        with open(os.path.join(self.work, CASE, "base-A.sha"), "w") as f:
            f.write("0123456789abcdef0123456789abcdef01234567\n")
        self.stub = os.path.join(self.tmp, "wachiman-stub")
        with open(self.stub, "w") as f:
            f.write(STUB)
        os.chmod(self.stub, os.stat(self.stub).st_mode | stat.S_IXUSR)
        self.runs = os.path.join(self.tmp, "runs")
        self.log = os.path.join(self.tmp, "stub")

    def run_arm(self, arm, rep=""):
        # Start from the caller's environment without any WACHIMAN_* variable, so the arm sets its own.
        env = {k: v for k, v in os.environ.items() if not k.startswith("WACHIMAN_")}
        env.update(RUNS_DIR=self.runs, WACHIMAN_CMD=self.stub, BENCH_TMPDIR=os.path.join(self.tmp, "tmp"), STUB_LOG=self.log)
        cmd = ["bash", RUN_ARM, CASE, arm, self.work] + ([rep] if rep else [])
        r = subprocess.run(cmd, env=env, capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr)
        with open(self.log + ".args") as f:
            args = f.read().splitlines()
        with open(self.log + ".wachiman-vars") as f:
            wenv = f.read().splitlines()
        return args, wenv, r.stdout

    def flag_value(self, args, flag):
        return args[args.index(flag) + 1] if flag in args else None

    def test_script_syntax(self):
        self.assertEqual(subprocess.run(["bash", "-n", RUN_ARM]).returncode, 0)

    def test_instead_passes_dev_prompt_with_graph_and_result_v2(self):
        args, wenv, _ = self.run_arm("W-own-instead")
        self.assertEqual(self.flag_value(args, "--prompt"), DEV_PROMPT)
        self.assertTrue(os.path.isfile(DEV_PROMPT))
        self.assertEqual(self.flag_value(args, "--prompt-runs"), "instead")
        self.assertEqual(self.flag_value(args, "--result-version"), "2")
        self.assertNotIn("--verify", args)
        self.assertNotIn("--mode", args)
        self.assertIn("WACHIMAN_CONTEXT_GRAPH=1", wenv)
        self.assertFalse(any(v.startswith("WACHIMAN_VERIFIER_MODEL=") for v in wenv))

    def test_instead_vsonnet_verifies_with_sonnet_through_the_env_var(self):
        args, wenv, _ = self.run_arm("W-own-instead-vsonnet")
        self.assertEqual(self.flag_value(args, "--prompt-runs"), "instead")
        self.assertIn("--verify", args)
        self.assertNotIn("--verifier-model", args)    # the engine has no such flag; the model comes from the env
        self.assertIn("WACHIMAN_VERIFIER_MODEL=claude-sonnet-5-5", wenv)
        self.assertIn("WACHIMAN_CONTEXT_GRAPH=1", wenv)

    def test_beside_passes_dev_prompt_beside(self):
        args, wenv, _ = self.run_arm("W-own-beside")
        self.assertEqual(self.flag_value(args, "--prompt"), DEV_PROMPT)
        self.assertEqual(self.flag_value(args, "--prompt-runs"), "beside")
        self.assertNotIn("--verify", args)
        self.assertIn("WACHIMAN_CONTEXT_GRAPH=1", wenv)

    def test_default_graph_is_patrol_with_graph_and_result_v2(self):
        args, wenv, _ = self.run_arm("W-default-graph")
        self.assertNotIn("--prompt", args)
        self.assertNotIn("--mode", args)
        self.assertEqual(self.flag_value(args, "--result-version"), "2")
        self.assertIn("WACHIMAN_CONTEXT_GRAPH=1", wenv)

    def test_default_v2_is_patrol_v2_with_graph_and_result_v2(self):
        args, wenv, _ = self.run_arm("W-default-v2")
        self.assertEqual(self.flag_value(args, "--mode"), "patrol-v2")
        self.assertEqual(self.flag_value(args, "--result-version"), "2")
        self.assertNotIn("--prompt", args)
        self.assertIn("WACHIMAN_CONTEXT_GRAPH=1", wenv)

    def test_cost_and_output_are_recorded_under_the_arm_tag(self):
        _, _, _ = self.run_arm("W-own-instead-vsonnet", "r2")
        self.assertTrue(os.path.exists(os.path.join(self.runs, CASE, "W-own-instead-vsonnet.r2.json")))
        with open(os.path.join(self.runs, "costs.tsv")) as f:
            rows = [line.rstrip("\n").split("\t") for line in f]
        self.assertEqual(rows[-1][:3], [CASE, "W-own-instead-vsonnet.r2", "0.25"])
        self.assertEqual(rows[-1][5], "rc=0")

    def test_baseline_arm_keeps_the_old_command(self):
        args, wenv, _ = self.run_arm("A")
        self.assertNotIn("--result-version", args)
        self.assertNotIn("--prompt", args)
        self.assertFalse(any(v.startswith("WACHIMAN_CONTEXT_GRAPH=") for v in wenv))


if __name__ == "__main__":
    unittest.main()
