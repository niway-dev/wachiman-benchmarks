"""Frozen rules on the second set. Reads the cached states and Jev answers, writes results.json.
Same rules as ../heldout/analyze.py: baseline = severity then confidence; behaves; R1 = rank(behaves) + rank(sevconf);
R2 = rank(behaves + importance) + rank(sevconf). Average ranks for ties, ranks computed once per Wachiman version over
all its findings. Positive = judge verdict `real`; negative = `style` or `false`; `unsure` is left out of the AUC.
HC = real with judge severity `high`."""
import json, os, random, collections
ROOT = os.path.expanduser('~/.cache/jev-noise-filter/second-set')
HERE = os.path.dirname(os.path.abspath(__file__))
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2, '': 0}
S = json.load(open(f'{ROOT}/states.json'))
for o in S:
    a = json.load(open(f"{ROOT}/answers/{o['h']}.json"))
    o['tok'] = a['usage']['input_tokens']
    o['behaves'] = a['answers']['behaves']['score']; o['importance'] = a['answers']['importance']['score']
    o['sevconf'] = -(SEV[o['sev']] * 3 + CONF[o['conf']])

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

RULES = ['baseline', 'behaves', 'R1', 'R2']
runs = ['v1.4', 'v1.9', 'v1.17']
byrun = {r: [o for o in S if o['run'] == r] for r in runs}
def score(byrun):
    for r, items in byrun.items():
        rb = ranks([o['behaves'] for o in items]); rs = ranks([o['sevconf'] for o in items]); rbi = ranks([o['behaves'] + o['importance'] for o in items])
        for o, a, b, c in zip(items, rb, rs, rbi): o['baseline'] = o['sevconf']; o['R1'] = a + b; o['R2'] = c + b
score(byrun)
TRUE = lambda o: o['verdict'] == 'real'; NOISE = lambda o: o['verdict'] in ('style', 'false')
HC = lambda o: o['verdict'] == 'real' and o['vsev'] == 'high'
def run_aucs(items, pos_fn):
    return {k: auc([o[k] for o in items if pos_fn(o)], [o[k] for o in items if NOISE(o)]) for k in RULES}
rnd = lambda x: None if x is None else round(x, 3)
prs = sorted({o['pr'] for o in S})
rng = random.Random(20261204); DRAWS = [[rng.choice(prs) for _ in prs] for _ in range(1000)]
ci = lambda v: [rnd(sorted(v)[int(0.025 * len(v))]), rnd(sorted(v)[int(0.975 * len(v)) - 1])] if len(v) > 20 else None

def block(byrun, pos_fn):
    per = {r: run_aucs(it, pos_fn) for r, it in byrun.items()}
    ok = [r for r in per if per[r]['R1'] is not None]
    pooled = {k: sum(per[r][k] for r in ok) / len(ok) for k in RULES}
    diffs = {k: {r: [] for r in byrun} | {'pooled': []} for k in ('R1', 'R2')}
    for d in DRAWS:
        cnt = collections.Counter(d); pl = {k: [] for k in ('R1', 'R2')}
        for r, items in byrun.items():
            a = run_aucs([o for o in items for _ in range(cnt.get(o['pr'], 0))], pos_fn)
            for k in pl:
                if a[k] is not None and a['baseline'] is not None: diffs[k][r].append(a[k] - a['baseline']); pl[k].append(a[k] - a['baseline'])
        for k in pl:
            if pl[k]: diffs[k]['pooled'].append(sum(pl[k]) / len(pl[k]))
    return {'per_run': {r: {k: rnd(v) for k, v in a.items()} | {'R1_minus_baseline_ci95': ci(diffs['R1'][r]), 'R2_minus_baseline_ci95': ci(diffs['R2'][r])} for r, a in per.items()},
            'pooled_mean_of_runs': {k: rnd(v) for k, v in pooled.items()} | {'R1_minus_baseline': rnd(pooled['R1'] - pooled['baseline']), 'R1_minus_baseline_ci95': ci(diffs['R1']['pooled']),
                                                                         'R2_minus_baseline': rnd(pooled['R2'] - pooled['baseline']), 'R2_minus_baseline_ci95': ci(diffs['R2']['pooled'])},
            'runs_R1_above_baseline': sum(per[r]['R1'] > per[r]['baseline'] for r in ok), 'runs_with_auc': len(ok)}

def bottom(items, key, frac, pos_fn):
    """Expected number of positives in the bottom `frac` of items by key; the tie group at the boundary counts pro rata."""
    K = frac * len(items); got = 0.0; left = K
    for x in sorted({o[key] for o in items}):
        grp = [o for o in items if o[key] == x]; take = min(len(grp), left)
        if take <= 0: break
        got += take / len(grp) * sum(pos_fn(o) for o in grp); left -= take
    return got
def hidden(byrun, pos_fn, samp=None):
    tot = sum(pos_fn(o) for it in byrun.values() for o in it)
    r = {k: sum(bottom(it, k, 0.30, pos_fn) for it in byrun.values()) for k in ('baseline', 'behaves', 'R1')}
    return tot, r
res = {}
counts = {r: {'findings': len(it), 'prs': len({o['pr'] for o in it}), 'real': sum(TRUE(o) for o in it), 'style': sum(o['verdict'] == 'style' for o in it),
              'false': sum(o['verdict'] == 'false' for o in it), 'unsure': sum(o['verdict'] == 'unsure' for o in it), 'hc_real': sum(HC(o) for o in it),
              'exact_commit': sum(o['source'] == 'exact' for o in it)} for r, it in byrun.items()}
res['counts'] = counts | {'all': {k: sum(c[k] for c in counts.values()) for k in counts['v1.4']} | {'prs': len(prs)}}
res['auc_real_vs_noise'] = block(byrun, TRUE)
res['auc_hc_real_vs_noise'] = block(byrun, HC)
# the two-pool view: one ranking over all 189 findings (ranks over the pool)
pool = {'all': S}; 
import copy
P2 = copy.deepcopy(S); pb = {'all': P2}; score(pb)
res['auc_single_pool_all_findings'] = {k: rnd(v) for k, v in run_aucs(P2, TRUE).items()}
# bottom 30%
tot, h = hidden(byrun, TRUE)
tot_hc, hh = hidden(byrun, HC)
def boot_hidden():
    dd = []
    for d in DRAWS:
        cnt = collections.Counter(d)
        sb = {r: [o for o in it for _ in range(cnt.get(o['pr'], 0))] for r, it in byrun.items()}
        t, x = hidden(sb, TRUE)
        if t: dd.append((x['baseline'] - x['R1']) / t)
    return ci(dd)
res['bottom30'] = {'true_findings': tot, 'hidden_expected': {k: round(v, 1) for k, v in h.items()},
                   'hidden_share': {k: round(v / tot, 3) for k, v in h.items()}, 'baseline_minus_R1_share_ci95': boot_hidden(),
                   'hc_true_findings': tot_hc, 'hc_hidden_share': {k: round(v / tot_hc, 3) for k, v in hh.items()},
                   'per_run': {r: {k: round(bottom(it, k, 0.30, TRUE) / counts[r]['real'], 3) for k in ('baseline', 'behaves', 'R1')} for r, it in byrun.items()},
                   'note': 'bottom 30% of each version by score, ties at the boundary pro rata; all findings including unsure count in the 30%'}
# sensitivity: v1.17 findings with the second blind judgement (judging-2026-11-26-versions)
S2 = copy.deepcopy([o for o in S if o['run'] == 'v1.17'])
agree = sum(o['verdict'] == o['verdict2'] for o in S2); agree_rn = sum((o['verdict'] == 'real') == (o['verdict2'] == 'real') for o in S2)
for o in S2: o['verdict'] = o['verdict2']
b2 = {'v1.17': S2}; score(b2)
res['sensitivity_v1.17_second_judgement'] = {'verdict_agree': f'{agree}/{len(S2)}', 'real_vs_not_agree': f'{agree_rn}/{len(S2)}', 'auc': {k: rnd(v) for k, v in run_aucs(S2, TRUE).items()}}
# sensitivity: leave one PR out, pooled R1 - baseline
loo = {}
for p in prs:
    sb = {r: [o for o in it if o['pr'] != p] for r, it in byrun.items()}; score(sb)
    a = {r: run_aucs(it, TRUE) for r, it in sb.items()}
    loo[p] = rnd(sum(a[r]['R1'] - a[r]['baseline'] for r in a) / len(a))
score(byrun)
res['leave_one_pr_out_R1_minus_baseline'] = loo
res['by_pr_findings'] = dict(collections.Counter(o['pr'] for o in S))
tk = collections.Counter(); n = collections.Counter()
for o in S: tk[o['run']] += o['tok']; n[o['run']] += 1
res['cost'] = {'billed_input_tokens': sum(tk.values()), 'per_run': dict(tk), 'tokens_per_finding': round(sum(tk.values()) / len(S)), 'usd': round(sum(tk.values()) * 0.042 / 1e6, 4), 'calls': len(S), 'cap': 15000000}
json.dump(res, open(f'{HERE}/results.json', 'w'), indent=1)
print(json.dumps({k: res[k] for k in res if k not in ('by_pr_findings',)}, indent=1))
