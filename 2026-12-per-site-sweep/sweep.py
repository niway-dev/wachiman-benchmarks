#!/usr/bin/env python3
"""Per-site sweep: one model call per enumerated site, each returning a verdict.

Usage: sweep.py CASES_DIR OUT_DIR [--model M] [--jobs N] [--only ID,ID]

Each case is a JSON file with: id, repo_dir, commit, rule, sites[] where a site is
{file, line, start_line, end_line, function}. The code shown to the model is read
with `git show <commit>:<file>`, so no checkout is touched. One `claude -p` call per
site, with no tools, so the model sees only the rule, the path and the function.
Results: OUT_DIR/<case>/<n>.json (raw CLI output) and OUT_DIR/results.tsv.
"""
import argparse, json, os, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor

PROMPT = """You check one rule at one place in a codebase.

Rule: {rule}

File: {file}
Enclosing function `{function}` (lines {start}-{end}, numbered):

```
{code}
```

Decide whether this function follows the rule. Judge only this function as shown.
If following the rule depends on code you cannot see, answer cannot_tell.
Reply with one JSON object and nothing else:
{{"verdict": "holds" | "violated" | "cannot_tell", "line": <line number of the violation or null>, "reason": "<one sentence>"}}"""


def file_lines(repo, commit, path, cache={}):
    key = (repo, commit, path)
    if key not in cache:
        out = subprocess.run(["git", "-C", repo, "show", f"{commit}:{path}"],
                             capture_output=True, text=True, check=True).stdout
        cache[key] = out.splitlines()
    return cache[key]


def build(case, site):
    lines = file_lines(case["repo_dir"], case["commit"], site["file"])
    s, e = site["start_line"], site["end_line"]
    code = "\n".join(f"{n:>5}  {lines[n - 1]}" for n in range(s, min(e, len(lines)) + 1))
    return PROMPT.format(rule=case["rule"], file=site["file"], function=site.get("function", "?"),
                         start=s, end=e, code=code)


def call(model, prompt):
    # Subscription only: drop any API key, and the nested-session markers that make
    # a child `claude -p` report "Not logged in" when this runs inside Claude Code.
    env = {k: v for k, v in os.environ.items()
           if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")}
    t0 = time.time()
    p = subprocess.run(["claude", "-p", "--model", model, "--output-format", "json",
                        "--tools", "", "--strict-mcp-config", "--setting-sources", "",
                        "--system-prompt", "You are a careful code reviewer."],
                       input=prompt, capture_output=True, text=True, env=env,
                       cwd=os.environ.get("TMPDIR", "/tmp"))
    wall = time.time() - t0
    try:
        raw = json.loads(p.stdout)
    except json.JSONDecodeError:
        raw = {"is_error": True, "result": p.stdout + p.stderr}
    raw["_wall_s"] = round(wall, 1)
    return raw


def parse(raw):
    text = (raw.get("result") or "").strip()
    a, b = text.find("{"), text.rfind("}")
    try:
        v = json.loads(text[a:b + 1])
        return v.get("verdict", "?"), v.get("line"), (v.get("reason") or "").replace("\t", " ").replace("\n", " ")
    except Exception:
        return "parse_error", None, text[:200].replace("\t", " ").replace("\n", " ")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("cases_dir"); ap.add_argument("out_dir")
    ap.add_argument("--model", default="claude-sonnet-5-5")
    ap.add_argument("--jobs", type=int, default=6)
    ap.add_argument("--only", default="")
    a = ap.parse_args()
    only = set(filter(None, a.only.split(",")))
    jobs = []
    for name in sorted(os.listdir(a.cases_dir)):
        if not name.endswith(".json"):
            continue
        case = json.load(open(os.path.join(a.cases_dir, name)))
        if only and case["id"] not in only:
            continue
        for i, site in enumerate(case["sites"]):
            jobs.append((case, i, site))
    print(f"{len(jobs)} sites", file=sys.stderr)

    def run(job):
        case, i, site = job
        d = os.path.join(a.out_dir, case["id"]); os.makedirs(d, exist_ok=True)
        f = os.path.join(d, f"{i:03d}.json")
        if os.path.exists(f):
            raw = json.load(open(f))
        else:
            raw = call(a.model, build(case, site)); raw["_site"] = site
            json.dump(raw, open(f, "w"), indent=1)
        verdict, line, reason = parse(raw)
        decs = case["decisive"] if isinstance(case["decisive"], list) else [dict(case["decisive"], id="decisive")]
        hit = [d["id"] for d in decs
               if site["file"] == d["file"] and site["start_line"] <= d["line"] <= site["end_line"]]
        fn = " ".join(site.get("function", "").split())
        return [case["id"], str(i), site["file"], str(site["line"]), fn,
                ",".join(hit), verdict, str(line), f'{raw.get("total_cost_usd", 0):.4f}',
                str(raw.get("_wall_s", "")), reason]

    with ThreadPoolExecutor(a.jobs) as ex:
        rows = list(ex.map(run, jobs))
    with open(os.path.join(a.out_dir, "results.tsv"), "w") as out:
        out.write("case\tn\tfile\tline\tfunction\tdecisive\tverdict\tvline\tcost_usd\twall_s\treason\n")
        for r in rows:
            out.write("\t".join(r) + "\n")


if __name__ == "__main__":
    main()
