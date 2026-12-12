#!/usr/bin/env python3
"""Go callers precompute: for func, method and type declarations touched by a diff, list their references at head.
Usage: callers_go.py <probe-dir> <diff-file>
Uses `gopls references` (static references only). Same output format and caps as callers.ts:
25 references per symbol, about 250 lines total. Generic by construction: no case-specific rules.
Env: GOMODCACHE (shared, prefilled), GOCACHE (defaults to a private tmp dir), GOPROXY=off, GOTOOLCHAIN=local.
"""
import json, os, re, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
DECLS = HERE / "callers_go" / "decls-bin"
PER_SYMBOL, TOTAL_LINES = 25, 250
HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")


def parse_diff(text: str):
    out, cur, n, in_hunk = [], None, 0, False
    for line in text.split("\n"):
        if line.startswith("diff --git "):
            cur, in_hunk = None, False
            continue
        if not in_hunk and line.startswith("+++ "):
            p = line[4:].strip()
            cur = None if p == "/dev/null" else {"file": re.sub(r"^b/", "", p), "added": set(), "removed_at": set()}
            if cur:
                out.append(cur)
            continue
        m = HUNK.match(line)
        if m:
            n, in_hunk = int(m.group(1)), True
            continue
        if not cur or not in_hunk:
            continue
        if line.startswith("+"):
            cur["added"].add(n); n += 1
        elif line.startswith("-"):
            cur["removed_at"].add(n)
        elif line.startswith("\\"):
            pass
        else:
            n += 1
    return [c for c in out if c["file"].endswith(".go")]


def parse_decls(files):
    if not files:
        return {}
    r = subprocess.run([str(DECLS), *files], capture_output=True, text=True, timeout=120)
    return json.loads(r.stdout) if r.returncode == 0 and r.stdout.strip() else {}


def module_dir(probe: Path, f: Path) -> Path:
    d = f.parent
    while True:
        if (d / "go.mod").exists() or (d / "go.work").exists():
            return d
        if d == probe or d == d.parent:
            return probe
        d = d.parent


def enclosing(decls_by_file, f: str, line: int) -> str:
    for d in decls_by_file.get(f) or []:
        if d["start"] <= line <= d["end"]:
            return d["name"]
    return "<package>"


def main():
    probe, diff = Path(sys.argv[1]).resolve(), Path(sys.argv[2])
    env = dict(os.environ, GOPROXY="off", GOTOOLCHAIN="local", GOFLAGS=os.environ.get("GOFLAGS", ""))
    own_cache = None
    if "GOCACHE" not in os.environ:
        own_cache = tempfile.mkdtemp(prefix="gocache-callers-", dir=os.environ.get("TMPDIR"))
        env["GOCACHE"] = own_cache
    lines, seen, no_refs = [], set(), 0
    changes = parse_diff(diff.read_text())
    paths = {c["file"]: probe / c["file"] for c in changes if (probe / c["file"]).exists()}
    dmap = parse_decls([str(p) for p in paths.values()])
    cache = {str(p): dmap.get(str(p)) or [] for p in paths.values()}
    for c in changes:
        abs_ = paths.get(c["file"])
        if not abs_:
            continue
        mine = {}
        for l in sorted(c["added"] | c["removed_at"]):
            for d in cache[str(abs_)]:
                if d["start"] <= l <= d["end"]:
                    mine[(d["line"], d["col"])] = d
                    break
        for d in sorted(mine.values(), key=lambda d: d["line"]):
            label = f"{d['name']} ({c['file']}:{d['line']})"
            if label in seen:
                continue
            seen.add(label)
            if len(lines) > TOTAL_LINES:
                break
            lines.append(label)
            try:
                r = subprocess.run(["gopls", "references", f"{abs_}:{d['line']}:{d['col']}"], cwd=module_dir(probe, abs_), env=env,
                                   capture_output=True, text=True, timeout=300)
            except Exception as e:
                lines.append(f"  (gopls failed: {str(e)[:80]})")
                continue
            if r.returncode != 0:
                lines.append(f"  (gopls references failed: {(r.stderr or '').strip()[-80:]})")
                continue
            refs = {}
            for ln in r.stdout.splitlines():
                m = re.match(r"^(.*?):(\d+):(\d+)(?:-\d+)?$", ln.strip())
                if not m:
                    continue
                f, line = m.group(1), int(m.group(2))
                if "/pkg/mod/" in f or (f == str(abs_) and line == d["line"]):
                    continue
                refs[(f, line)] = None
            refs = sorted(refs)
            if not refs:
                lines.append("  (no references found)")
            for f, line in refs[:PER_SYMBOL]:
                if f not in cache:
                    cache.update({f: (parse_decls([f]).get(f) or [])} if f.endswith(".go") else {f: []})
                lines.append(f"  ← {os.path.relpath(f, probe)}:{line} in {enclosing(cache, f, line)}")
            if len(refs) > PER_SYMBOL:
                lines.append(f"  … {len(refs) - PER_SYMBOL} more references cut (cap {PER_SYMBOL} per symbol)")
    if len(lines) > TOTAL_LINES:
        dropped = len(lines) - TOTAL_LINES
        lines = lines[:TOTAL_LINES] + [f"… {dropped} more lines cut (cap {TOTAL_LINES} lines total)"]
    if not lines:
        lines = ["(no Go declarations at head overlap the changed lines, or none are Go files)"]
    print("\n".join(lines))
    if own_cache:
        import shutil; shutil.rmtree(own_cache, ignore_errors=True)


if __name__ == "__main__":
    main()
