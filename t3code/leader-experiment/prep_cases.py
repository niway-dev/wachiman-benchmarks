#!/usr/bin/env python3
"""Write cases-escaped.json (metadata only) and add parent shas to cases-clean.json."""
import csv, io, json, subprocess
from pathlib import Path
BENCH = Path.home() / "Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks"
REPO = Path.home() / ".cache/wachiman-bench-tmp/repos/t3code"
J = "t3code/judge-experiment"
def show(p): return subprocess.run(["git", "show", f"origin/main:{p}"], cwd=BENCH, check=True, capture_output=True, text=True).stdout
ids = [r["id"] for r in csv.DictReader(io.StringIO(show(f"{J}/cases-new.tsv")), delimiter="\t")]
esc = []
for i in ids:
    run = json.loads(show(f"{J}/runs/baseline/{i}.json"))  # only change + coverage.expected are used
    ch = run["change"]
    esc.append({"id": i, "head": ch["head"]["sha"], "base": ch["base"]["sha"], "title": ch.get("title", ""),
                "description": ch.get("description") or "", "files": run.get("coverage", {}).get("expected", [])})
Path("cases-escaped.json").write_text(json.dumps(esc, indent=2, ensure_ascii=False))
cl = json.loads(Path("cases-clean.json").read_text())
for c in cl:
    c["base"] = subprocess.run(["git", "rev-parse", c["head"] + "^"], cwd=REPO, check=True, capture_output=True, text=True).stdout.strip()
Path("cases-clean.json").write_text(json.dumps(cl, indent=2, ensure_ascii=False))
print(len(esc), len(cl))
