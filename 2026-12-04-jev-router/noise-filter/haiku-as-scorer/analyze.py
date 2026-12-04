"""Compares Haiku-as-scorer with Jev on the same findings; reuses the ranking and AUC helpers of ../analyze.py logic.
Reads ../states.json, the cached Jev answers (JEV_NF_CACHE or the default cache dir) and haiku-answers-<arm>.json."""
import json, os, random, statistics, sys
HERE = os.path.dirname(os.path.abspath(__file__))
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2}
CACHE = os.path.join(os.environ.get('JEV_NF_CACHE', os.path.expanduser('~/.cache/jev-noise-filter')), 'answers')

def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]: j += 1
        for k in range(i, j + 1): r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r
def auc(pos, neg):
    r = ranks(pos + neg); return (sum(r[:len(pos)]) - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))
def spearman(a, b):
    ra, rb = ranks(a), ranks(b); ma, mb = statistics.mean(ra), statistics.mean(rb)
    return sum((x - ma) * (y - mb) for x, y in zip(ra, rb)) / (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** .5
def rs(items, a, b, name):
    for o, x, y in zip(items, ranks([o[a] for o in items]), ranks([o[b] for o in items])): o[name] = x + y
def A(items, k):
    f = lambda pf: round(auc([o[k] for o in items if pf(o)], [o[k] for o in items if o['fp']]), 3)
    return f(lambda o: o['golden']), f(lambda o: o['nhc'] > 0)

S = json.load(open(os.path.join(HERE, '..', 'states.json'))); out = {}
for arm in ('opus', 'haiku'):
    p = os.path.join(HERE, f'haiku-answers-{arm}.json')
    if not os.path.exists(p): continue
    H = json.load(open(p)); items = []
    for o in S:
        if o['arm'] != arm: continue
        a = json.load(open(f"{CACHE}/{arm}.{o['pr']}.{o['id']}.json"))
        o['jev'] = a['answers']['behaves']['score']; o['hk'] = H[f"{o['pr']}.{o['id']}"]
        o['sevconf'] = -(SEV[o['sev']] * 3 + CONF[o['conf']]); items.append(o)
    ok = [o for o in items if 'score' in o['hk']]
    for o in ok: o['hks'] = o['hk']['score']
    rs(ok, 'hks', 'sevconf', 'hk_r1'); rs(ok, 'jev', 'sevconf', 'jev_r1')
    table = {k: A(ok, k) for k in ('hks', 'hk_r1', 'jev', 'jev_r1', 'sevconf')}
    # bootstrap over PRs: AUC(Haiku R1) - AUC(Jev R1), golden vs FP and HC golden vs FP
    prs = sorted({o['pr'] for o in ok}); by = {p: [o for o in ok if o['pr'] == p] for p in prs}
    rng = random.Random(1); diffs = [[], []]
    for _ in range(2000):
        s = [o for p in (rng.choice(prs) for _ in prs) for o in by[p]]
        try:
            for i in (0, 1): diffs[i].append(A(s, 'hk_r1')[i] - A(s, 'jev_r1')[i])
        except ZeroDivisionError: pass
        # note: ranks inside a resample are recomputed only for the R1 sum inputs of the original sample (pooled ranks)
    q = lambda d: [round(sorted(d)[int(len(d) * x)], 3) for x in (.025, .975)]
    cost = [o['hk']['cost'] for o in ok]; sec = [o['hk']['seconds'] for o in ok]
    out[arm] = dict(n=len(ok), errors=len(items) - len(ok), auc_golden_hc=table,
                    r1_diff_ci95_golden=q(diffs[0]), r1_diff_ci95_hc=q(diffs[1]),
                    r1_diff_point=[round(table['hk_r1'][i] - table['jev_r1'][i], 3) for i in (0, 1)],
                    spearman_hk_jev=round(spearman([o['hks'] for o in ok], [o['jev'] for o in ok]), 3),
                    hk_level_counts={l: sum(o['hks'] == l for o in ok) for l in range(5)},
                    usd_per_finding_notional=round(statistics.mean(cost), 5), usd_total_notional=round(sum(cost), 3),
                    seconds_median=round(statistics.median(sec), 2), seconds_p90=round(sorted(sec)[int(len(sec) * .9)], 2),
                    seconds_mean=round(statistics.mean(sec), 2),
                    findings_with_hidden_thinking=sum((o['hk'].get('output_tokens') or 0) > 10 for o in ok))
json.dump(out, open(os.path.join(HERE, 'results.json'), 'w'), indent=1); print(json.dumps(out, indent=1))
