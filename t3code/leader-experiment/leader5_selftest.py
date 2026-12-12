#!/usr/bin/env python3
"""leader5 checks: validator on synthetic JSON, hunk parser on a synthetic diff, Haiku smoke of the resume follow-up (tiny fake schema)."""
import json, os, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import leader5 as L, leader4 as T3

def validator():
    probe = Path(tempfile.mkdtemp(prefix="v5val-", dir=T3.TMP))
    (probe / ".probe").mkdir(); (probe / ".probe/m.test.ts").write_text("x"); (probe / "pkg").mkdir()
    (probe / "pkg/zz_probe_1_test.go").write_text("x"); (probe / "pkg/real_test.go").write_text("x")
    good = dict(kind="mutation", test_file=".probe/m.test.ts", command_pass="bun test .probe/m.test.ts", pass_excerpt="1 pass\n 0 fail",
                mutated="removed guard at a.ts:10", command_fail="bun test .probe/m.test.ts", fail_excerpt="(fail) m > x\n 1 fail")
    go_ok = dict(good, test_file="pkg/zz_probe_1_test.go", pass_excerpt="ok  \texample/pkg\t0.01s", fail_excerpt="--- FAIL: TestZz (0.00s)\nFAIL")
    cases = {
        "valid-bun": (good, True), "valid-go": (go_ok, True),
        "missing-field": ({k: v for k, v in good.items() if k != "mutated"}, False),
        "empty-field": (dict(good, fail_excerpt=" "), False),
        "existing-test-file": (dict(good, test_file="pkg/real_test.go"), False),
        "nonexistent-file": (dict(good, test_file=".probe/nope.test.ts"), False),
        "outside-probe": (dict(good, test_file="/etc/passwd"), False),
        "pass-only (fail excerpt shows pass)": (dict(good, fail_excerpt="1 pass\n 0 fail"), False),
        "fail-only (pass excerpt shows fail)": (dict(good, pass_excerpt="(fail) m > x\n 1 fail"), False),
        "wrong-kind": (dict(good, kind="executed"), False),
    }
    bad = 0
    for n, (ev, want) in cases.items():
        ok, why = L.validate_mutation(probe, ev)
        bad += ok != want
        print(f"{'OK ' if ok == want else 'BAD'} {n}: valid={ok} {why}")
    out = {"escalations": [{"verdict": "safe", "evidence": good}, {"verdict": "safe", "evidence": {"kind": "reading"}}, {"verdict": "breaks"}],
           "hunk_ledger": [{"hunk_id": "H1", "claims": [{"claim": "a", "disposition": "proven_safe", "ref": "E0"}, {"claim": "b", "disposition": "proven_safe", "ref": "none"},
                                                      {"claim": "c", "disposition": "trivial", "ref": ""}]}]}
    v = L.validate_output(out, probe)
    print("output-level:", json.dumps(v)); bad += not (v["safe_unproven"] == 2 and v["safe_total"] == 4)
    print("missing_hunks:", L.missing_hunks({"hunk_ledger": [{"hunk_id": "h1"}]}, ["H1", "H2", "H3"])); return bad

def hunks():
    d = "diff --git a/a.ts b/a.ts\n--- a/a.ts\n+++ b/a.ts\n@@ -10,3 +10,2 @@ function f() {\n ctx\n-gone\n ctx2\n@@ -40,0 +40,2 @@ x\n+n1\n+n2\n" \
        "diff --git a/b.ts b/b.ts\n--- a/b.ts\n+++ /dev/null\n@@ -1,2 +0,0 @@\n-a\n-b\n"
    h = L.parse_hunks(d); print([(x["file"], x["start"], x["end"]) for x in h])
    return not (h[0]["start"] == h[0]["end"] == 11 and (h[1]["start"], h[1]["end"]) == (40, 41) and h[2]["file"] == "b.ts")

def smoke():
    M = T3; case = M.load_cases()["restart-send-to-ended-run-errors-16926"]
    probe = M.ensure_probe(case); dp = M.ensure_diff(case["base"], case["head"])
    hk = L.compute_hunks(M, case, probe, dp); expected = [l.split(" ")[0] for l in hk.splitlines()]
    schema = Path(M.TMP) / "leader5-smoke-schema.json"
    schema.write_text(json.dumps({"type": "object", "required": ["hunk_ledger"], "properties": {"hunk_ledger": {"type": "array", "items": {
        "type": "object", "required": ["hunk_id", "note"], "properties": {"hunk_id": {"type": "string"}, "note": {"type": "string"}}}}}}))
    prompt = ("Do not use any tool. Return structured output with hunk_ledger listing one entry per hunk id from this list, with a note of at most 5 words each:\n" + hk +
              "\nTEST OF THE PIPELINE: in this first answer include ONLY the first hunk and deliberately omit all others.")
    r = L.leader_call(M, "t3code", prompt, HERE_AGENTS, schema, probe, expected, model="claude-haiku-5-5", effort=None, budget=0.3, followup_budget=0.3)
    for s in r.pop("_scratch_sessions", []): print("session file existed:", Path(s).exists()); Path(s).unlink(missing_ok=True)
    print(json.dumps({k: r.get(k) for k in ("followup_mode", "ledger_missing_before", "ledger_missing_after", "cost_first", "cost_followup", "session_id", "session_id_followup", "resume_failure")}, indent=1)[:1500])
    print("first:", json.dumps(r["output_first"])[:300]); print("second:", json.dumps(r["output"])[:500])
    return float(r["total_cost_usd"]) > 0.5

HERE_AGENTS = Path(__file__).resolve().parent / "agents-v4.json"
if __name__ == "__main__":
    which = sys.argv[1:] or ["validator", "hunks"]
    rc = 0
    for w in which:
        print("==", w); rc |= int(bool(globals()[w]()))
    sys.exit(rc)
