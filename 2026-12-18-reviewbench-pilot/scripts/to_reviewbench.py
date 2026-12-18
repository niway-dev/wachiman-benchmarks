#!/usr/bin/env python3
"""Convert `wachiman local --format json` results into ReviewBench candidate files.

Every finding becomes one candidate, because the GitHub Action posts every finding. The message is
the finding's title and body, as a reviewer reads it. Wachiman reports one line per finding, so
start_line and end_line are that line. Findings without a line (file-level) are anchored at line 1.
Never reads golden findings.

usage: python3 -I to_reviewbench.py <test.json> <reviews dir> <out dir> [agent name]
"""
import json
import sys
from pathlib import Path


def main():
    test, reviews, out = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
    agent = sys.argv[4] if len(sys.argv) > 4 else "wachiman"
    out.mkdir(parents=True, exist_ok=True)
    written, missing = 0, []
    for p in json.loads(test.read_text()):
        owner, repo = p["repo"].removeprefix("https://github.com/").split("/")
        src = reviews / f"{owner}_{repo}-{p['pr_number']}.json"
        if not src.exists() or src.stat().st_size == 0:
            missing.append(f"{owner}_{repo}#{p['pr_number']}")
            continue
        result = json.loads(src.read_text())
        findings = []
        for f in result.get("findings", []):
            line = f.get("line") or 1
            findings.append({"file": f["path"].lstrip("./") if f["path"].startswith("./") else f["path"],
                             "start_line": line, "end_line": line,
                             "message": f"{f['title']}\n\n{f['body']}", "producer": agent})
        doc = {"pr": {"repo": p["repo"], "pr_number": p["pr_number"], "base": p["base"], "head": p["head"]},
               "agent": agent, "findings": findings}
        (out / f"{owner}_{repo}_{p['pr_number']}.json").write_text(json.dumps(doc, indent=1))
        written += 1
    print(f"wrote {written} candidate files; missing: {missing or 'none'}")


if __name__ == "__main__":
    main()
