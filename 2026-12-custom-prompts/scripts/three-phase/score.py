#!/usr/bin/env python3
"""Phase 2 scorer: Claude Haiku 5.5 answers the `behaves` question of the noise-filter experiment (bench/jev-router-eval,
noise-filter/prompts.json) once per candidate, the way noise-filter/haiku-as-scorer/run.py does: the same system prompt
built from the question's instructions and criteria, the state is the finding plus 61 lines of the cited file (30 each side),
one `claude -p` call, no tools. Isolation flags are those of run.py plus the C arms' (--restricted, the engine-style settings
file). Not in the experiment's state: a Title line (the pool holds one text per finding, title and body together) and the
confidence line. The file is read from the scratch checkout at head. Cached per item in three-phase/scores.json.
usage: score.py [--limit N]"""
import json, os, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..", "..")))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import candidates as cand

OUT = os.path.join(HERE, "three-phase", "scores.json")
SETTINGS = os.path.join(HERE, "scripts", "c-isolated.settings.json")
MODEL = "claude-haiku-5-5"
HALF = 30
# prompts.json `behaves` of bench/jev-router-eval, noise-filter, verbatim (written before any result there).
P = {
    "instructions": "The state holds one code review finding and the source code around the line it cites. Judge only whether the code shown actually behaves the way the finding says, so that a user or caller would get the wrong result the finding describes. Read the code, not the finding's confidence. If the finding depends on code that is not shown, judge what is shown. Do not reward a finding for sounding careful or for suggesting that something be verified, documented or tested.",
    "criteria": [
        "The code shown contradicts the claim: the described behavior cannot happen, or the finding names code that is not there.",
        "The claim is probably wrong: the code shown handles the case or the described path looks unreachable.",
        "The claim cannot be judged from the code shown, or it is a suggestion to verify, document or test rather than a described wrong result.",
        "The code shown plausibly behaves as described, but the wrong result depends on inputs or conditions that may be rare or guarded elsewhere.",
        "The code shown contains the described defect and nothing visible prevents it.",
    ],
}
SYSTEM = (P["instructions"] + "\n\nScore the finding on this scale:\n" + "\n".join(f"{i}: {c}" for i, c in enumerate(P["criteria"]))
          + "\n\nAnswer with only the level number, one digit from 0 to 4. No other text.")


def state(c, case):
    """noise-filter/prepare.py `state()`: severity, location, body, then the code around the cited line (cited line marked >)."""
    head = f"Code review finding\nSeverity: {c['severity']}\nLocation: {c['path']}:{c['line_n']}\n\n{c['text']}\n\n"
    shown = subprocess.run(["git", "-C", f"{cand.WORK}/{case}/A", "show", f"HEAD:{c['path']}"], capture_output=True, text=True)
    if shown.returncode != 0:
        return head + "Source code: not available.\n"
    lines = shown.stdout.split("\n")
    n = c["line_n"] or 1
    lo, hi = max(1, n - HALF), min(len(lines), n + HALF)
    body = "\n".join(f"{i}{'>' if i == n else ' '} {lines[i-1]}" for i in range(lo, hi + 1))
    return head + f"Source code of {c['path']} at the change head, lines {lo}-{hi} (the cited line is marked >):\n{body}\n"


def one(c, case, env, cwd):
    cmd = ["claude", "-p", "--model", MODEL, "--system-prompt", SYSTEM, "--tools", "", "--setting-sources", "", "--strict-mcp-config",
           "--disable-slash-commands", "--no-session-persistence", "--restricted", "--settings", SETTINGS, "--output-format", "json"]
    err = ""
    for _ in (1, 2):
        t0 = time.time()
        p = subprocess.run(cmd, input=state(c, case), capture_output=True, text=True, env=env, cwd=cwd, timeout=300)
        try:
            r = json.loads(p.stdout)
            txt = str(r.get("result", "")).strip()
            if r.get("is_error") or not txt or txt[0] not in "01234":
                raise ValueError(txt[:80])
            return dict(behaves=int(txt[0]), raw=txt[:20], seconds=round(time.time() - t0, 2), cost=r.get("total_cost_usd"),
                        models=sorted((r.get("modelUsage") or {}).keys()), output_tokens=(r.get("usage") or {}).get("output_tokens"))
        except Exception as e:
            err = f"{type(e).__name__} {e} {p.stderr[-150:]}"
    return dict(error=err)


if __name__ == "__main__":
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    done = json.load(open(OUT)) if os.path.exists(OUT) else {}
    env = {k: v for k, v in os.environ.items() if k != "ANTHROPIC_API_KEY"}
    env["CLAUDE_CONFIG_DIR"] = os.path.expanduser("~/.claude-personal")
    cwd = tempfile.mkdtemp()
    todo = [(k.split(".")[0], c) for k, r in json.load(open(os.path.join(HERE, "three-phase", "candidates.json"))).items() for c in r["candidates"] if c["item_id"] not in done]
    for case, c in todo[:limit]:
        done[c["item_id"]] = one(c, case, env, cwd)
        json.dump(done, open(OUT, "w"), indent=1)
        print(c["item_id"], done[c["item_id"]], flush=True)
    print("scored", len(done), "errors", sum("error" in v for v in done.values()), "cost", round(sum(v.get("cost") or 0 for v in done.values()), 4))
