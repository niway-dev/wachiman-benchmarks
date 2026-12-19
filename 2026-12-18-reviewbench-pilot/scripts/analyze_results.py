#!/usr/bin/env python3
"""Rebuild a ReviewBench recall breakdown from the golden records the judge scored, and check it.

ReviewBench's `results.details.json` stores `covered_golden_indices` and `matched_golden_index` as
zero-based positions in each PR's `golden/<pr_key>.json` list (the `--golden` directory given to
`judge.sh`). Resolving them against any other list (for example the corpus findings file, which omits
records the golden file holds) shifts every attribution. This script joins them only against the
`--golden` directory, by `pr_key`, and refuses to print a breakdown until the join reconciles with
`results.json` exactly.

Checks, for every PR in `results.json["per_pr"]` (all are collected, then the script exits 1):
  - the PR set is the same in `per_pr`, `results.details.json`, the golden directory, and, when given,
    the converted findings directory and the corpus file;
  - `eval_config.golden_hash` equals the hash ReviewBench computes over the supplied golden files;
  - every `matched_golden_index` and `covered_golden_indices` entry is in bounds, and the golden record
    it names has the `tp_fp`, severity and category the details repeat for it;
  - `candidate_count` equals the details candidates, and the findings file when given;
  - every integer count of `metrics.overall`, `by_severity` and `by_category` is rebuilt from the golden
    records and the details and equals the recorded one; the micro totals equal the sums.

Exit codes: 0 reconciled, 1 reconciliation mismatch, 2 unreadable or unsupported input.
Reads only files it is given, caps their size, never builds a path from a model or a PR comment, and
runs in time linear in the input.

usage: python3 -I analyze_results.py --results results.json --golden <ReviewBench>/golden
           [--details results.details.json] [--findings <findings dir>] [--corpus <test.json>]
           [--annotations annotations.json] [--json breakdown.json]
"""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

MAX_FILE_BYTES = 256 * 1024 * 1024  # results, details, corpus, findings, annotations
MAX_GOLDEN_BYTES = 16 * 1024 * 1024  # one golden/<pr_key>.json
MAX_ERRORS_SHOWN = 100
PR_KEY = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$")
INT_FIELDS = (
    "candidate_count", "golden_tp_count", "matched_count", "matched_tp_count", "unmatched_count",
    "unmatched_tp_count", "unmatched_fp_count", "golden_covered_count", "novel_tp_count",
)
STATUSES = {"matched_tp": ("matched", "tp"), "matched_fp": ("matched", "fp"),
            "novel_tp": ("novel", "tp"), "novel_fp": ("novel", "fp")}
BREAKDOWN_KEYS = ("severity", "category", "context_required", "scope", "difficulty")
ANNOTATION_LABELS = ("alternate-anchor", "duplicate-trigger", "disputed-golden")
SEVERITY_ORDER = {"high": 0, "medium": 1, "low": 2}


class InputError(Exception):
    """The input cannot be read or is not a shape this script supports (exit 2)."""


def read_text_bounded(path, what, limit):
    """Read at most `limit` bytes and decode them as UTF-8 without touching newlines (the golden hash is
    taken over the text as ReviewBench reads it, so CRLF must survive). Never allocates more than limit + 1."""
    path = Path(path)
    try:
        with open(path, "rb") as f:
            data = f.read(limit + 1)
    except OSError as e:
        raise InputError(f"{what}: cannot read {path}: {e.strerror}") from e
    if len(data) > limit:
        raise InputError(f"{what}: {path} is larger than {limit} bytes")
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError as e:
        raise InputError(f"{what}: {path} is not valid UTF-8: {e.reason}") from e


def read_json(path, what, limit=MAX_FILE_BYTES):
    text = read_text_bounded(path, what, limit)
    try:
        return json.loads(text)
    except ValueError as e:
        raise InputError(f"{what}: {path} is not valid JSON: {e}") from e


def safe_key(key, what):
    if not isinstance(key, str) or not PR_KEY.match(key) or ".." in key:
        raise InputError(f"{what}: unsafe or malformed pr_key {key!r}")
    return key


def is_int(v):
    return isinstance(v, int) and not isinstance(v, bool)


def empty_counts():
    return {f: 0 for f in INT_FIELDS}


def rebuild_all(golden, covered, matched, novel):
    """Every integer field of the ReviewBench MetricSets of one PR, in one pass over the golden records,
    the matches and the novel findings: {"overall": counts, "by_severity": {name: counts}, "by_category": ...}.

    golden: list of golden records. covered: set of golden indices. matched: {candidate: golden index}.
    novel: {candidate: (tp_fp, severity, category)}. A stratum exists when a golden record or an unmatched
    candidate has that value, as in the scorer; a matched candidate belongs to its golden record's strata.
    """
    out = {"overall": empty_counts(), "by_severity": {}, "by_category": {}}

    def strata(sev, cat):
        return (out["overall"], out["by_severity"].setdefault(sev, empty_counts()),
                out["by_category"].setdefault(cat, empty_counts()))

    for i, g in enumerate(golden):
        for c in strata(g["severity"], g["category"]):
            if g["tp_fp"] == "tp":
                c["golden_tp_count"] += 1
                c["golden_covered_count"] += i in covered
    for gi in matched.values():
        g = golden[gi]
        for c in strata(g["severity"], g["category"]):
            c["matched_count"] += 1
            c["candidate_count"] += 1
            c["matched_tp_count"] += g["tp_fp"] == "tp"
    for tp_fp, sev, cat in novel.values():
        for c in strata(sev, cat):
            c["candidate_count"] += 1
            c["unmatched_count"] += 1
            c["unmatched_tp_count" if tp_fp == "tp" else "unmatched_fp_count"] += 1
    for group in (out["overall"], *out["by_severity"].values(), *out["by_category"].values()):
        group["novel_tp_count"] = group["unmatched_tp_count"]
    return out


class Run:
    """Everything loaded and rebuilt for one run; `errors` holds every disagreement found."""

    def __init__(self):
        self.errors = []
        self.prs = {}  # pr_key -> {golden, covered, credits, candidates, rebuilt}

    def err(self, msg):
        self.errors.append(msg)


def golden_file(golden_dir, pr_key):
    path = Path(golden_dir) / f"{safe_key(pr_key, 'golden')}.json"
    if not path.is_file():
        return None, None
    raw = read_text_bounded(path, "golden", MAX_GOLDEN_BYTES)
    try:
        doc = json.loads(raw)
    except ValueError as e:
        raise InputError(f"golden: {path} is not valid JSON: {e}") from e
    return raw, doc


def expected_golden_hash(raws):
    """ReviewBench's eval_config.golden_hash: sha256 of the golden files' text, joined by newline,
    in sorted pr_key order."""
    text = "\n".join(raws[k] for k in sorted(raws))
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def check_golden_records(run, pr_key, doc):
    findings = doc.get("findings") if isinstance(doc, dict) else None
    if not isinstance(findings, list):
        run.err(f"{pr_key}: golden file has no `findings` list")
        return None
    if doc.get("pr_key") not in (None, pr_key):
        run.err(f"{pr_key}: golden file says pr_key {doc.get('pr_key')!r}")
    for i, g in enumerate(findings):
        if not (isinstance(g, dict) and g.get("tp_fp") in ("tp", "fp")
                and isinstance(g.get("severity"), str) and isinstance(g.get("category"), str)):
            run.err(f"{pr_key}: golden record G{i} lacks tp_fp, severity or category")
            return None
    return findings


def candidate_file_name(doc):
    pr = doc.get("pr") if isinstance(doc, dict) else None
    if not isinstance(pr, dict) or not isinstance(pr.get("repo"), str) or not is_int(pr.get("pr_number")):
        return None
    owner, _, repo = pr["repo"].removeprefix("https://github.com/").partition("/")
    name = f"{owner}_{repo}_{pr['pr_number']}.json"
    return name if PR_KEY.match(name[:-5]) else None


def rebuild_pr(run, pr_key, golden, detail, doc, findings_dir):
    """Join one PR's details against its golden list. Returns None when the join is not possible."""
    cands = detail.get("candidate_findings")
    if not isinstance(cands, list):
        run.err(f"{pr_key}: details has no `candidate_findings` list")
        return None
    n = len(golden)
    covered, credits, matched, novel, ok = set(), {}, {}, {}, True
    for ci, c in enumerate(cands):
        where = f"{pr_key} C{ci}"
        if not isinstance(c, dict) or c.get("status") not in STATUSES:
            run.err(f"{where}: unknown status {c.get('status') if isinstance(c, dict) else c!r}")
            ok = False
            continue
        kind, label = STATUSES[c["status"]]
        idxs = c.get("covered_golden_indices", [])
        if not isinstance(idxs, list):
            run.err(f"{where}: covered_golden_indices is not a list")
            ok = False
            idxs = []
        for gi in idxs:
            if not is_int(gi) or not 0 <= gi < n:
                run.err(f"{where}: covered_golden_indices has {gi!r}, outside the {n} records of golden/{pr_key}.json")
                ok = False
                continue
            covered.add(gi)
            credits.setdefault(gi, []).append(ci)
        if kind == "matched":
            gi = c.get("matched_golden_index")
            if not is_int(gi) or not 0 <= gi < n:
                run.err(f"{where}: matched_golden_index {gi!r} is outside the {n} records of golden/{pr_key}.json")
                ok = False
                continue
            g = golden[gi]
            for field, key in (("golden_tp_fp", "tp_fp"), ("golden_severity", "severity"),
                               ("golden_category", "category")):
                if c.get(field) != g[key]:
                    run.err(f"{where}: details say {field}={c.get(field)!r} for G{gi}, but golden/{pr_key}.json has "
                            f"{key}={g[key]!r}: not the list the judge scored")
                    ok = False
            if g["tp_fp"] != label:
                run.err(f"{where}: status {c['status']} but G{gi} is {g['tp_fp']}")
                ok = False
            matched[ci] = gi
        else:
            if "matched_golden_index" in c:
                run.err(f"{where}: status {c['status']} carries matched_golden_index")
                ok = False
            tp_fp = c.get("classifier_tp_fp", label)
            if tp_fp != label:
                run.err(f"{where}: status {c['status']} but classifier_tp_fp is {tp_fp!r}")
                ok = False
            sev, cat = c.get("classifier_severity"), c.get("classifier_category")
            novel[ci] = (label, sev if isinstance(sev, str) else "unclassified",
                         cat if isinstance(cat, str) else "unclassified")
    if findings_dir is not None:
        check_findings_file(run, pr_key, cands, doc, findings_dir)
    if not ok:
        return None
    return {"golden": golden, "covered": covered, "credits": credits, "matched": matched, "novel": novel,
            "candidates": cands}


def check_findings_file(run, pr_key, cands, doc, findings_dir):
    name = candidate_file_name(doc)
    if name is None:
        run.err(f"{pr_key}: golden file has no usable `pr` identity to locate the findings file")
        return
    path = Path(findings_dir) / name
    try:
        converted = read_json(path, "findings").get("findings")
    except InputError as e:
        run.err(f"{pr_key}: {e}")
        return
    except AttributeError:
        converted = None
    if not isinstance(converted, list):
        run.err(f"{pr_key}: {name} has no `findings` list")
        return
    if len(converted) != len(cands):
        run.err(f"{pr_key}: {name} has {len(converted)} findings, details have {len(cands)} candidates")
        return
    for i, (a, b) in enumerate(zip(converted, cands)):
        if not (isinstance(a, dict) and isinstance(b, dict)):
            run.err(f"{pr_key} C{i}: candidate is not an object")
            continue
        for k in ("file", "start_line", "end_line", "message"):
            if a.get(k) != b.get(k):
                run.err(f"{pr_key} C{i}: {k} differs between {name} and the details")
                break


def reconcile_pr(run, pr_key, built, entry):
    golden, covered, matched, novel = built["golden"], built["covered"], built["matched"], built["novel"]
    rec = entry.get("metrics") if isinstance(entry, dict) else None
    if not isinstance(rec, dict):
        run.err(f"{pr_key}: results.json has no metrics")
        return None
    rebuilt = rebuild_all(golden, covered, matched, novel)
    compare(run, pr_key, "overall", rec.get("overall"), rebuilt["overall"])
    for group in ("by_severity", "by_category"):
        recorded = rec.get(group) if isinstance(rec.get(group), dict) else {}
        for name in sorted(set(recorded) | set(rebuilt[group])):
            compare(run, pr_key, f"{group}.{name}", recorded.get(name), rebuilt[group].get(name))
    cc = rec.get("overall", {}).get("candidate_count") if isinstance(rec.get("overall"), dict) else None
    if cc != len(built["candidates"]):
        run.err(f"{pr_key}: candidate_count {cc!r} in results.json, {len(built['candidates'])} candidates in details")
    return rebuilt


def compare(run, pr_key, label, recorded, rebuilt):
    if not isinstance(recorded, dict) or rebuilt is None:
        run.err(f"{pr_key}: stratum {label} is "
                f"{'missing from results.json' if not isinstance(recorded, dict) else 'absent from the rebuilt counts'}")
        return
    for f in INT_FIELDS:
        if recorded.get(f) != rebuilt[f]:
            run.err(f"{pr_key}: {label}.{f} is {recorded.get(f)!r} in results.json, {rebuilt[f]} rebuilt from the golden records")


def reconcile_micro(run, results, rebuilts):
    micro = results.get("micro")
    if not isinstance(micro, dict):
        run.err("results.json has no micro block")
        return
    sums = {"overall": empty_counts(), "by_severity": {}, "by_category": {}}
    for r in rebuilts.values():
        for f in INT_FIELDS:
            sums["overall"][f] += r["overall"][f]
        for group in ("by_severity", "by_category"):
            for name, counts in r[group].items():
                bucket = sums[group].setdefault(name, empty_counts())
                for f in INT_FIELDS:
                    bucket[f] += counts[f]
    compare(run, "micro", "overall", micro.get("overall"), sums["overall"])
    for group in ("by_severity", "by_category"):
        recorded = micro.get(group) if isinstance(micro.get(group), dict) else {}
        for name in sorted(set(recorded) | set(sums[group])):
            compare(run, "micro", f"{group}.{name}", recorded.get(name), sums[group].get(name))


def analyze(results, details, golden_dir, findings_dir=None, corpus=None):
    """Join and reconcile. Returns a Run; read run.errors before using run.prs."""
    run = Run()
    if not isinstance(results, dict) or not isinstance(results.get("per_pr"), list):
        raise InputError("results.json has no `per_pr` list")
    if not isinstance(details, list):
        raise InputError("results.details.json is not a list")
    cfg = results.get("eval_config")
    if not isinstance(cfg, dict):
        run.err("results.json has no eval_config, so the golden set cannot be checked")
        cfg = {}
    if cfg.get("excluded_producers"):
        raise InputError("eval_config.excluded_producers is set: the indices refer to a filtered golden list "
                         "this script does not rebuild")
    per_pr = {}
    for e in results["per_pr"]:
        key = safe_key(e.get("pr_key") if isinstance(e, dict) else None, "results.json")
        if key in per_pr:
            run.err(f"{key}: listed twice in results.json per_pr")
        per_pr[key] = e
    det = {}
    for e in details:
        key = safe_key(e.get("pr_key") if isinstance(e, dict) else None, "results.details.json")
        if key in det:
            run.err(f"{key}: listed twice in results.details.json")
        det[key] = e
    if results.get("pr_count") != len(per_pr):
        run.err(f"results.json pr_count is {results.get('pr_count')!r}, per_pr has {len(per_pr)} entries")
    for key in sorted(set(per_pr) ^ set(det)):
        run.err(f"{key}: present in {'results.json' if key in per_pr else 'results.details.json'} only")
    if corpus is not None:
        expected = set()
        for p in corpus:
            try:
                owner, _, repo = p["repo"].removeprefix("https://github.com/").partition("/")
                expected.add(f"{owner}_{repo}_{p['pr_number']}-{p['head'][:8]}")
            except (KeyError, TypeError, AttributeError):
                run.err("corpus file has an entry without repo, pr_number and head")
        for key in sorted(expected - set(per_pr)):
            run.err(f"{key}: in the corpus file, missing from results.json")
        for key in sorted(set(per_pr) - expected):
            run.err(f"{key}: in results.json, not in the corpus file")
    raws, docs = {}, {}
    for key in sorted(per_pr):
        raw, doc = golden_file(golden_dir, key)
        if raw is None:
            run.err(f"{key}: no golden file {key}.json in {golden_dir}")
            continue
        raws[key], docs[key] = raw, doc
    if raws and len(raws) == len(per_pr):
        want, got = cfg.get("golden_hash"), expected_golden_hash(raws)
        if want != got:
            run.err(f"eval_config.golden_hash is {want!r}; the golden files in {golden_dir} hash to {got}: "
                    "not the set the judge scored")
    rebuilts = {}
    for key in sorted(per_pr):
        if key not in docs or key not in det:
            continue
        golden = check_golden_records(run, key, docs[key])
        if golden is None:
            continue
        built = rebuild_pr(run, key, golden, det[key], docs[key], findings_dir)
        if built is None:
            continue
        rebuilt = reconcile_pr(run, key, built, per_pr[key])
        if rebuilt is not None:
            run.prs[key] = built
            rebuilts[key] = rebuilt
    if len(rebuilts) == len(per_pr):
        reconcile_micro(run, results, rebuilts)
    else:
        run.err("micro totals not checked: some PRs could not be rebuilt")
    run.rebuilts = rebuilts
    return run


# ---- Report -------------------------------------------------------------------------------------

def one_line(text, width=110):
    text = " ".join(str(text).split()).replace("|", "\\|")
    return text if len(text) <= width else text[: width - 1] + "…"


def recall_by(run, which):
    """{value: [covered tp, tp]} over every PR, for a golden field."""
    out = {}
    for built in run.prs.values():
        for i, g in enumerate(built["golden"]):
            if g["tp_fp"] != "tp":
                continue
            cell = out.setdefault(str(g.get(which, "unspecified")), [0, 0])
            cell[1] += 1
            cell[0] += i in built["covered"]
    return out


def high_records(run):
    rows = []
    for key in sorted(run.prs):
        built = run.prs[key]
        for i, g in enumerate(built["golden"]):
            if g["tp_fp"] == "tp" and g["severity"] == "high":
                rows.append({"pr_key": key, "golden_index": i, "covered": i in built["covered"],
                             "credited_by": built["credits"].get(i, []), "file": g.get("file"),
                             "start_line": g.get("start_line"), "category": g["category"],
                             "context_required": g.get("context_required", "unspecified"),
                             "message": g.get("message", "")})
    return rows


def load_annotations(path, run):
    """Manual semantic-audit labels. They are shown next to the official counts, never added to them."""
    doc = read_json(path, "annotations")
    if not isinstance(doc, list):
        raise InputError("annotations: expected a list of {pr_key, golden_index, label, note}")
    out = []
    for a in doc:
        ok = isinstance(a, dict) and a.get("label") in ANNOTATION_LABELS and a.get("pr_key") in run.prs \
            and is_int(a.get("golden_index")) and 0 <= a["golden_index"] < len(run.prs[a["pr_key"]]["golden"])
        if not ok:
            run.err(f"annotation {one_line(json.dumps(a, default=str), 80)} does not name a golden record of a "
                    f"scored PR with one of {', '.join(ANNOTATION_LABELS)}")
            continue
        out.append({"pr_key": a["pr_key"], "golden_index": a["golden_index"], "label": a["label"],
                    "note": str(a.get("note", ""))})
    return out


def pct(a, b):
    return "n/a" if not b else f"{100 * a / b:.1f}%"


def ratio(x):
    return "n/a" if x is None else f"{100 * x:.1f}%"


def build_report(run, results, annotations):
    micro, macro = results["micro"], results["macro"]
    mo = micro["overall"]
    n = results["pr_count"]
    official = {
        "prs": n,
        "grounded_precision_micro": mo.get("grounded_precision"), "grounded_recall_micro": mo.get("grounded_recall"),
        "augmented_precision_micro": mo.get("augmented_precision"), "augmented_recall_micro": mo.get("augmented_recall"),
        "strict_precision": (mo["matched_tp_count"] / mo["candidate_count"]) if mo["candidate_count"] else None,
        "candidates": mo["candidate_count"], "comments_per_pr": mo["candidate_count"] / n if n else None,
        "golden_covered": mo["golden_covered_count"], "golden_tp": mo["golden_tp_count"],
        "high": {"covered": micro["by_severity"].get("high", {}).get("golden_covered_count", 0),
                 "tp": micro["by_severity"].get("high", {}).get("golden_tp_count", 0)},
        "high_macro_recall": macro.get("by_severity", {}).get("high", {}).get("grounded_recall"),
        "by_category": {c: {"covered": m["golden_covered_count"], "tp": m["golden_tp_count"],
                            "matched": m["matched_count"], "matched_tp": m["matched_tp_count"]}
                        for c, m in sorted(micro["by_category"].items())},
        "false_positives": {
            "matched_to_a_golden_judged_fp": mo["matched_count"] - mo["matched_tp_count"],
            "unmatched": mo["unmatched_fp_count"]},
    }
    highs = high_records(run)
    per_pr = []
    highs_by_pr = {}
    for h in highs:
        highs_by_pr.setdefault(h["pr_key"], []).append(h)
    for key in sorted(run.prs):
        mine = highs_by_pr.get(key, [])
        per_pr.append({"pr_key": key, "high_covered": sum(h["covered"] for h in mine), "high_tp": len(mine),
                       "covered": run.rebuilts[key]["overall"]["golden_covered_count"],
                       "tp": run.rebuilts[key]["overall"]["golden_tp_count"]})
    reconstructed = {"by": {k: recall_by(run, k) for k in BREAKDOWN_KEYS}, "per_pr": per_pr, "highs": highs}
    diagnostic = None
    if annotations is not None:
        by_label = {}
        high_at = {(h["pr_key"], h["golden_index"]): h for h in highs}
        for a in annotations:
            h = high_at.get((a["pr_key"], a["golden_index"]))
            by_label.setdefault(a["label"], []).append({**a, "official_credit": None if h is None else h["covered"]})
        diagnostic = {"annotations": annotations, "by_label": by_label}
    return {"official": official, "reconstructed": reconstructed, "diagnostic": diagnostic}


def render(report, run_info):
    o, r, d = report["official"], report["reconstructed"], report["diagnostic"]
    L = [f"# ReviewBench recall breakdown ({o['prs']} PRs)", "",
         f"Reconciled with results.json: every per-PR and micro count was rebuilt from {run_info}.", "",
         "## Official metrics, as scored", "",
         "| Metric | Value |", "| --- | --- |",
         f"| Grounded precision / recall (micro) | {ratio(o['grounded_precision_micro'])} / "
         f"{ratio(o['grounded_recall_micro'])} ({o['golden_covered']} of {o['golden_tp']} goldens) |",
         f"| Augmented precision / recall (micro) | {ratio(o['augmented_precision_micro'])} / "
         f"{ratio(o['augmented_recall_micro'])} |",
         f"| Strict precision | {ratio(o['strict_precision'])} |",
         f"| Candidates | {o['candidates']} ({o['comments_per_pr']:.1f} per PR) |",
         f"| High severity covered (micro) | {o['high']['covered']} of {o['high']['tp']} |",
         f"| High severity recall (macro) | {ratio(o['high_macro_recall'])} |",
         f"| False positives | {o['false_positives']['matched_to_a_golden_judged_fp']} matched to a golden judged a false "
         f"positive, {o['false_positives']['unmatched']} unmatched |", "",
         "| Category | Covered / goldens | Recall | Matched TP / matched |", "| --- | --- | --- | --- |"]
    for c, m in o["by_category"].items():
        L.append(f"| {c} | {m['covered']} / {m['tp']} | {pct(m['covered'], m['tp'])} | {m['matched_tp']} / {m['matched']} |")
    L += ["", "## Reconstructed recall (golden records the judge scored)", ""]
    for which in BREAKDOWN_KEYS:
        cells = r["by"][which]
        L += [f"**By {which.replace('_', ' ')}**", "", "| Value | Covered / goldens | Recall |", "| --- | --- | --- |"]
        order = sorted(cells, key=lambda v: (SEVERITY_ORDER.get(v, 9) if which == "severity" else 0, v))
        for v in order:
            L.append(f"| {v} | {cells[v][0]} / {cells[v][1]} | {pct(*cells[v])} |")
        L.append("")
    L += ["## High-severity goldens per PR", "", "| PR | Highs covered / total | All goldens covered / total |", "| --- | --- | --- |"]
    for p in r["per_pr"]:
        L.append(f"| {p['pr_key']} | {p['high_covered']} / {p['high_tp']} | {p['covered']} / {p['tp']} |")
    L += ["", "## High-severity goldens, one by one", "",
          "| PR | G | Credited by | Category | Context | Where | Golden |", "| --- | --- | --- | --- | --- | --- | --- |"]
    for h in r["highs"]:
        credit = ", ".join(f"C{c}" for c in h["credited_by"]) if h["covered"] else "missed"
        L.append(f"| {h['pr_key']} | G{h['golden_index']} | {credit} | {h['category']} | {h['context_required']} | "
                 f"{one_line(h['file'] or '', 60)}:{h['start_line']} | {one_line(h['message'])} |")
    if d is not None:
        L += ["", "## Diagnostic annotations (manual; not part of any official count)", "",
              "| Label | PR | G | Official credit | Note |", "| --- | --- | --- | --- | --- |"]
        for label, rows in sorted(d["by_label"].items()):
            for a in rows:
                credit = {None: "not a high", True: "credited", False: "not credited"}[a["official_credit"]]
                L.append(f"| {label} | {a['pr_key']} | G{a['golden_index']} | {credit} | {one_line(a['note'])} |")
    return "\n".join(L) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--results", required=True, help="results.json written by the judge")
    ap.add_argument("--details", help="results.details.json (default: next to --results)")
    ap.add_argument("--golden", required=True, help="the --golden directory the judge was given")
    ap.add_argument("--findings", help="the converted candidate files the judge was given")
    ap.add_argument("--corpus", help="corpus/test/test.json: the PRs that were meant to be scored")
    ap.add_argument("--annotations", help="manual semantic-audit labels, shown separately")
    ap.add_argument("--json", dest="json_out", help="also write the report as JSON to this path")
    a = ap.parse_args(argv)
    results_path = Path(a.results)
    details_path = Path(a.details) if a.details else results_path.with_name(results_path.stem + ".details.json")
    try:
        results = read_json(results_path, "results")
        details = read_json(details_path, "details")
        corpus = read_json(a.corpus, "corpus") if a.corpus else None
        run = analyze(results, details, a.golden, a.findings, corpus)
        annotations = load_annotations(a.annotations, run) if a.annotations and not run.errors else None
    except InputError as e:
        print(f"error: {e}", file=sys.stderr)
        return 2
    if run.errors:
        print(f"RECONCILIATION FAILED: {len(run.errors)} mismatch(es) between results.json and the golden "
              f"records in {a.golden}", file=sys.stderr)
        for line in run.errors[:MAX_ERRORS_SHOWN]:
            print(f"  - {line}", file=sys.stderr)
        if len(run.errors) > MAX_ERRORS_SHOWN:
            print(f"  ... and {len(run.errors) - MAX_ERRORS_SHOWN} more", file=sys.stderr)
        return 1
    report = build_report(run, results, annotations)
    sys.stdout.write(render(report, "the golden files of the --golden directory"))
    if a.json_out:
        Path(a.json_out).write_text(json.dumps(report, indent=1) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
