#!/usr/bin/env python3
"""Write the provenance of a ReviewBench run to run-meta.json.

`review.sh` and `judge.sh` each call this once; the two sections land in one file next to the run's
reviews and scoring output. A score is only worth comparing with another run when it says which Wachiman
code produced the reviews (a version number such as 2.0.0-beta.4 names a tag, not the commit that ran), which
ReviewBench commit judged them, and exactly which golden files and converter were used.

usage:
  run_meta.py review <out.json> --rb <ReviewBench checkout> --label L --model M --effort E --budget USD
                                --queues N --profile P
  run_meta.py judge  <out.json> --rb <ReviewBench checkout> --golden <dir> --manifest <file> --findings <dir>
                                --judge-models <file> --provider P --model M --concurrency N

The Wachiman commit comes from WACHIMAN_GIT_SHA (40 hex characters) when set, else from the git checkout
that holds the `wachiman` executable on PATH (WACHIMAN_REPO names another checkout). When neither resolves,
this exits 2: a run without a commit is the ambiguity this file exists to remove.
Exit codes: 0 written, 2 a required fact could not be resolved.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
SHA = re.compile(r"^[0-9a-f]{40}$")
SCHEMA = 1


class Unresolved(Exception):
    pass


def sha256_file(path):
    h = hashlib.sha256()
    try:
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(1 << 20), b""):
                h.update(chunk)
    except OSError as e:
        raise Unresolved(f"cannot read {path}: {e.strerror}") from e
    return h.hexdigest()


def sha256_dir(path):
    """Hash of a directory of JSON files: sha256 over `<name>\\t<sha256 of file>\\n` lines in name order.
    Independent of file order on disk, of the directory's own name and of non-JSON files."""
    path = Path(path)
    if not path.is_dir():
        raise Unresolved(f"{path} is not a directory")
    names = sorted(p.name for p in path.iterdir() if p.is_file() and p.suffix == ".json")
    if not names:
        raise Unresolved(f"{path} holds no .json files")
    lines = "".join(f"{n}\t{sha256_file(path / n)}\n" for n in names)
    return {"sha256": hashlib.sha256(lines.encode("utf-8")).hexdigest(), "files": len(names)}


def git(repo, *args):
    try:
        out = subprocess.run(["git", "-C", str(repo), *args], capture_output=True, text=True, timeout=60)
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Unresolved(f"git failed in {repo}: {e}") from e
    if out.returncode != 0:
        raise Unresolved(f"git {' '.join(args)} failed in {repo}: {out.stderr.strip()[:200]}")
    return out.stdout.strip()


def checkout_identity(repo):
    sha = git(repo, "rev-parse", "HEAD")
    if not SHA.match(sha):
        raise Unresolved(f"{repo}: unexpected HEAD {sha!r}")
    return {"git_sha": sha, "git_dirty": bool(git(repo, "status", "--porcelain", "--untracked-files=no"))}


def wachiman_identity(env=None):
    env = os.environ if env is None else env
    exe = env.get("WACHIMAN_BIN") or shutil.which("wachiman", path=env.get("PATH"))
    if not exe:
        raise Unresolved("no `wachiman` executable on PATH")
    try:
        version = subprocess.run([exe, "--version"], capture_output=True, text=True, timeout=60).stdout.strip()
    except (OSError, subprocess.TimeoutExpired) as e:
        raise Unresolved(f"`{exe} --version` failed: {e}") from e
    pinned = env.get("WACHIMAN_GIT_SHA")
    if pinned:
        if not SHA.match(pinned):
            raise Unresolved("WACHIMAN_GIT_SHA must be 40 lowercase hex characters")
        ident = {"git_sha": pinned, "git_dirty": None, "git_sha_source": "WACHIMAN_GIT_SHA"}
    else:
        repo = env.get("WACHIMAN_REPO") or os.path.dirname(os.path.realpath(exe))
        try:
            ident = {**checkout_identity(repo), "git_sha_source": f"git checkout of {repo}"}
        except Unresolved as e:
            raise Unresolved(f"cannot tell which commit `{exe}` runs ({e}); set WACHIMAN_GIT_SHA or WACHIMAN_REPO") from e
    return {"version": version, **ident}


def now():
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def review_section(a, env=None):
    rb = Path(a.rb)
    return {"recorded_at": now(), "label": a.label, "wachiman": wachiman_identity(env),
            "reviewbench": checkout_identity(rb), "test_json_sha256": sha256_file(rb / "corpus/test/test.json"),
            "model": a.model, "effort": a.effort, "budget_usd": a.budget, "queues": a.queues, "profile": a.profile}


def judge_section(a):
    rb = Path(a.rb)
    return {"recorded_at": now(), "reviewbench": checkout_identity(rb),
            "golden_dir": {"path": str(Path(a.golden).resolve()), **sha256_dir(a.golden)},
            "test_json_sha256": sha256_file(rb / "corpus/test/test.json"),
            "manifest_sha256": sha256_file(a.manifest),
            "findings_dir": {"path": str(Path(a.findings).resolve()), **sha256_dir(a.findings)},
            "converter_sha256": sha256_file(HERE / "to_reviewbench.py"),
            "judge_models_sha256": sha256_file(a.judge_models),
            "provider": a.provider, "model": a.model, "concurrency": a.concurrency}


# What makes two recordings of a section "the same run". Timestamps, queue counts, concurrency and the
# dirty flag are not identity: a resume may legitimately change them.
IDENTITY = {
    "review": (("wachiman", "version"), ("wachiman", "git_sha"), ("reviewbench", "git_sha"), ("test_json_sha256",),
               ("model",), ("effort",), ("budget_usd",), ("profile",)),
    "judge": (("reviewbench", "git_sha"), ("golden_dir", "sha256"), ("findings_dir", "sha256"), ("converter_sha256",),
              ("judge_models_sha256",), ("provider",), ("model",), ("test_json_sha256",), ("manifest_sha256",)),
}


def identity(name, section):
    out = {}
    for path in IDENTITY[name]:
        v = section
        for k in path:
            v = v.get(k) if isinstance(v, dict) else None
        out[".".join(path)] = v
    return out


def merge_into(out, name, section):
    """Record `section` under `name`. A section already recorded for the same run is kept as it was (a resume
    must not rewrite where the run started); one recorded for a different run is never replaced."""
    out = Path(out)
    doc = {}
    if out.exists():
        try:
            doc = json.loads(out.read_text(encoding="utf-8"))
        except ValueError as e:
            raise Unresolved(f"{out} is not valid JSON: {e}") from e
        if not isinstance(doc, dict):
            raise Unresolved(f"{out} is not a JSON object")
    old = doc.get(name)
    if isinstance(old, dict):
        was, now_ = identity(name, old), identity(name, section)
        if was == now_:
            return
        diff = ", ".join(sorted(k for k in was if was[k] != now_[k]))
        raise Unresolved(f"{out} already records a different `{name}` run ({diff} differ); "
                         f"use a new run directory or remove the `{name}` section on purpose")
    doc["schema"] = SCHEMA
    doc[name] = section
    out.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=out.parent, prefix=".run-meta-")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(doc, indent=1) + "\n")
    os.replace(tmp, out)


def main(argv=None, env=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    sub = ap.add_subparsers(dest="kind", required=True)
    for kind in ("review", "judge"):
        p = sub.add_parser(kind)
        p.add_argument("out")
        p.add_argument("--rb", required=True)
        p.add_argument("--model", required=True)
    r = sub.choices["review"]
    for flag in ("label", "effort", "budget", "queues", "profile"):
        r.add_argument(f"--{flag}", required=True)
    j = sub.choices["judge"]
    for flag in ("golden", "manifest", "findings", "judge_models", "provider", "concurrency"):
        j.add_argument(f"--{flag.replace('_', '-')}", dest=flag, required=True)
    a = ap.parse_args(argv)
    try:
        section = review_section(a, env) if a.kind == "review" else judge_section(a)
        merge_into(a.out, a.kind, section)
    except Unresolved as e:
        print(f"run_meta: {e}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
