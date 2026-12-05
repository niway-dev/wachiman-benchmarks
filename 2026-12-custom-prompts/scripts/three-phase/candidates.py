#!/usr/bin/env python3
"""Phase 1 candidates of the three-phase pipeline: the findings of each existing C-dev-isolated run on the hard cases,
as already split into the pool. judging/pool-key.tsv gives only the item ids of a (case, arm, repeat);
judging/pool.tsv gives file, line, severity and text. Writes three-phase/candidates.json:
{"<case>.<rN>": {"cost_phase1": usd, "candidates": [{item_id, file, line, severity, text}]}}.
Checks that every candidate has a blind verdict."""
import csv, glob, json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..", "..")))
J = os.path.join(HERE, "judging")
CASES = ["ao-9055", "t3-git-timeout", "t3-detach-session"]
REPEATS = ["r1", "r2", "r3"]


# The scratch checkouts built by build-hard.sh: <WORK>/<case>/A holds the change as one commit at head.
WORK = os.environ.get("HARD_WORK", "/tmp/claude-1000/-home-cristian-Documents-Workspace-Personal-wachiman-workspace/01f0e53e-e4f2-41da-9632-0d758a70c420/scratchpad/hard/work")


def resolve_path(file, files, changed=()):
    """A finding may cite a bare file name: use the unique tracked path that ends with it, ignoring vendored .repos;
    when several remain, the unique one the change touches."""
    if file in files:
        return file
    hits = [f for f in files if (f == file or f.endswith("/" + file)) and not f.startswith(".repos/")]
    if len(hits) > 1:
        hits = [f for f in hits if f in changed]
    return hits[0] if len(hits) == 1 else file


def resolve_line(line, text, file):
    """The pool's line column, else the first number of a `<file>:<line>` or `<file>:~<line>-<line>` mention in the text, else 0."""
    if str(line).isdigit():
        return int(line)
    m = re.search(re.escape(os.path.basename(file)) + r":~?(\d+)", text)
    return int(m.group(1)) if m else 0


def tsv(path):
    with open(path, newline="") as f:
        return list(csv.DictReader(f, delimiter="\t"))


def run_costs(arm):
    """usd per (case, repeat) from runs/costs.tsv; the first repeat carries no suffix there."""
    out = {}
    for line in open(os.path.join(HERE, "runs", "costs.tsv")):
        c = line.rstrip("\n").split("\t")
        if len(c) < 3 or c[0] not in CASES:
            continue
        name, _, rep = c[1].partition(".")
        if name == arm:
            out[(c[0], rep or "r1")] = float(c[2])
    return out


def build(arm="C-dev-isolated"):
    pool = {r["item_id"]: r for r in tsv(os.path.join(J, "pool.tsv"))}
    runs = {}
    for k in tsv(os.path.join(J, "pool-key.tsv")):
        if k["arm"] == arm and k["case"] in CASES:
            runs.setdefault((k["case"], k["repeat"]), []).append(k["item_id"])
    costs = run_costs(arm)
    out = {}
    for case in CASES:
        files = subprocess.run(["git", "-C", f"{WORK}/{case}/A", "ls-files"], capture_output=True, text=True, check=True).stdout.split("\n")
        changed = subprocess.run(["git", "-C", f"{WORK}/{case}/A", "diff", "--name-only", "HEAD~1", "HEAD"], capture_output=True, text=True, check=True).stdout.split("\n")
        for rep in REPEATS:
            ids = sorted(runs.get((case, rep), []))
            out[f"{case}.{rep}"] = {
                "cost_phase1": costs[(case, rep)],
                "candidates": [
                    {"item_id": i, "file": pool[i]["file"], "path": resolve_path(pool[i]["file"], files, changed),
                     "line_n": resolve_line(pool[i]["line"], pool[i]["text"], pool[i]["file"]), "line": pool[i]["line"], "severity": pool[i]["severity_as_reported"], "text": pool[i]["text"]}
                    for i in ids
                ],
            }
    return out


if __name__ == "__main__":
    data = build()
    judged = {r["item_id"] for p in glob.glob(os.path.join(J, "verdicts-*.tsv")) for r in tsv(p)}
    missing = [c["item_id"] for r in data.values() for c in r["candidates"] if c["item_id"] not in judged]
    if missing:
        sys.exit(f"candidates without a verdict: {missing}")
    os.makedirs(os.path.join(HERE, "three-phase"), exist_ok=True)
    json.dump(data, open(os.path.join(HERE, "three-phase", "candidates.json"), "w"), indent=1)
    print({k: len(v["candidates"]) for k, v in data.items()}, "total", sum(len(v["candidates"]) for v in data.values()))
