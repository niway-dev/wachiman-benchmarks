#!/usr/bin/env python3
"""Run figures for a benchmark, read from Wachiman's local usage log (1.24.0 and later).

usage: python3 -I usage-figures.py [--db <usage.sqlite>] [--manifest <tsv with a head column>]
                                   [--head <sha>]... [--since <ISO time>] [--by run|head]

Prints TSV. Every figure names its source in the usage log (table.column); see the README section
"Run figures from the usage log". The database is opened read-only.

Recall, precision and which call caught a defect are not here: they come from the blind judges and
the run JSON, as before.

Duplicates: `wachiman usage import` can add a second, imported copy of a run 1.24.0 already logged
live (niway-dev/wachiman#372). Until that is fixed, an imported run (runs.imported = 1) is dropped
when a live run (imported = 0) of the same project has the same head_sha, findings and cost_usd and
a started_at less than one second apart.
"""

import argparse
import csv
import os
import sqlite3
import sys

RUNS_SQL = """
WITH dup AS (
  SELECT i.id FROM runs i JOIN runs l
    ON l.imported = 0 AND i.imported = 1
   AND l.project_id = i.project_id AND l.head_sha IS i.head_sha
   AND l.findings IS i.findings AND l.cost_usd = i.cost_usd
   AND abs(julianday(l.started_at) - julianday(i.started_at)) * 86400 < 1
),
c AS (
  SELECT run_id,
         count(*) AS calls,
         sum(label LIKE '% K9 %') AS k9_calls,
         sum(state = 'failed' OR cost_known = 0) AS failed_calls,
         sum(turns) AS turns,
         sum(input_tokens) AS input_tokens, sum(output_tokens) AS output_tokens,
         sum(cache_read_tokens) AS cache_read_tokens, sum(cache_write_tokens) AS cache_write_tokens,
         group_concat(DISTINCT terminal_reason) AS terminal_reasons
  FROM calls GROUP BY run_id
)
SELECT r.id, p.name AS project, r.head_sha, r.base_sha, r.wachiman_version, r.model, r.effort,
       r.profile, r.credential, r.state, r.stop, r.imported,
       r.findings, r.cost_usd, r.unknown_cost_calls,
       r.files_changed, r.lines_added, r.lines_removed, r.files_reviewed, r.files_skipped,
       round((julianday(r.ended_at) - julianday(r.started_at)) * 86400) AS seconds,
       r.started_at,
       c.calls, c.k9_calls, c.failed_calls, c.turns,
       c.input_tokens, c.output_tokens, c.cache_read_tokens, c.cache_write_tokens, c.terminal_reasons
FROM runs r JOIN projects p ON p.id = r.project_id LEFT JOIN c ON c.run_id = r.id
WHERE r.id NOT IN (SELECT id FROM dup) AND r.started_at >= ?
ORDER BY r.started_at
"""

RUN_COLS = [
    "run_id", "project", "head_sha", "version", "model", "effort", "credential", "state", "stop",
    "imported", "mode", "calls", "k9_calls", "failed_calls", "unknown_cost_calls", "turns",
    "input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens", "cost_usd",
    "findings", "cost_per_finding", "seconds", "files_reviewed", "files_skipped", "terminal_reasons",
]


def heads_from_manifest(path):
    with open(path, newline="") as f:
        return {row["head"] for row in csv.DictReader(f, delimiter="\t") if row.get("head")}


def mode_of(r):
    # runs has no mode column: a run with any call labelled "... K9 <unit>" ran detective.
    if not r["calls"]:
        return "unknown"  # imported runs have no calls rows
    return "detective" if r["k9_calls"] else "patrol"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", default=os.path.join(os.environ.get("WACHIMAN_HOME", os.path.expanduser("~/.wachiman")), "usage.sqlite"))
    ap.add_argument("--manifest")
    ap.add_argument("--head", action="append", default=[])
    ap.add_argument("--since", default="")
    ap.add_argument("--by", choices=["run", "head"], default="run")
    a = ap.parse_args()

    heads = set(a.head)
    if a.manifest:
        heads |= heads_from_manifest(a.manifest)

    db = sqlite3.connect(f"file:{a.db}?mode=ro", uri=True)
    db.row_factory = sqlite3.Row
    rows = [dict(r) for r in db.execute(RUNS_SQL, (a.since,))]
    if heads:
        rows = [r for r in rows if r["head_sha"] in heads]

    out = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    if a.by == "run":
        out.writerow(RUN_COLS)
        for r in rows:
            r["run_id"], r["version"], r["mode"] = r["id"], r["wachiman_version"], mode_of(r)
            f = r["findings"]
            r["cost_per_finding"] = round(r["cost_usd"] / f, 4) if f else ""
            r["cost_usd"] = round(r["cost_usd"], 4)
            out.writerow(["" if r.get(k) is None else r[k] for k in RUN_COLS])
        return

    # --by head: one row per (head, mode, model): the cost of reviewing one pull request.
    groups = {}
    for r in rows:
        key = (r["head_sha"], mode_of(r), r["model"])
        g = groups.setdefault(key, {"runs": 0, "cost": 0.0, "findings": 0, "unknown": 0, "seconds": []})
        g["runs"] += 1
        g["cost"] += r["cost_usd"]
        g["findings"] += r["findings"] or 0
        g["unknown"] += r["unknown_cost_calls"]
        if r["seconds"] is not None:
            g["seconds"].append(r["seconds"])
    out.writerow(["head_sha", "mode", "model", "runs", "cost_usd_total", "cost_usd_mean",
                  "findings_mean", "unknown_cost_calls", "seconds_mean"])
    for (head, mode, model), g in groups.items():
        n = g["runs"]
        secs = g["seconds"]
        out.writerow([head, mode, model, n, round(g["cost"], 4), round(g["cost"] / n, 4),
                      round(g["findings"] / n, 2), g["unknown"],
                      round(sum(secs) / len(secs)) if secs else ""])


if __name__ == "__main__":
    main()
