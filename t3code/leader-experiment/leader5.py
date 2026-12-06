#!/usr/bin/env python3
"""Patrol-leader offline experiment driver, v5 (one driver for t3code and agent-orchestrator).

Reuses leader4.py (t3code) and leader4ao.py (Go + TS) by import: probes, callers, diffs, tool env, prompt builder.
v5 adds: {{HUNKS}} (probe-meta[-ao]/<case>.hunks.txt), probe cleaning before each case, a ledger coverage check with ONE
follow-up (`--resume <session_id>`), mutation-evidence validation (no model), artifacts copied to runs/<label>/artifacts/<case>/,
and --total-stop-usd counted over the current label only.

Usage: leader5.py --repo t3code|ao --cases all|<ids> --label L [--prompt P --agents A --schema S]
                  [--parallel-cases N] [--total-stop-usd X] [--dry-run]
Env: CLAUDE_CONFIG_DIR=~/.claude-personal (LEADER_CONFIG_DIR overrides). Writes only under $TMPDIR/.cache/wachiman-bench-tmp.
"""
from __future__ import annotations

import argparse, fnmatch, json, os, re, shutil, subprocess, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import leader4 as T3  # noqa: E402
import leader4ao as AO  # noqa: E402

HERE = Path(__file__).resolve().parent
FOLLOWUP_BUDGET_USD, CALL_BUDGET_USD = 4.0, 12.0
_lock = threading.Lock()

# ---------------------------------------------------------------- hunks

HUNK_RE = re.compile(r"^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$")


def parse_hunks(diff: str) -> list[dict]:
    """One entry per git hunk, in diff order. start/end = head lines of the changed (+/-) lines inside the hunk;
    a removed-only hunk uses the head line where the removed lines were (the line after the last context line)."""
    out, file, in_hunk, cur, n = [], None, False, None, 0
    def close():
        nonlocal cur
        if cur is not None:
            lines = cur.pop("_lines")
            cur["start"], cur["end"] = (min(lines), max(lines)) if lines else (cur["new_start"] or 1, cur["new_start"] or 1)
            out.append(cur)
        cur = None
    for line in diff.splitlines():
        if line.startswith("diff --git"):
            close(); in_hunk, file = False, None
            m = re.match(r"^diff --git a/(.*) b/(.*)$", line)
            file = m.group(2) if m else None
            continue
        if not in_hunk and line.startswith("--- ") and line[4:].strip() != "/dev/null":
            file = re.sub(r"^a/", "", line[4:].strip()) if file is None else file
        if not in_hunk and line.startswith("+++ "):
            p = line[4:].strip()
            if p != "/dev/null":
                file = re.sub(r"^b/", "", p)
            continue
        m = HUNK_RE.match(line)
        if m:
            close()
            in_hunk = True
            n = int(m.group(3))
            cur = {"file": file, "new_start": n, "ctx": m.group(5).strip(), "_lines": []}
            continue
        if cur is None or not in_hunk or line.startswith("\\"):
            continue
        if line.startswith("+"):
            cur["_lines"].append(n); n += 1
        elif line.startswith("-"):
            cur["_lines"].append(max(n, 1))
        else:
            n += 1
    close()
    return out


def enclosing_names(M, probe: Path, hunks: list[dict]) -> None:
    """Fill h['decl']: innermost declaration at the first changed line (TS via hunks_decls.ts, Go via decls-bin), else the hunk header context."""
    ts_files = sorted({h["file"] for h in hunks if h["file"] and re.search(r"\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$", h["file"]) and (probe / h["file"]).exists()})
    go_files = sorted({h["file"] for h in hunks if h["file"] and h["file"].endswith(".go") and (probe / h["file"]).exists()})
    decls: dict[str, list] = {}
    if ts_files:
        try:
            r = subprocess.run([M.BUN, str(HERE / "hunks_decls.ts"), str(probe), *ts_files], env=M.tool_env(), capture_output=True, text=True, timeout=600)
            decls.update(json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {})
        except Exception:
            pass
    if go_files:
        try:
            r = subprocess.run([str(HERE / "callers_go/decls-bin"), *[str(probe / f) for f in go_files]], capture_output=True, text=True, timeout=120)
            for k, v in (json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {}).items():
                decls[os.path.relpath(k, probe)] = v or []
        except Exception:
            pass
    for h in hunks:
        best = None
        for d in decls.get(h["file"], []):
            if d["start"] <= h["start"] <= d["end"] and (best is None or d["end"] - d["start"] < best["end"] - best["start"]):
                best = d
        h["decl"] = best["name"] if best else (h["ctx"] or "top level")


def compute_hunks(M, case: dict, probe: Path, diff_path: Path) -> str:
    cache = M.META / f"{case['id']}.hunks.txt"
    if cache.exists():
        return cache.read_text()
    hunks = parse_hunks(diff_path.read_text())
    enclosing_names(M, probe, hunks)
    text = "\n".join(f"H{i} {h['file']}:{h['start']}-{h['end']} ({h['decl']})" for i, h in enumerate(hunks, 1)) + "\n"
    M.META.mkdir(parents=True, exist_ok=True)
    cache.write_text(text)
    return text


# ---------------------------------------------------------------- probe cleaning

def clean_probe(M, probe: Path, log: list[str]) -> None:
    """Remove `.probe/*` and untracked zz_probe_*_test.go; tracked files are never touched, except a `git checkout -- .` if they changed."""
    pd = probe / ".probe"
    pd.mkdir(exist_ok=True)
    for p in pd.iterdir():
        shutil.rmtree(p) if p.is_dir() and not p.is_symlink() else p.unlink()
    for rel in M.git("ls-files", "--others", "--exclude-standard", cwd=probe).splitlines() + \
            M.git("ls-files", "--others", "--ignored", "--exclude-standard", cwd=probe).splitlines():
        if fnmatch.fnmatch(Path(rel).name, "zz_probe_*_test.go") and not rel.startswith("node_modules/"):
            (probe / rel).unlink(missing_ok=True)
    dirty = [l for l in M.git("status", "--porcelain", cwd=probe).splitlines() if not l.startswith("??")]
    if dirty:
        log.append(f"tracked changes found and reverted: {dirty[:20]}")
        M.git("checkout", "--", ".", cwd=probe)
        left = [l for l in M.git("status", "--porcelain", cwd=probe).splitlines() if not l.startswith("??")]
        if left:
            raise RuntimeError(f"probe {probe} still has tracked changes: {left[:5]}")


def collect_artifacts(M, probe: Path, dest: Path) -> list[str]:
    """Copy .probe/** (no symlinks, no node_modules) and untracked zz_probe_*_test.go into dest, keeping relative paths."""
    dest.mkdir(parents=True, exist_ok=True)
    got = []
    cands = [p for p in (probe / ".probe").rglob("*") if p.is_file() and not p.is_symlink() and "node_modules" not in p.parts]
    for rel in M.git("ls-files", "--others", "--ignored", "--exclude-standard", cwd=probe).splitlines() + \
            M.git("ls-files", "--others", "--exclude-standard", cwd=probe).splitlines():
        if fnmatch.fnmatch(Path(rel).name, "zz_probe_*_test.go") and (probe / rel).is_file():
            cands.append(probe / rel)
    for p in dict.fromkeys(cands):
        if p.stat().st_size > 2_000_000:
            continue
        rel = os.path.relpath(p, probe)
        t = dest / rel
        t.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, t)
        got.append(rel)
    return got


# ---------------------------------------------------------------- validation (no model)

PASS_RE = [re.compile(p, re.I | re.M) for p in (
    r"\b[1-9]\d*\s+pass(?:ed|ing)?\b", r"^\s*#\s*pass\s+[1-9]", r"^\s*--- PASS", r"^ok\s+\S+", r"^PASS\b", r"\(pass\)",
    r"\bTests?:?\s+.*\b[1-9]\d*\s+passed", r"✓|✔")]
FAIL_RE = [re.compile(p, re.I | re.M) for p in (
    r"\b[1-9]\d*\s+fail(?:ed|ing|ures?)?\b", r"^\s*#\s*fail\s+[1-9]", r"^\s*--- FAIL", r"^FAIL\b", r"\(fail\)",
    r"\bAssertionError\b", r"\bTests?:?\s+.*\b[1-9]\d*\s+failed", r"✗|✘|✖", r"\bexpect\(.*\)\.to|\bExpected\b.*\bReceived\b|error: expect", r"\bpanic:")]
MUT_FIELDS = ("test_file", "command_pass", "pass_excerpt", "mutated", "command_fail", "fail_excerpt")


def _test_file_ok(probe: Path, tf: str) -> tuple[bool, str]:
    tf = (tf or "").strip().split()[0] if (tf or "").strip() else ""  # drop trailing annotations like "(plus …)"
    p = Path(tf.split(":")[0]) if re.search(r":\d", tf) else Path(tf)
    cands = [p] if p.is_absolute() else [probe / p, probe / ".probe" / p]
    for c in cands:
        try:
            real = c.resolve()
            real.relative_to(probe.resolve())
        except Exception:
            continue
        if not real.is_file():
            continue
        under_probe = ".probe" in real.relative_to(probe.resolve()).parts[:1]
        if under_probe or fnmatch.fnmatch(real.name, "zz_probe_*_test.go"):
            return True, ""
        return False, f"test_file {tf} exists but is neither under .probe/ nor zz_probe_*_test.go (an existing test file)"
    return False, f"test_file {tf} does not exist in the probe at the end of the call"


def validate_mutation(probe: Path, ev) -> tuple[bool, str]:
    if not isinstance(ev, dict) or ev.get("kind") != "mutation":
        return False, f"evidence kind is {ev.get('kind') if isinstance(ev, dict) else None!r}, not 'mutation'"
    missing = [f for f in MUT_FIELDS if not isinstance(ev.get(f), str) or not ev[f].strip()]
    if missing:
        return False, f"missing or empty fields: {missing}"
    ok, why = _test_file_ok(probe, ev["test_file"])
    if not ok:
        return False, why
    if not any(r.search(ev["pass_excerpt"]) for r in PASS_RE) or (any(r.search(ev["pass_excerpt"]) for r in FAIL_RE) and not re.search(r"\b0\s+fail", ev["pass_excerpt"], re.I) and not any(r.search(ev["pass_excerpt"]) for r in PASS_RE[:1])):
        return False, "pass_excerpt does not show a pass"
    if not any(r.search(ev["fail_excerpt"]) for r in FAIL_RE):
        return False, "fail_excerpt does not show a failure"
    return True, ""


def _compact_ref(ref):
    """Parse the leader's own proof record from the v5 prompt:
    `test=<file>; pass=<command> -> <excerpt>; mutated=<path:line — what>; fail=<command> -> <excerpt>`."""
    s = str(ref or "")
    if "test=" not in s or "mutated=" not in s:
        return None
    parts = dict(re.findall(r"(test|pass|mutated|fail)=(.*?)(?=;\s*(?:test|pass|mutated|fail)=|$)", s, re.S))
    def split(v):
        a, _, b = (v or "").partition("->")
        return a.strip(), b.strip()
    cp, pe = split(parts.get("pass"))
    cf, fe = split(parts.get("fail"))
    return {"kind": "mutation", "test_file": (parts.get("test") or "").strip(), "command_pass": cp, "pass_excerpt": pe,
            "mutated": (parts.get("mutated") or "").strip(), "command_fail": cf, "fail_excerpt": fe}


def _escalation_ref(ref, n: int):
    s = str(ref).strip() if ref is not None else ""
    m = re.fullmatch(r"(?:E|esc(?:alations?)?)?\s*[\[#]?\s*(\d+)\]?", s, re.I)
    return int(m.group(1)) if m and 0 <= int(m.group(1)) < n else None


def validate_output(out: dict | None, probe: Path) -> dict:
    """Every proven_safe claim and every escalation with verdict safe needs valid mutation evidence.
    A claim's evidence is its own `evidence` object, else the escalation its `ref` points to (index, E<n>, escalations[n])."""
    res = {"claims": [], "escalations": [], "safe_unproven": 0, "safe_total": 0}
    if not isinstance(out, dict):
        return res
    escs = out.get("escalations") or []
    for i, e in enumerate(escs):
        if isinstance(e, dict) and e.get("verdict") == "safe":
            ok, why = validate_mutation(probe, e.get("evidence"))
            res["escalations"].append({"index": i, "valid": ok, "reason": why})
    for h in out.get("hunk_ledger") or []:
        for j, c in enumerate((h or {}).get("claims") or []):
            if c.get("disposition") != "proven_safe":
                continue
            ev = c.get("evidence") or _compact_ref(c.get("ref"))
            if ev is None:
                k = _escalation_ref(c.get("ref"), len(escs))
                ev = escs[k].get("evidence") if k is not None and isinstance(escs[k], dict) else None
                if ev is None:
                    res["claims"].append({"hunk_id": h.get("hunk_id"), "claim_index": j, "valid": False, "reason": "no evidence (no `evidence`, ref is not an escalation)"})
                    continue
            ok, why = validate_mutation(probe, ev)
            res["claims"].append({"hunk_id": h.get("hunk_id"), "claim_index": j, "valid": ok, "reason": why})
    items = res["claims"] + res["escalations"]
    res["safe_total"] = len(items)
    res["safe_unproven"] = sum(1 for x in items if not x["valid"])
    return res


# ---------------------------------------------------------------- ledger coverage

def missing_hunks(out: dict | None, expected: list[str]) -> list[str]:
    have = {re.sub(r"\s+", "", str((h or {}).get("hunk_id", ""))).upper() for h in (out or {}).get("hunk_ledger") or [] if isinstance(h, dict)}
    return [h for h in expected if h not in have]


# ---------------------------------------------------------------- model calls

def build_args(M, repo: str, prompt_agents: Path, schema: Path, probe: Path, scratch: str, model: str, budget: float, effort, resume: str | None):
    settings = Path(scratch) / "settings.json"
    tmpl = M.SETTINGS.read_text()
    settings.write_text(tmpl.replace("__PROBEROOT__", str(probe)).replace("__PROBE__", str(probe / ".probe")).replace("__CALLTMP__", scratch))
    wroot = f"/{probe}" if repo == "ao" else f"/{probe}/.probe"
    allowed = ",".join([M.ALLOWED, f"Write({wroot}/**)", f"Edit({wroot}/**)", *(f"{t}(/{probe}/**)" for t in ("Read", "Grep", "Glob"))]) \
        if repo == "ao" else ",".join([M.ALLOWED, f"Write({wroot}/**)", f"Edit({wroot}/**)"])
    args = [str(M.CLAUDE), "-p", "--model", model, "--tools", M.TOOLS, "--max-budget-usd", str(budget), "--output-format", "json",
            "--json-schema", schema.read_text(), "--strict-mcp-config", "--setting-sources", "local", "--disable-slash-commands",
            "--settings", str(settings), "--add-dir", str(probe if repo == "ao" else probe / ".probe"), "--allowedTools", allowed, "--disallowedTools", M.DISALLOWED,
            "--agents", prompt_agents.resolve().read_text().replace("{{PROBE}}", str(probe / ".probe"))]
    if effort:
        args[4:4] = ["--effort", effort]
    if resume:
        args += ["--resume", resume]
    return args


def call_env(M, repo: str, probe: Path, scratch: str) -> dict:
    env = M.tool_env()
    env["CLAUDE_CONFIG_DIR"] = str(M.PROFILE_DIR)
    env["CLAUDE_CODE_DISABLE_CLAUDE_MDS"] = "1"
    env["TMPDIR"] = scratch
    if repo == "ao":
        env.update(GOCACHE=f"{scratch}/gocache", GOPATH=f"{scratch}/gopath", GOPROXY="off", GOSUMDB="off", GOFLAGS=os.environ.get("LEADER_GOFLAGS", ""),
                   XDG_CACHE_HOME=f"{scratch}/xdg", GOTELEMETRY="off")
        env["GIT_DIR"] = M.git("rev-parse", "--absolute-git-dir", cwd=probe).strip()
        env["GIT_WORK_TREE"] = str(probe)
    else:
        env["GIT_DIR"] = M.git("rev-parse", "--absolute-git-dir", cwd=probe).strip()
        env["GIT_WORK_TREE"] = str(probe)
    return env


def run_claude(args: list, prompt: str, cwd: Path, env: dict, timeout: int) -> dict:
    started = time.time()
    try:
        p = subprocess.run(args, input=prompt, cwd=cwd, env=env, capture_output=True, text=True, timeout=timeout)
        stdout, stderr, status = p.stdout, p.stderr, p.returncode
    except subprocess.TimeoutExpired as e:
        stdout = e.stdout.decode() if isinstance(e.stdout, bytes) else (e.stdout or "")
        stderr, status = "timeout", -1
    rec = {"wall_ms": int((time.time() - started) * 1000), "status": status}
    try:
        raw = json.loads(stdout)
    except Exception:
        raw = None
    so = raw.get("structured_output") if isinstance(raw, dict) else None
    if isinstance(raw, dict):
        rec.update({"total_cost_usd": raw.get("total_cost_usd"), "num_turns": raw.get("num_turns"), "is_error": raw.get("is_error"),
                    "subtype": raw.get("subtype"), "session_id": raw.get("session_id"), "usage": raw.get("usage"),
                    "model_usage": raw.get("modelUsage"), "result_text": raw.get("result")})
    rec["ok"] = isinstance(raw, dict) and not raw.get("is_error") and isinstance(so, dict)
    rec["output"] = so if rec["ok"] else None
    if not rec["ok"]:
        rec["stderr_tail"] = (stderr or "")[-2000:]
        rec["stdout_tail"] = (stdout or "")[-3000:]
    return rec


def followup_text(missing: list[str]) -> str:
    return (f"Your hunk_ledger is missing: {', '.join(missing)}. Complete them under the same rules and return the full output again.")


def leader_call(M, repo: str, prompt: str, agents: Path, schema: Path, probe: Path, expected: list[str], *, model: str, effort, budget: float,
                followup_budget: float, hunk_check: bool = True) -> dict:
    """First call with session persistence, then at most ONE follow-up when hunk_ledger misses ids (resume, else a fresh call carrying the first output)."""
    scratch = tempfile.mkdtemp(prefix="leader5-", dir=M.TMP)
    (Path(scratch) / ".probe").symlink_to(probe / ".probe")
    (Path(scratch) / "gocache").mkdir()
    cwd = probe if repo == "ao" else Path(scratch)
    env = call_env(M, repo, probe, scratch)
    sess_files: list[Path] = []
    try:
        first = run_claude(build_args(M, repo, agents, schema, probe, scratch, model, budget, effort, None), prompt, cwd, env, M.TIMEOUT_S)
        rec = {"first": {k: v for k, v in first.items() if k != "output"}, "output_first": first["output"], "ok": first["ok"], "output": first["output"],
               "total_cost_usd": float(first.get("total_cost_usd") or 0), "cost_first": float(first.get("total_cost_usd") or 0), "cost_followup": 0.0,
               "followup_mode": None, "session_id": first.get("session_id")}
        miss0 = missing_hunks(first["output"], expected) if hunk_check else []
        rec["ledger_missing_before"] = miss0
        rec["ledger_missing_after"] = miss0
        if first["ok"] and miss0:
            sid = first.get("session_id")
            sec = None
            if sid:
                sec = run_claude(build_args(M, repo, agents, schema, probe, scratch, model, followup_budget, effort, sid), followup_text(miss0), cwd, env, M.TIMEOUT_S)
                rec["followup_mode"] = "resume"
                if not sec["ok"]:  # resume impossible: one fresh call that carries the first output
                    rec["resume_failure"] = {k: sec.get(k) for k in ("status", "stderr_tail", "stdout_tail", "result_text")}
                    rec["cost_followup"] += float(sec.get("total_cost_usd") or 0)
                    sec = None
            if sec is None:
                fresh = (prompt.rstrip() + "\n\n## Your previous output (incomplete)\n\n" + json.dumps(first["output"], ensure_ascii=False) +
                         "\n\n" + followup_text(miss0) + "\n")
                sec = run_claude(build_args(M, repo, agents, schema, probe, scratch, model, followup_budget, effort, None), fresh, cwd, env, M.TIMEOUT_S)
                rec["followup_mode"] = "fresh-fallback"
            rec["followup"] = {k: v for k, v in sec.items() if k != "output"}
            rec["cost_followup"] += float(sec.get("total_cost_usd") or 0)
            if sec["ok"]:
                rec["output"] = sec["output"]
                rec["ledger_missing_after"] = missing_hunks(sec["output"], expected)
                rec["session_id_followup"] = sec.get("session_id")
        rec["total_cost_usd"] = rec["cost_first"] + rec["cost_followup"]
        for k in ("session_id", "session_id_followup"):
            if rec.get(k):
                sess_files += list((M.PROFILE_DIR / "projects").glob(f"*/{rec[k]}.jsonl"))
        if not rec["ok"]:
            rec.update({k: first.get(k) for k in ("stderr_tail", "stdout_tail")})
        rec["_scratch_sessions"] = [str(s) for s in sess_files]
        return rec
    finally:
        shutil.rmtree(scratch, ignore_errors=True)


# ---------------------------------------------------------------- driver

def label_spend(runs: Path, label: str) -> float:
    t = 0.0
    for p in (runs / label).glob("*.json"):  # this label only; failed/ and artifacts/ are separate subdirs
        try:
            t += float(json.loads(p.read_text()).get("total_cost_usd") or 0)
        except Exception:
            pass
    for p in (runs / label / "failed").glob("*.json"):
        try:
            t += float(json.loads(p.read_text()).get("total_cost_usd") or 0)
        except Exception:
            pass
    return t


def run_one(M, repo: str, case: dict, a, template: str) -> str:
    out_dir = M.RUNS / a.label
    out = out_dir / f"{case['id']}.json"
    if not a.dry_run:
        out_dir.mkdir(parents=True, exist_ok=True)
        if out.exists():
            return "skip"
        with _lock:
            spent = label_spend(M.RUNS, a.label)
            if spent >= a.total_stop_usd:
                raise SystemExit(f"STOP: label {a.label} spend ${spent:.2f} reached ${a.total_stop_usd}")
    head, base = case["head"], case["base"]
    diff_path = M.ensure_diff(base, head)
    probe = M.ensure_probe(case)
    callers = M.compute_callers(case, probe, diff_path)
    hunks = compute_hunks(M, case, probe, diff_path)
    expected = [l.split(" ", 1)[0] for l in hunks.splitlines() if l.strip()]
    sentinel = "\0HUNKS\0"
    tmpl = template.replace("{{HUNKS}}", sentinel) if "{{HUNKS}}" in template else template + "\n\n## Changed hunks\n\n" + sentinel + "\n"
    prompt = M.build_prompt(tmpl, case, probe, diff_path, callers).replace(sentinel, hunks.rstrip())
    if a.dry_run:
        return f"dry-run prompt_chars={len(prompt)} hunks={len(expected)} callers_lines={len(callers.splitlines())}"
    log: list[str] = []
    clean_probe(M, probe, log)
    rec = {"format": "leader5/1", "repo": repo, "case": case["id"], "kind": case["kind"], "label": a.label, "model": M.MODEL, "effort": M.EFFORT,
           "reviewed_commit": head, "base_commit": base, "prompt_chars": len(prompt), "hunks_expected": expected, "probe_clean_log": log,
           "prompt_sha256": M.sha(a.prompt), "agents_sha256": M.sha(a.agents), "schema_sha256": M.sha(a.schema)}
    res = leader_call(M, repo, prompt, a.agents, a.schema, probe, expected, model=M.MODEL, effort=M.EFFORT, budget=CALL_BUDGET_USD, followup_budget=FOLLOWUP_BUDGET_USD)
    rec.update(res)
    rec["artifacts"] = collect_artifacts(M, probe, out_dir / "artifacts" / case["id"])  # before the next clean
    rec["validation"] = validate_output(rec.get("output"), probe)
    rec["safe_unproven"] = rec["validation"]["safe_unproven"]
    for s in rec.pop("_scratch_sessions", []):
        Path(s).unlink(missing_ok=True)  # session files are only needed between the two calls
    if not rec["ok"]:
        M.log_failure(out_dir, f"{case['id']} failed status={rec['first'].get('status')} {rec.get('stderr_tail', '')[-200:]!r}")
        (out_dir / "failed").mkdir(exist_ok=True)
        (out_dir / "failed" / f"{case['id']}.{int(time.time())}.json").write_text(json.dumps(rec, indent=2, ensure_ascii=True))
        return f"fail ${rec['total_cost_usd']:.2f}"
    out.write_text(json.dumps(rec, indent=2, ensure_ascii=True))
    return (f"ok ${rec['total_cost_usd']:.2f} turns={rec['first'].get('num_turns')} ledger_missing {len(rec['ledger_missing_before'])}->{len(rec['ledger_missing_after'])} "
            f"safe_unproven={rec['safe_unproven']}/{rec['validation']['safe_total']}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", required=True, choices=["t3code", "ao"])
    ap.add_argument("--cases", required=True, help="all | clean | escaped (t3code) | ao-a | ao-b (ao) | comma-separated ids")
    ap.add_argument("--label", required=True)
    ap.add_argument("--prompt", type=Path, default=HERE / "leader-prompt-v5.md")
    ap.add_argument("--agents", type=Path, default=HERE / "agents-v5.json")
    ap.add_argument("--schema", type=Path, default=HERE / "output-schema-v5.json")
    ap.add_argument("--parallel-cases", type=int, default=1)
    ap.add_argument("--total-stop-usd", type=float, default=float(os.environ.get("LEADER_TOTAL_STOP_USD", "60")), help="stop when THIS label's spend reaches it")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    M = T3 if a.repo == "t3code" else AO
    cases = M.load_cases()
    if a.cases == "all":
        ids = list(cases)
    elif a.cases in ("clean", "escaped", "ao-a", "ao-b"):
        ids = [i for i, c in cases.items() if c["kind"] in (a.cases, "ao-" + a.cases[3:])] if a.cases.startswith("ao-") else [i for i, c in cases.items() if c["kind"] == a.cases]
    else:
        ids = a.cases.split(",")
        bad = [i for i in ids if i not in cases]
        if bad:
            raise SystemExit(f"unknown cases for --repo {a.repo}: {bad}")
    if a.prompt.exists():
        template = a.prompt.read_text()
    elif a.dry_run:
        fb = HERE / ("leader-prompt-v4.md" if a.repo == "t3code" else "leader-prompt-v4go.md")
        template = fb.read_text()
        print(f"prompt {a.prompt} missing: using {fb.name} for the dry run")
    else:
        raise SystemExit(f"missing prompt {a.prompt}")
    if not a.dry_run:
        for p in (a.agents, a.schema):
            if not p.exists():
                raise SystemExit(f"missing {p}")
    stop, streak = threading.Event(), [0]

    def go(cid: str) -> None:
        if stop.is_set():
            return
        try:
            status = run_one(M, a.repo, cases[cid], a, template)
        except SystemExit as e:
            print(f"{time.strftime('%H:%M:%S')} {e}", flush=True); stop.set(); return
        except Exception as e:
            (M.RUNS / a.label).mkdir(parents=True, exist_ok=True)
            M.log_failure(M.RUNS / a.label, f"{cid} exception {e!r}")
            status = f"fail {e!r}"
        print(f"{time.strftime('%H:%M:%S')} {cid}: {status}" + ("" if a.dry_run else f" | label total ${label_spend(M.RUNS, a.label):.2f}"), flush=True)
        if status.startswith("fail"):
            streak[0] += 1
            if streak[0] >= 4:
                print("STOP: 4 failures in a row", flush=True); stop.set()
        elif status != "skip":
            streak[0] = 0

    with ThreadPoolExecutor(max_workers=max(1, a.parallel_cases)) as ex:
        list(ex.map(go, ids))


if __name__ == "__main__":
    main()
