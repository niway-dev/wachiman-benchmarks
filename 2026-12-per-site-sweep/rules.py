#!/usr/bin/env python3
"""Step 2 of the per-site sweep: a model writes the rules from the pull request alone.

Usage: rules.py SWEEP_DIR [--model M] [--jobs N]

Reads SWEEP_DIR/diffs/<id>.{diff,json} and SWEEP_DIR/trees/<id>/ (the PR head).
Phase A: one `claude -p` per distinct diff, with read-only tools inside the head tree,
writes up to 3 rules and a search pattern for each. It never sees the fix or the
defect. Phase B: each pattern is run with `git grep -E` on the head commit, each hit
becomes its enclosing function (enclosing.cjs), at most PER_RULE sites per rule
(seeded sample), and one case file per (diff, rule) goes to SWEEP_DIR/cases2/ for
sweep.py. Defects that share a diff are scored against the same rules.
"""
import argparse, hashlib, json, os, random, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
PER_RULE = 15
# Decisive line at the head the diff was taken from, where it differs from the case file.
DECISIVE_AT_HEAD = {
    "122-control-bar-shown-after-take-stopped": 541,
    "80-cancelled-countdown-no-app-activate": 458,
    "86-renderer-crash-in-countdown-leaves-app-hidden": 661,
}

PROMPT = """You are preparing a consistency check for a pull request. The current directory is the
repository at the pull request's head. The pull request's diff (tests excluded) is below.

Your job is to write rules, not to review. A rule says what every place of one kind must do,
learned from how the existing code already does that job. Work like this:
1. For each new or changed function, handler, branch, query or call in the diff, find the
   existing places in the repository that do the same job (sibling handlers, other paths of the
   same flow, other queries over the same table, other callers of the same API). Use Grep, Glob
   and Read.
2. Note what those siblings consistently do that a place of that kind must do: a call they all
   make, a check they all perform, a state they all clear, a case they all cover.
3. Write at most 3 rules, the ones most likely to be broken somewhere by this change. Each rule
   is one sentence of the form "Every <kind of place> must <do something>", checkable by reading
   one function. Do not name a specific function as buggy and do not say where a violation is.
4. For each rule give a POSIX extended regular expression for `git grep -E` that lists every
   place of that kind in the repository (the changed ones and their siblings), without being so
   broad that it matches hundreds of lines. Optionally restrict it to a path glob.

Reply with only a JSON array, no prose:
[{{"rule": "...", "pattern": "...", "path_glob": "<glob or empty>", "evidence": "<which siblings show it, one line>"}}]

Diff:
```diff
{diff}
```"""


def claude(model, prompt, cwd, tools):
    env = {k: v for k, v in os.environ.items()
           if k not in ("ANTHROPIC_API_KEY", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT")}
    p = subprocess.run(["claude", "-p", "--model", model, "--output-format", "json",
                        "--tools", tools, "--allowedTools", tools, "--max-turns", "40",
                        "--strict-mcp-config", "--setting-sources", "",
                        "--system-prompt", "You are a careful code reviewer."],
                       input=prompt, capture_output=True, text=True, env=env, cwd=cwd)
    try:
        return json.loads(p.stdout)
    except json.JSONDecodeError:
        return {"is_error": True, "result": p.stdout + p.stderr}


def parse_rules(raw):
    t = raw.get("result") or ""
    a, b = t.find("["), t.rfind("]")
    try:
        return json.loads(t[a:b + 1])[:3]
    except Exception:
        return []


def enumerate_sites(repo, head, pattern, glob):
    paths = [glob] if glob else ["."]
    cmd = ["git", "-C", repo, "grep", "-n", "-E", "-I", pattern, head, "--", *paths,
           ":(exclude)*test*", ":(exclude)*.md", ":(exclude)*lock*"]
    out = subprocess.run(cmd, capture_output=True, text=True).stdout
    hits = {}
    for ln in out.splitlines():
        try:
            _, f, n, _ = ln.split(":", 3)
        except ValueError:
            continue
        if f.endswith((".ts", ".tsx", ".js", ".jsx", ".mts", ".cts")):
            hits.setdefault(f, []).append(int(n))
    sites, seen = [], set()
    for f, lines in sorted(hits.items()):
        src = subprocess.run(["git", "-C", repo, "show", f"{head}:{f}"], capture_output=True, text=True).stdout
        res = subprocess.run(["node", os.path.join(HERE, "enclosing.cjs"), f, *map(str, lines)],
                             input=src, capture_output=True, text=True).stdout
        for row in res.splitlines():
            s = json.loads(row)
            key = (f, s["start_line"], s["end_line"])
            if key in seen:
                continue
            seen.add(key)
            sites.append({"file": f, **s})
    return sites


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("sweep_dir")
    ap.add_argument("--model", default="claude-sonnet-5-5")
    ap.add_argument("--jobs", type=int, default=6)
    a = ap.parse_args()
    D = a.sweep_dir
    metas = {}
    for f in sorted(os.listdir(os.path.join(D, "diffs"))):
        if f.endswith(".json"):
            m = json.load(open(os.path.join(D, "diffs", f)))
            metas[m["id"]] = m
    # Group defects by identical diff.
    groups = {}
    for i, m in metas.items():
        h = hashlib.sha1(open(os.path.join(D, "diffs", i + ".diff"), "rb").read()).hexdigest()[:10]
        groups.setdefault(h, []).append(i)
    os.makedirs(os.path.join(D, "rules"), exist_ok=True)

    def write_rules(item):
        h, ids = item
        out = os.path.join(D, "rules", f"{h}.json")
        if os.path.exists(out):
            return h, json.load(open(out))
        first = ids[0]
        diff = open(os.path.join(D, "diffs", first + ".diff")).read()
        raw = claude(a.model, PROMPT.format(diff=diff), os.path.join(D, "trees", first), "Read,Grep,Glob")
        raw["_ids"] = ids
        json.dump(raw, open(out, "w"), indent=1)
        return h, raw

    with ThreadPoolExecutor(a.jobs) as ex:
        written = dict(ex.map(write_rules, groups.items()))

    os.makedirs(os.path.join(D, "cases2"), exist_ok=True)
    summary = []
    for h, ids in groups.items():
        raw = written[h]
        rules = parse_rules(raw)
        m = metas[ids[0]]
        decisives = []
        for i in ids:
            c = json.load(open(os.path.join(D, "cases", i + ".json")))
            decisives.append({"id": i, "file": c["decisive"]["file"],
                              "line": DECISIVE_AT_HEAD.get(i, c["decisive"]["line"])})
        for k, r in enumerate(rules):
            all_sites = enumerate_sites(m["repo_dir"], m["head"], r.get("pattern", ""), r.get("path_glob", ""))
            sites = all_sites
            if len(sites) > PER_RULE:
                sites = random.Random(f"{h}-{k}").sample(all_sites, PER_RULE)
            inside = lambda ss, d: any(s["file"] == d["file"] and s["start_line"] <= d["line"] <= s["end_line"] for s in ss)
            case = {"id": f"{h}-r{k}", "group": ids, "repo_dir": m["repo_dir"], "commit": m["head"],
                    "rule": r.get("rule", ""), "pattern": r.get("pattern", ""), "path_glob": r.get("path_glob", ""),
                    "evidence": r.get("evidence", ""), "enumerated_count": len(all_sites),
                    "decisive": decisives, "sites": sites}
            json.dump(case, open(os.path.join(D, "cases2", case["id"] + ".json"), "w"), indent=1)
            summary.append([h, ",".join(ids), str(k), str(len(all_sites)), str(len(sites)),
                            ",".join(d["id"] for d in decisives if inside(all_sites, d)) or "-",
                            ",".join(d["id"] for d in decisives if inside(sites, d)) or "-",
                            f'{raw.get("total_cost_usd", 0):.3f}', r.get("rule", "")])
        if not rules:
            summary.append([h, ",".join(ids), "-", "0", "0", "-", "-", f'{raw.get("total_cost_usd", 0):.3f}',
                            "NO RULES: " + (raw.get("result") or "")[:200].replace("\n", " ")])
    with open(os.path.join(D, "rules_summary.tsv"), "w") as f:
        f.write("group\tids\trule\tenumerated\tkept\tdecisive_in_enumeration\tdecisive_in_sample\twriter_cost\trule_text\n")
        for row in summary:
            f.write("\t".join(row) + "\n")


if __name__ == "__main__":
    main()
