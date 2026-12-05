"""Frozen rules on held-out runs. Reads the cached states and Jev answers, writes results.json.
R1 = rank(behaves) + rank(sevconf). R2 = rank(behaves + importance) + rank(sevconf) (exactly as ../analyze.py).
Ranks are computed once per run over all its findings, average ranks for ties."""
import json, os, random, collections
ROOT = os.path.expanduser('~/.cache/jev-noise-filter')
HERE = os.path.dirname(os.path.abspath(__file__))
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2}
S = json.load(open(f'{ROOT}/heldout-states.json'))
tokens = collections.Counter(); failed = 0
for o in S:
    a = json.load(open(f"{ROOT}/heldout-answers/{o['h']}.json"))
    if 'answers' not in a: failed += 1; o['bad'] = True; continue
    o['bad'] = False; o['tok'] = a['usage']['input_tokens']
    o['behaves'] = a['answers']['behaves']['score']; o['importance'] = a['answers']['importance']['score']
    o['sevconf'] = -(SEV[o['sev']] * 3 + CONF[o['conf']])
S = [o for o in S if not o['bad']]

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
runs = sorted({o['run'] for o in S}, key=lambda r: [o['run'] for o in S].index(r))
byrun = {r: [o for o in S if o['run'] == r] for r in runs}
for r, items in byrun.items():
    rb = ranks([o['behaves'] for o in items]); rs = ranks([o['sevconf'] for o in items])
    rbi = ranks([o['behaves'] + o['importance'] for o in items])
    for o, a, b, c in zip(items, rb, rs, rbi):
        o['baseline'] = o['sevconf']; o['R1'] = a + b; o['R2'] = c + b

def run_aucs(items, pos_fn):
    pos = lambda k: [o[k] for o in items if pos_fn(o)]; neg = lambda k: [o[k] for o in items if o['fp']]
    return {k: auc(pos(k), neg(k)) for k in RULES}
GOLD = lambda o: o['golden']; HC = lambda o: o['nhc'] > 0
def rnd(x): return None if x is None else round(x, 3)

prs = sorted({o['pr'] for o in S})
rng = random.Random(20261204); DRAWS = [[rng.choice(prs) for _ in prs] for _ in range(1000)]
def boot(items_by_run, pos_fn):
    """Per-run CI of the AUC difference, and pooled (mean over runs of the per-run AUC), resampling PRs."""
    diffs = {k: {r: [] for r in items_by_run} | {'pooled': []} for k in ('R1', 'R2')}
    for d in DRAWS:
        cnt = collections.Counter(d); pooled = {k: [] for k in ('R1', 'R2')}
        for r, items in items_by_run.items():
            samp = [o for o in items for _ in range(cnt.get(o['pr'], 0))]
            a = run_aucs(samp, pos_fn)
            for k in ('R1', 'R2'):
                if a[k] is not None and a['baseline'] is not None:
                    diffs[k][r].append(a[k] - a['baseline']); pooled[k].append(a[k] - a['baseline'])
        for k in pooled:
            if pooled[k]: diffs[k]['pooled'].append(sum(pooled[k]) / len(pooled[k]))
    ci = lambda v: [rnd(sorted(v)[int(0.025 * len(v))]), rnd(sorted(v)[int(0.975 * len(v)) - 1])] if len(v) > 20 else None
    return {k: {r: ci(v) for r, v in diffs[k].items()} for k in diffs}

def block(items_by_run, label):
    out = {}
    for name, fn in (('golden_vs_fp', GOLD), ('hc_golden_vs_fp', HC)):
        per = {r: run_aucs(items, fn) for r, items in items_by_run.items()}
        pooled = {k: sum(per[r][k] for r in per if per[r][k] is not None) / len([r for r in per if per[r][k] is not None]) for k in RULES}
        ci = boot(items_by_run, fn)
        out[name] = {'per_run': {r: {k: rnd(v) for k, v in a.items()} | {'R1_minus_baseline_ci95': ci['R1'][r], 'R2_minus_baseline_ci95': ci['R2'][r]} for r, a in per.items()},
                     'pooled_mean_of_runs': {k: rnd(v) for k, v in pooled.items()} | {'R1_minus_baseline': rnd(pooled['R1'] - pooled['baseline']), 'R1_minus_baseline_ci95': ci['R1']['pooled'],
                                                                                      'R2_minus_baseline': rnd(pooled['R2'] - pooled['baseline']), 'R2_minus_baseline_ci95': ci['R2']['pooled']},
                     'runs_R1_above_baseline': sum(per[r]['R1'] > per[r]['baseline'] for r in per), 'runs_R2_above_baseline': sum(per[r]['R2'] > per[r]['baseline'] for r in per), 'n_runs': len(per)}
    return out

counts = {r: {'findings': len(it), 'goldens': sum(o['ngold'] for o in it), 'golden_findings': sum(GOLD(o) for o in it), 'hc_goldens': sum(o['nhc'] for o in it),
              'hc_golden_findings': sum(HC(o) for o in it), 'fp': sum(o['fp'] for o in it), 'neither': sum(not o['golden'] and not o['fp'] for o in it),
              'exact_commit_findings': sum(o['source'] == 'exact' for o in it), 'prs': len({o['pr'] for o in it})} for r, it in byrun.items()}
res = {'counts': counts, 'all_findings': block(byrun, 'all')}
exact = {r: [o for o in it if o['source'] == 'exact'] for r, it in byrun.items()}
res['exact_commit_only'] = block(exact, 'exact')
res['exact_commit_share'] = {'findings': sum(o['source'] == 'exact' for o in S) / len(S), 'by_source': dict(collections.Counter(o['source'] for o in S))}

# top-K by R1 vs baseline; K = largest K whose R1 precision reaches the family's best unfiltered precision
fam = lambda r: 'opus' if 'opus-5-5' in r and 'haiku' not in r else ('sonnet' if 'sonnet' in r else 'haiku')
prec = lambda it: (lambda g, f: g / (g + f))(sum(o['ngold'] for o in it), sum(o['fp'] for o in it))
FIRST = {'opus': 0.398, 'haiku': 0.264}   # unfiltered arms of the first experiment (../results.json)
best = {}
for r, it in byrun.items(): best[fam(r)] = max(best.get(fam(r), 0), prec(it))
best_first_included = {f: max(best[f], FIRST.get(f, 0)) for f in best}
def topk(items, key, K):
    """Expected counts for the top K by key; the tie group at the boundary is included pro rata (random tie-break)."""
    v = sorted({o[key] for o in items}, reverse=True); g = hc = fp = 0.0; left = K
    for x in v:
        grp = [o for o in items if o[key] == x]; take = min(len(grp), left)
        if take <= 0: break
        f = take / len(grp); g += f * sum(o['ngold'] for o in grp); hc += f * sum(o['nhc'] for o in grp); fp += f * sum(o['fp'] for o in grp); left -= take
    return {'kept': K, 'goldens': round(g, 1), 'hc_goldens': round(hc, 1), 'fp': round(fp, 1), 'precision': round(100 * g / (g + fp), 1) if g + fp else None}
res['topk'] = {'target_precision_pct': {f: round(100 * v, 1) for f, v in best_first_included.items()},
               'note': 'target = best unfiltered precision of the model family over the held-out runs and, for opus and haiku, the first experiment arms; K = largest K whose R1 top-K precision reaches it; the same K is applied to the baseline',
               'per_run': {}}
for r, it in byrun.items():
    tgt = best_first_included[fam(r)]; Kb = None
    for K in range(len(it), 0, -1):
        t = topk(it, 'R1', K)
        if t['precision'] is not None and t['precision'] / 100 >= tgt - 1e-9: Kb = K; break
    unf = {'kept': len(it), 'goldens': sum(o['ngold'] for o in it), 'hc_goldens': sum(o['nhc'] for o in it), 'fp': sum(o['fp'] for o in it), 'precision': round(100 * prec(it), 1)}
    res['topk']['per_run'][r] = {'family': fam(r), 'unfiltered': unf, 'K': Kb, 'R1': topk(it, 'R1', Kb) if Kb else None, 'baseline_same_K': topk(it, 'baseline', Kb) if Kb else None}

# cost
tk = collections.Counter(); n = collections.Counter()
for o in S: tk[o['run']] += o['tok']; n[o['run']] += 1
res['cost'] = {'per_run': {r: {'billed_input_tokens': tk[r], 'tokens_per_finding': round(tk[r] / n[r]), 'tokens_per_pr': round(tk[r] / counts[r]['prs']), 'usd': round(tk[r] * 0.042 / 1e6, 4)} for r in runs},
               'total_billed_input_tokens': sum(tk.values()), 'total_usd': round(sum(tk.values()) * 0.042 / 1e6, 4), 'tokens_per_finding_all': round(sum(tk.values()) / len(S)),
               'failed_calls': failed}
json.dump(res, open(f'{HERE}/results.json', 'w'), indent=1)
for k in ('golden_vs_fp', 'hc_golden_vs_fp'):
    print(k)
    for r, a in res['all_findings'][k]['per_run'].items(): print(' ', r[:42], a)
    print('  POOLED', res['all_findings'][k]['pooled_mean_of_runs'], res['all_findings'][k]['runs_R1_above_baseline'])
print(json.dumps(res['topk'], indent=0)[:3500]); print(res['cost']['total_usd'], res['cost']['tokens_per_finding_all'], res['exact_commit_share'])
