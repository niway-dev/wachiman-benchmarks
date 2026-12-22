"""Rebuild costs.json: cost, time, tokens and findings of every pair of runs, matched PR by PR.

usage: python3 -I costs.py <name>=<5.5 dir>,<5.6 dir> ... > costs.json
Each directory holds `wachiman local --format json` results, one file per review.
"""
import json, statistics as st, sys
from pathlib import Path


def load(root):
    out = {}
    for p in Path(root).rglob("*.json"):
        j = json.loads(p.read_text())
        if isinstance(j, dict) and "execution" in j and "findings" in j:
            out[str(p.relative_to(root))] = j
    return out


def side(rows):
    cost = [r["execution"]["costUsdEstimate"] for r in rows]
    secs = [(r["execution"].get("durationMs") or 0) / 1000 for r in rows]
    tokens = {}
    for r in rows:
        for k, v in (r["execution"].get("usage") or {}).items():
            if isinstance(v, (int, float)):
                tokens[k] = tokens.get(k, 0) + v
    ver = [(r.get("verification") or {}).get("costUsd") for r in rows]
    return {
        "usd": round(sum(cost), 2), "usd_median": round(st.median(cost), 2),
        "verifier_usd": round(sum(v or 0 for v in ver), 2) if any(v is not None for v in ver) else None,
        "seconds_mean": round(st.mean(secs)), "seconds_median": round(st.median(secs)),
        "findings": sum(len(r["findings"]) for r in rows), "tokens": tokens or None,
    }


result = {}
for arg in sys.argv[1:]:
    name, dirs = arg.split("=", 1)
    a, b = (load(d) for d in dirs.split(","))
    keys = sorted(set(a) & set(b))
    assert keys and len(keys) == len(a) == len(b), (name, len(a), len(b), len(keys))
    usd = lambda r: r["execution"]["costUsdEstimate"]
    result[name] = {
        "reviews": len(keys), "v5_5": side([a[k] for k in keys]), "v5_6": side([b[k] for k in keys]),
        "cost_ratio": round(sum(usd(b[k]) for k in keys) / sum(usd(a[k]) for k in keys), 2),
        "reviews_dearer_on_5_6": sum(usd(b[k]) > usd(a[k]) for k in keys),
    }
json.dump(result, sys.stdout, indent=1)
print()
