"""Reads states.json (labels) and the cached Jev answers, writes results.json.
Labels: golden = matched a known bug, fp = judged a false positive, neither = excluded from AUC.
Precision = goldens / (goldens + FP), the benchmark's definition (Opus: 117 / 294 = 39.8%)."""
import csv, json, os, collections

HERE = os.path.dirname(os.path.abspath(__file__))
SC = os.path.join(HERE, '..', '..', 'martian', 'analysis', '2026-11-11-scorer')
CACHE = os.path.expanduser('~/.cache/jev-noise-filter/answers')
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}
CONF = {'high': 0, 'medium': 1, 'low': 2}

S = json.load(open(os.path.join(HERE, 'states.json')))
tokens = 0
for o in S:
    a = json.load(open(f"{CACHE}/{o['arm']}.{o['pr']}.{o['id']}.json"))
    tokens += a['usage']['input_tokens']
    o['behaves'] = a['answers']['behaves']['score']
    o['importance'] = a['answers']['importance']['score']
    o['sevconf'] = -(SEV[o['sev']] * 3 + CONF[o['conf']])  # higher is better
# earlier LLM scorers (Opus findings only), joined by pr and id
prior = {}
for name in ('haiku', 'opus'):
    for r in csv.DictReader(open(f'{SC}/findings-{name}.csv')):
        prior[(name, r['pr'], int(r['id']))] = float(r['score'])
for o in S:
    for name in ('haiku', 'opus'):
        o['prior_' + name] = prior.get((name, o['pr'], o['id'])) if o['arm'] == 'opus' else None


def ranks(vals):
    order = sorted(range(len(vals)), key=lambda i: vals[i]); r = [0.0] * len(vals); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and vals[order[j + 1]] == vals[order[i]]: j += 1
        for k in range(i, j + 1): r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r


def auc(pos, neg):
    allv = pos + neg; r = ranks(allv)
    sp = sum(r[:len(pos)])
    return (sp - len(pos) * (len(pos) + 1) / 2) / (len(pos) * len(neg))


def add_rank_sum(items, key, name, a, b):
    ra, rb = ranks([o[a] for o in items]), ranks([o[b] for o in items])
    for o, x, y in zip(items, ra, rb): o[name] = x + y


def aucs(items, key, pos_fn):
    pos = [o[key] for o in items if pos_fn(o)]; neg = [o[key] for o in items if o['fp']]
    return round(auc(pos, neg), 3), len(pos), len(neg)


res = {'tokens_billed_input': tokens, 'usd': round(tokens * 0.042 / 1e6, 4), 'arms': {}}
for arm in ('opus', 'haiku'):
    items = [o for o in S if o['arm'] == arm]
    for o in items: o['_'] = 0
    add_rank_sum(items, None, 'behaves+sev', 'behaves', 'sevconf')
    add_rank_sum(items, None, 'importance+sev', 'importance', 'sevconf')
    add_rank_sum(items, None, 'behaves+importance', 'behaves', 'importance')
    for o in items: o['behaves+importance+sev'] = ranks([o['behaves+importance'] for o in items])[0]  # placeholder replaced below
    r1 = ranks([o['behaves+importance'] for o in items]); r2 = ranks([o['sevconf'] for o in items])
    for o, x, y in zip(items, r1, r2): o['behaves+importance+sev'] = x + y
    keys = ['behaves', 'importance', 'behaves+importance', 'sevconf', 'behaves+sev', 'importance+sev', 'behaves+importance+sev']
    if arm == 'opus': keys += ['prior_haiku', 'prior_opus']
    A = {}
    for k in keys:
        A[k] = {'golden_vs_fp': aucs(items, k, lambda o: o['golden']), 'hc_golden_vs_fp': aucs(items, k, lambda o: o['nhc'] > 0)}
    # thresholds
    def table(key, cuts):
        rows = []
        for t in cuts:
            kept = [o for o in items if o[key] >= t]
            g = sum(o['ngold'] for o in kept); fp = sum(o['fp'] for o in kept); hc = sum(o['nhc'] for o in kept)
            rows.append({'t': t, 'findings': len(kept), 'goldens': g, 'hc_goldens': hc, 'fp': fp,
                         'precision': round(100 * g / (g + fp), 1) if g + fp else None})
        return rows
    cuts = [round(x * 0.25, 2) for x in range(0, 17)]
    T = {k: table(k, cuts) for k in ('behaves', 'importance')}
    T['severity (blocker/fix/consider/info kept: min severity)'] = None
    sevrows = []
    for lab, lim in (('blocker only', 0), ('blocker+fix', 1), ('blocker+fix+consider', 2), ('all', 3)):
        kept = [o for o in items if SEV[o['sev']] <= lim]
        g = sum(o['ngold'] for o in kept); fp = sum(o['fp'] for o in kept)
        sevrows.append({'keep': lab, 'findings': len(kept), 'goldens': g, 'hc_goldens': sum(o['nhc'] for o in kept), 'fp': fp, 'precision': round(100 * g / (g + fp), 1)})
    T['severity (blocker/fix/consider/info kept: min severity)'] = sevrows
    # top-fraction of the combined rank (behaves+importance+sev, behaves+sev)
    top = {}
    for k in ('behaves+sev', 'behaves+importance+sev'):
        srt = sorted(items, key=lambda o: -o[k]); rows = []
        for frac in (1.0, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3):
            kept = srt[:round(len(srt) * frac)]
            g = sum(o['ngold'] for o in kept); fp = sum(o['fp'] for o in kept)
            rows.append({'fraction': frac, 'findings': len(kept), 'goldens': g, 'hc_goldens': sum(o['nhc'] for o in kept), 'fp': fp, 'precision': round(100 * g / (g + fp), 1)})
        top[k] = rows
    res['arms'][arm] = {'findings': len(items), 'goldens': sum(o['ngold'] for o in items), 'hc_goldens': sum(o['nhc'] for o in items),
                        'fp': sum(o['fp'] for o in items), 'auc': A, 'thresholds': T, 'top_fraction_of_rank_sum': top}
    means = {'golden': [o for o in items if o['golden']], 'fp': [o for o in items if o['fp']]}
    res['arms'][arm]['mean_score'] = {k: {q: round(sum(o[q] for o in v) / len(v), 3) for q in ('behaves', 'importance')} | {'n': len(v)} for k, v in means.items()}
    ties = collections.Counter(round(o['behaves'], 1) for o in items)
    res['arms'][arm]['behaves_histogram_0.5_bins'] = dict(sorted(collections.Counter(round(o['behaves'] * 2) / 2 for o in items).items()))

# audit categories, Opus findings
cat = collections.defaultdict(list)
for o in S:
    if o['arm'] == 'opus' and o['audit']: cat[o['audit']].append(o)
res['audit_mean'] = {k: {'n': len(v), 'behaves': round(sum(o['behaves'] for o in v) / len(v), 3), 'importance': round(sum(o['importance'] for o in v) / len(v), 3)} for k, v in cat.items()}
gold = [o for o in S if o['arm'] == 'opus' and o['golden'] and o['audit']]
res['audit_mean']['golden (same PRs: Cal.com and Sentry)'] = {'n': len(gold), 'behaves': round(sum(o['behaves'] for o in gold) / len(gold), 3), 'importance': round(sum(o['importance'] for o in gold) / len(gold), 3)} if gold else None
gp = [o for o in S if o['arm'] == 'opus' and o['golden'] and o['pr'].split('-')[0] in ('cal.com', 'sentry')]
res['audit_mean']['golden (Cal.com and Sentry PRs)'] = {'n': len(gp), 'behaves': round(sum(o['behaves'] for o in gp) / len(gp), 3), 'importance': round(sum(o['importance'] for o in gp) / len(gp), 3)}
# audit AUC: serious = golden or real-defect vs the other audited FP
for arm_k in ('behaves', 'importance', 'sevconf', 'behaves+sev'):
    pass
aud = [o for o in S if o['arm'] == 'opus' and ((o['golden'] and o['pr'].split('-')[0] in ('cal.com', 'sentry')) or o['audit'] in ('real-defect', 'real-minor', 'wrong'))]
ser = lambda o: o['golden'] or o['audit'] == 'real-defect'
res['audit_auc_serious_vs_other'] = {k: round(auc([o[k] for o in aud if ser(o)], [o[k] for o in aud if not ser(o)]), 3) for k in ('behaves', 'importance', 'behaves+importance', 'sevconf', 'behaves+sev', 'prior_haiku', 'prior_opus')}
res['audit_auc_serious_vs_other']['n_serious'] = sum(ser(o) for o in aud); res['audit_auc_serious_vs_other']['n_other'] = sum(not ser(o) for o in aud)
res['no_code_findings'] = sum(not o['have_code'] for o in S)
json.dump(res, open(os.path.join(HERE, 'results.json'), 'w'), indent=1)
print(json.dumps({k: v for k, v in res.items() if k != 'arms'}, indent=1))
for arm in res['arms']:
    a = res['arms'][arm]; print(arm, a['findings'], a['goldens'], a['hc_goldens'], a['fp'])
    for k, v in a['auc'].items(): print(' ', k, v['golden_vs_fp'][0], v['hc_golden_vs_fp'][0])
    print(' mean', a['mean_score'])
    print(' hist', a['behaves_histogram_0.5_bins'])

# finer crossing of Opus's precision (39.8) for Haiku, by top-N of each ranking
cross = {}
hk = [o for o in S if o['arm'] == 'haiku']
for k in ('behaves+sev', 'behaves+importance+sev', 'sevconf', 'behaves', 'importance'):
    srt = sorted(hk, key=lambda o: -o[k]); best = None
    for n in range(len(srt), 0, -1):
        kept = srt[:n]; g = sum(o['ngold'] for o in kept); fp = sum(o['fp'] for o in kept)
        if g / (g + fp) >= 0.398: best = (n, g, sum(o['nhc'] for o in kept), fp, round(100 * g / (g + fp), 1)); break
    cross[k] = dict(zip(('findings_kept', 'goldens', 'hc_goldens', 'fp', 'precision'), best)) if best else None
res['haiku_largest_set_reaching_opus_precision_by_top_n'] = cross
json.dump(res, open(os.path.join(HERE, 'results.json'), 'w'), indent=1)
print(json.dumps(cross, indent=1))
