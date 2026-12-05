"""Side effects of the one-command rerun: sources, scratch repos, arm runs, the scripted judge, run metadata.
Everything that costs money goes through run_arm() and judge_items(); each returns the USD it spent."""
import csv, datetime, json, os, shlex, shutil, subprocess, sys

import bench_lib as L

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..")))
SCRIPTS = os.path.join(HERE, "scripts")
MODEL = "claude-sonnet-5-5"
EFFORT = "high"
DEMO_SHOP_URL = "https://github.com/niway-dev/wachiman-demo-shop.git"


def log(msg):
    print(msg, file=sys.stderr, flush=True)


def bench_tmp(env=None):
    env = os.environ if env is None else env
    d = env.get("BENCH_TMPDIR") or os.path.join(env.get("HOME", os.path.expanduser("~")), ".cache", "wachiman-bench-tmp")
    os.makedirs(d, exist_ok=True)
    return d


def git(*args, cwd=None, check=True):
    return subprocess.run(["git", *args], cwd=cwd, check=check, capture_output=True, text=True)


def hard_cases():
    with open(os.path.join(HERE, "hard-cases.tsv")) as f:
        return {r["id"]: r for r in csv.DictReader(f, delimiter="\t")}


# ---- sources -------------------------------------------------------------------------------------------------------

def _full_clone(url, dest):
    """Clone or refresh a FULL clone. A blob-less clone once produced invalid runs, so a partial one is refused."""
    if os.path.isdir(os.path.join(dest, ".git")):
        if git("config", "--get", "remote.origin.partialclonefilter", cwd=dest, check=False).stdout.strip():
            raise SystemExit(f"{dest} is a partial clone; delete it so a full one is fetched")
        log(f"fetch {dest}")
        git("fetch", "-q", "--tags", "origin", cwd=dest)
    else:
        log(f"clone {url} -> {dest} (full)")
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        subprocess.run(["git", "clone", "-q", "--no-hardlinks", url, dest], check=True)


def ensure_commit(repo, sha):
    if git("cat-file", "-e", f"{sha}^{{commit}}", cwd=repo, check=False).returncode == 0:
        return
    log(f"fetch {sha[:10]} into {repo}")
    git("fetch", "-q", "origin", sha, cwd=repo)
    git("cat-file", "-e", f"{sha}^{{commit}}", cwd=repo)


def ensure_sources(work, cases, env=None):
    """Returns {'DEMO_SHOP': path or None, hard source path per case id}."""
    env = os.environ if env is None else env
    src = os.path.join(work, "src")
    out = {"DEMO_SHOP": None, "hard": {}}
    if any(c in L.DEMO_CASES for c in cases):
        dest = os.path.join(src, "demo-shop")
        _full_clone(env.get("DEMO_SHOP_URL", DEMO_SHOP_URL), dest)
        if git("rev-parse", "--verify", "-q", "origin/scenarios", cwd=dest, check=False).returncode != 0:
            raise SystemExit("origin/scenarios is missing from the demo-shop clone")
        out["DEMO_SHOP"] = dest
    hard = hard_cases()
    for c in cases:
        if c in L.DEMO_CASES:
            continue
        row = hard[c]
        name = row["source_repo"].split("/")[-1]
        dest = os.path.join(src, name)
        if dest not in out["hard"].values():
            _full_clone(f"https://github.com/{row['source_repo']}.git", dest)
        ensure_commit(dest, row["base"])
        ensure_commit(dest, row["head"])
        out["hard"][c] = dest
    return out


def build_case(case, sources, work_label):
    """Scratch repos A, B-dev, B-std for one case under <work>/<label>/<case>."""
    if os.path.exists(os.path.join(work_label, case, "base-A.sha")) and os.path.isdir(os.path.join(work_label, case, "A", ".git")):
        return
    os.makedirs(work_label, exist_ok=True)
    env = dict(os.environ, TMPDIR=bench_tmp())
    if case in L.DEMO_CASES:
        env["DEMO_SHOP"] = sources["DEMO_SHOP"]
        cmd = [os.path.join(SCRIPTS, "build-repos.sh"), case, work_label]
    else:
        cmd = [os.path.join(SCRIPTS, "build-hard.sh"), case, sources["hard"][case], work_label]
    r = subprocess.run(cmd, env=env, capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"building {case} failed:\n{r.stderr[-800:]}")


# ---- runs ----------------------------------------------------------------------------------------------------------

def read_costs(path):
    if not os.path.exists(path):
        return []
    with open(path) as f:
        return [r for r in csv.reader(f, delimiter="\t") if r]


def spent(runs_dir):
    """Run spend plus judge spend of one label."""
    total = 0.0
    for p in ("costs.tsv", "judge-costs.tsv"):
        for r in read_costs(os.path.join(runs_dir, p)):
            try:
                total += float(r[2] if p == "costs.tsv" else r[1])
            except (ValueError, IndexError):
                pass
    return total


def run_done(runs_dir, case, tag):
    return any(r[0] == case and r[1] == tag and r[2] != "CAPTURE_FAILED" and "rc=0" in r[5:]
               for r in read_costs(os.path.join(runs_dir, "costs.tsv"))) and \
        os.path.exists(os.path.join(runs_dir, case, f"{tag}.json"))


def run_arm(case, arm, rep, work_label, runs_dir, wachiman_cmd):
    tag = arm + (f".{rep}" if rep else "")
    env = dict(os.environ, RUNS_DIR=runs_dir, WACHIMAN_CMD=wachiman_cmd, BENCH_TMPDIR=bench_tmp())
    r = subprocess.run([os.path.join(SCRIPTS, "run-arm.sh"), case, arm, work_label] + ([rep] if rep else []),
                       env=env, capture_output=True, text=True)
    log((r.stdout or r.stderr).strip().splitlines()[-1] if (r.stdout or r.stderr).strip() else f"{case} {arm} no output")
    return tag


# ---- metadata ------------------------------------------------------------------------------------------------------

def engine_info(cmd):
    """Version from `<cmd> --version`, and the git commit of the checkout the command lives in, if any."""
    words = shlex.split(cmd)
    out = {"command": cmd, "version": None, "commit": None, "dirty": None}
    try:
        r = subprocess.run(words + ["--version"], capture_output=True, text=True, timeout=60)
        out["version"] = (r.stdout.strip() or r.stderr.strip()).splitlines()[0] if (r.stdout or r.stderr).strip() else None
    except (OSError, subprocess.SubprocessError):
        pass
    for w in words:
        path = shutil.which(w) or (w if os.path.exists(w) else None)
        if not path:
            continue
        d = os.path.dirname(os.path.realpath(path))
        top = git("rev-parse", "--show-toplevel", cwd=d, check=False)
        if top.returncode == 0:
            out["commit"] = git("rev-parse", "HEAD", cwd=top.stdout.strip()).stdout.strip()
            out["dirty"] = bool(git("status", "--porcelain", cwd=top.stdout.strip()).stdout.strip())
            break
    return out


def write_meta(runs_dir, args, info, spend):
    claude = subprocess.run(["claude", "--version"], capture_output=True, text=True).stdout.strip()
    meta = {"label": args.label, "date": datetime.date.today().isoformat(), "wachiman": info, "claude_code": claude,
            "model": MODEL, "effort": EFFORT, "arms": args.arms, "cases": args.cases, "repeats": args.repeats,
            "budget_usd": args.budget, "spend_usd": round(spend, 4)}
    with open(os.path.join(runs_dir, "meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
        f.write("\n")
    return meta


# ---- judge ---------------------------------------------------------------------------------------------------------

def claude_cmd():
    iso = ["--restricted", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
           "--settings", os.path.join(SCRIPTS, "c-isolated.settings.json"), "--tools", "Read,Grep,Glob,Bash",
           "--disallowedTools", "Read(//proc/**),Grep(//proc/**),Glob(//proc/**)",
           "--allowedTools", "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)"]
    return ["claude", "-p", "--output-format", "json", "--model", MODEL, "--effort", EFFORT, "--max-budget-usd", "2"] + iso


def load_key_table(case):
    path = os.path.join(HERE, "judging", "keys", f"{case}.tsv")
    if os.path.exists(path):
        with open(path) as f:
            return [(r["key_id"], r["description"]) for r in csv.DictReader(f, delimiter="\t")]
    return []


def demo_key_table(demo_shop, case):
    text = git("show", f"origin/scenarios:scenarios/{case}/key.yml", cwd=demo_shop).stdout
    spec = L.parse_key_yml(text)
    rows = []
    for e in spec["expected"]:
        lo, hi = e["lines"] or ("?", "?")
        rows.append(("key", f"{e['must_mention']} (file {e['file']}, lines {lo}-{hi})"))
    return spec, rows


def build_prompt(case, base, items, clusters, key_rows):
    with open(os.path.join(HERE, "prompts", "judge.md")) as f:
        rubric = f.read()
    parts = [rubric, "\n## This batch\n", f"Case: {case}. Base commit: {base}. The checkout is at the head of the change; "
             f"the change is `git diff {base}..HEAD`.\n"]
    if key_rows:
        parts.append("Known defects (the key; use only for `matches_known`, and answer with the id, never the description):\n" + "\n".join(f"- id `{k}`: {d}" for k, d in key_rows) + "\n")
    else:
        parts.append("Known defects: none listed for this case; `matches_known` is always `-`.\n")
    if clusters:
        parts.append("Clusters already used for this case (reuse the exact name when it is the same defect):\n"
                     + "\n".join(f"- {c}: {r[:160]}" for c, r in clusters) + "\n")
    else:
        parts.append("Clusters already used for this case: none.\n")
    parts.append("Findings to judge (JSON):\n" + json.dumps(items, indent=1) + "\n")
    return "\n".join(parts)


def judge_items(case, items, repo_dir, base, clusters, key_rows, env=None):
    """One `claude -p` call over `items` (list of dicts: item_id, file, line, severity_as_reported, text).
    Returns (verdict rows, missing ids, cost USD, raw answer)."""
    env = dict(os.environ if env is None else env)
    env.pop("ANTHROPIC_API_KEY", None)
    env.update(ANTHROPIC_DEFAULT_HAIKU_MODEL=MODEL, ANTHROPIC_SMALL_FAST_MODEL=MODEL, TMPDIR=bench_tmp(env),
               CLAUDE_CONFIG_DIR=env.get("BENCH_CLAUDE_CONFIG_DIR") or os.path.join(env.get("HOME", ""), ".claude-personal"))
    prompt = build_prompt(case, base, items, clusters, key_rows)
    r = subprocess.run(claude_cmd(), input=prompt, cwd=repo_dir, env=env, capture_output=True, text=True)
    cost, text = 0.0, ""
    try:
        doc = json.loads(r.stdout)
        cost = float(doc.get("total_cost_usd") or 0.0)
        text = doc.get("result") or ""
    except ValueError:
        log(f"judge output for {case} is not JSON: {(r.stdout or r.stderr)[:200]}")
    rows, missing = L.parse_judge_json(text, [i["item_id"] for i in items])
    L.normalize_matches(rows, [k for k, _ in key_rows])
    return rows, missing, cost, text


def write_verdicts(path, rows, append=True):
    new = not os.path.exists(path) or not append
    with open(path, "a" if append else "w") as f:
        if new:
            f.write("\t".join(L.COLUMNS) + "\n")
        for r in rows:
            f.write("\t".join(r[c] for c in L.COLUMNS) + "\n")
