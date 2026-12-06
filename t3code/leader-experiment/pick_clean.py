#!/usr/bin/env python3
"""Pick 5 clean (negative) t3code PRs with a fixed seed; writes cases-clean.json."""
import csv, io, json, random, re, subprocess
from pathlib import Path
BENCH = Path.home() / "Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks"
REPO = Path.home() / ".cache/wachiman-bench-tmp/repos/t3code"
SEED, N = 20261205, 5
def sh(*a, cwd=None):
    return subprocess.run(a, cwd=cwd, check=True, capture_output=True, text=True).stdout
rows = list(csv.DictReader(io.StringIO(sh("git", "show", "origin/main:2026-12-04-jev-router/cases.csv", cwd=BENCH))))
pool = [r for r in rows if r["label"] == "negative" and r["truncated"] == "false" and r["diff_status"] == "ok"
        and 80 <= int(r["additions"]) + int(r["deletions"]) <= 600]
random.Random(SEED).shuffle(pool)
TEST = re.compile(r"(\.test\.|\.spec\.|/test/|/tests/|__tests__|\.md$|\.json$|\.lock$)")
out = []
for r in pool:
    n = r["pr"]
    try:
        v = json.loads(sh("gh", "pr", "view", "-R", "pingdotgg/t3code", n, "--json", "title,body,files,state,mergeCommit"))
    except subprocess.CalledProcessError:
        continue
    files = [f["path"] for f in v["files"]]
    src = [f for f in files if re.search(r"\.(ts|tsx|js|jsx)$", f) and not TEST.search(f)]
    if v["state"] != "MERGED" or not v.get("mergeCommit") or not src:
        continue
    out.append({"id": f"clean-{n}", "pr": int(n), "lines": int(r["additions"]) + int(r["deletions"]),
                "title": v["title"], "description": v["body"], "files": files,
                "head": v["mergeCommit"]["oid"], "merged_at": r["merged_at"]})
    if len(out) == N:
        break
Path("cases-clean.json").write_text(json.dumps(out, indent=2, ensure_ascii=False))
for c in out: print(c["pr"], c["lines"], c["head"][:12], c["title"])
