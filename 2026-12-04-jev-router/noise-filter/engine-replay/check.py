"""Recomputes the AUC of golden vs fp (neither excluded) from the exported JSONL files and compares them with
../heldout/README.md and ../second-set/README.md. Ranks are computed once per run over all its findings, average
ranks for ties. Pooled = mean of per-run AUCs. A missing confidence (second set) ranks as high, as in the experiment.
Exit code 1 when a number is off by more than 0.002."""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2, None: 0}


def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]: j += 1
        for k in range(i, j + 1): r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def auc(pos, neg):
    if not pos or not neg: return None
    r = ranks(pos + neg); return (sum(r[:len(pos)]) - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


def pooled(path, pos_fn):
    rows = [json.loads(l) for l in open(os.path.join(HERE, path))]
    runs = {}
    for o in rows: runs.setdefault(o['run'], []).append(o)
    per = []
    for items in runs.values():
        base = [-(SEV[o['severity']] * 3 + CONF[o['confidence']]) for o in items]
        rb, rs = ranks([o['behaves'] for o in items]), ranks(base)
        rbi = ranks([o['behaves'] + o['importance'] for o in items])
        sc = {'baseline': base, 'R1': [a + b for a, b in zip(rb, rs)], 'R2': [c + b for c, b in zip(rbi, rs)]}
        pos = [i for i, o in enumerate(items) if pos_fn(o)]; neg = [i for i, o in enumerate(items) if o['label'] == 'fp']
        per.append({k: auc([v[i] for i in pos], [v[i] for i in neg]) for k, v in sc.items()})
    return {k: sum(p[k] for p in per) / len(per) for k in per[0]}


GOLD = lambda o: o['label'] == 'golden'; HC = lambda o: o['hc']
CASES = [('heldout, golden', 'heldout.jsonl', GOLD, (0.680, 0.746, 0.727)),
         ('heldout, High/Critical', 'heldout.jsonl', HC, (0.724, 0.802, 0.810)),
         ('second set, real', 'second-set.jsonl', GOLD, (0.657, 0.827, 0.898))]
bad = 0
print(f"{'case':26} {'rule':9} {'computed':>8} {'expected':>8}  ok")
for name, path, fn, exp in CASES:
    got = pooled(path, fn)
    for k, e in zip(('baseline', 'R1', 'R2'), exp):
        ok = abs(got[k] - e) <= 0.002; bad += not ok
        print(f'{name:26} {k:9} {got[k]:8.3f} {e:8.3f}  {"yes" if ok else "NO"}')
sys.exit(1 if bad else 0)
