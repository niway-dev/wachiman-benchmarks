"""What does a bottom-X% cut hide? Reads the cached states and Jev answers of ../ and ../heldout/ (read only),
the audit labels and the judge output, writes results.json. No model calls.
Scores as in ../analyze.py and ../heldout/analyze.py: R1 = rank(behaves) + rank(sevconf), R2 = rank(behaves + importance)
+ rank(sevconf), sev = sevconf alone; ranks over all findings of the run, average ranks for ties (ranks() copied from there:
importing those files would rewrite their results.json).
Ties at the cut: a group of findings tied at the boundary is split pro rata (expected counts, random tie-break), so
counts can be fractional. Listings mark boundary ties."""
import csv, json, os, sys, collections
HERE = os.path.dirname(os.path.abspath(__file__))
NF = os.path.join(HERE, '..')
MART = os.path.join(NF, '..', '..', 'martian')
SC = os.path.join(MART, 'analysis', '2026-11-11-scorer')
sys.path.insert(0, os.path.join(SC, 'scripts'))
import data
CACHE = os.path.expanduser('~/.cache/jev-noise-filter')
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2}
CUTS = (0.2, 0.3, 0.4, 0.5)
RULES = ('R1', 'R2', 'sev')

def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]: j += 1
        for k in range(i, j + 1): r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r

def score(items):
    for o in items: o['sevconf'] = -(SEV[o['sev']] * 3 + CONF[o['conf']])
    rb, rs = ranks([o['behaves'] for o in items]), ranks([o['sevconf'] for o in items])
    rbi = ranks([o['behaves'] + o['importance'] for o in items])
    for o, a, b, c in zip(items, rb, rs, rbi): o['R1'] = a + b; o['R2'] = c + b; o['sev'] = o['sevconf']; o['sevname'] = o['sev_name'] if 'sev_name' in o else None

def weights(items, key, frac):
    """Per finding: share hidden (1, 0 or pro rata at the boundary tie group) when the bottom round(n*frac) are hidden."""
    n = len(items); N = round(n * frac); w = [0.0] * n
    idx = sorted(range(n), key=lambda i: items[i][key]); left = N; i = 0
    while i < n and left > 0:
        j = i
        while j + 1 < n and items[idx[j + 1]][key] == items[idx[i]][key]: j += 1
        g = j - i + 1; take = min(g, left)
        for k in range(i, j + 1): w[idx[k]] = take / g
        left -= take; i = j + 1
    return w, N

# ---- load the Opus and Haiku arms (first experiment) ----
S1 = json.load(open(os.path.join(NF, 'states.json')))
arms = {}
for o in S1:
    a = json.load(open(f"{CACHE}/answers/{o['arm']}.{o['pr']}.{o['id']}.json"))
    o['behaves'] = a['answers']['behaves']['score']; o['importance'] = a['answers']['importance']['score']
    o['title'] = o['state'].split('\nTitle: ', 1)[1].split('\n', 1)[0]
    o['sev_name'] = o['sev']
    arms.setdefault(o['arm'], []).append(o)
for k in arms:
    # keep the severity name before 'sev' is replaced by its numeric score
    names = [o['sev'] for o in arms[k]]
    score(arms[k])
    for o, nm in zip(arms[k], names): o['sevname'] = nm
    for o in arms[k]: o['key'] = (o['pr'], o['id'])

# ---- golden text and judge fields for Opus and Haiku (same joins as ../prepare.py) ----
def goldtext(run, fix_dir):
    base = data.MARTIAN + '/runs/' + data.RUNS[run] + '/data'
    ev = json.load(open(base + '/evaluations/wachiman.json')); P = data.build(run, fix_dir); out = {}
    for u, p in P.items():
        d = ev
        e = ev[u]['wachiman']
        if fix_dir and u in data.FIXED_URLS: e = json.load(open(fix_dir + '/data/evaluations/wachiman.json'))[u]['wachiman']
        pr = data.pr_key(p['row'])
        for g in e['true_positives']:
            m = data._match(p['items'], g['matched_candidate'])
            if len(m) == 1: out.setdefault((pr, m[0]['i']), []).append({'severity': g['severity'], 'category': g['category'], 'text': g['golden_comment']})
        for it in p['items']: out.setdefault(('meta', pr, it['i']), (it['topic'], it['title'], it['body']))
    return out
GT = {'opus': goldtext('opus', data.MARTIAN + '/runs/' + data.FIX), 'haiku': goldtext('haiku', os.path.abspath(data.HAIKU_FIX))}
AUD = {(r['pr'], int(r['id'])): r for r in csv.DictReader(open(f'{SC}/audit/audit.csv'))}
AUDTXT = {}
for f in os.listdir(f'{SC}/audit/outputs'):
    d = json.load(open(f'{SC}/audit/outputs/{f}'))
    for a in d['audits']: AUDTXT[(d['pr'], a['id'])] = a

def cat(o):
    if o['golden']: return 'golden'
    if o['fp']: return o['audit'] or 'fp_unaudited'
    return 'neither'

def pct(a, b): return round(100 * a / b, 1) if b else None

def table(items, key, frac, withcat):
    w, N = weights(items, key, frac)
    hid = collections.defaultdict(float); tot = collections.defaultdict(float)
    def add(name, wt, amount):
        tot[name] += amount; hid[name] += wt * amount
    for o, wt in zip(items, w):
        add('findings', wt, 1); add('goldens', wt, o['ngold']); add('hc_goldens', wt, o['nhc']); add('fp', wt, 1 if o['fp'] else 0)
        if withcat: add('cat:' + cat(o), wt, 1)
    r = {'hidden_findings': N}
    for name in tot:
        r[name] = {'hidden': round(hid[name], 1), 'total': tot[name], 'hidden_pct': pct(hid[name], tot[name])}
    kg = tot['goldens'] - hid['goldens']; kf = tot['fp'] - hid['fp']
    r['precision_kept'] = pct(kg, kg + kf); r['precision_all'] = pct(tot['goldens'], tot['goldens'] + tot['fp'])
    return r

res = {'note': 'bottom X% hidden by rule; counts are expected values when a tie group straddles the cut', 'cuts': CUTS}
res['opus_audit_categories'] = {'opus': {}}
# 1. Opus high with audit categories
op = arms['opus']
res['opus_with_audit'] = {'counts': dict(collections.Counter(cat(o) for o in op)),
                          'tables': {rule: {str(c): table(op, rule, c, True) for c in CUTS} for rule in RULES}}
del res['opus_audit_categories']
# 2. every arm
runs = {'opus-high': arms['opus'], 'haiku-high': arms['haiku']}
H = json.load(open(f'{CACHE}/heldout-states.json'))
byrun = collections.OrderedDict()
for o in H:
    a = json.load(open(f"{CACHE}/heldout-answers/{o['h']}.json"))
    if 'answers' not in a: continue
    o['behaves'] = a['answers']['behaves']['score']; o['importance'] = a['answers']['importance']['score']
    o['sev_name'] = o['sev']
    byrun.setdefault(o['run'], []).append(o)
for r, it in byrun.items():
    names = [o['sev'] for o in it]; score(it)
    for o, nm in zip(it, names): o['sevname'] = nm
    runs['heldout:' + r[5:]] = it
res['per_arm'] = {}
for name, it in runs.items():
    res['per_arm'][name] = {'findings': len(it), 'goldens': sum(o['ngold'] for o in it), 'hc_goldens': sum(o['nhc'] for o in it),
                            'fp': sum(1 for o in it if o['fp']),
                            'cuts': {rule: {str(c): {k: v for k, v in table(it, rule, c, False).items() if k in ('hidden_findings', 'goldens', 'hc_goldens', 'precision_kept', 'precision_all')} for c in CUTS} for rule in RULES}}
# pooled over the nine held-out runs
ho = [n for n in runs if n.startswith('heldout:')]
res['heldout_pooled'] = {}
for rule in RULES:
    res['heldout_pooled'][rule] = {}
    for c in CUTS:
        hg = tg = hh = th = hf = tf = 0.0
        for n in ho:
            t = table(runs[n], rule, c, False)
            hg += t['goldens']['hidden']; tg += t['goldens']['total']; hh += t['hc_goldens']['hidden']; th += t['hc_goldens']['total']
            hf += t['fp']['hidden']; tf += t['fp']['total']
        res['heldout_pooled'][rule][str(c)] = {'goldens_hidden': round(hg, 1), 'goldens_total': tg, 'goldens_hidden_pct': pct(hg, tg),
            'hc_hidden': round(hh, 1), 'hc_total': th, 'hc_hidden_pct': pct(hh, th), 'fp_hidden_pct': pct(hf, tf),
            'precision_kept': pct(tg - hg, tg - hg + tf - hf), 'precision_all': pct(tg, tg + tf)}

# 3 and 4. listings at the 30% cut by R1
def listing(arm, rule, frac, pick):
    it = runs[arm]; w, N = weights(it, rule, frac); out = []
    for o, wt in zip(it, w):
        if wt > 0 and pick(o):
            pr, i = o['pr'], o['id']; i = int(i)
            meta = GT[arm.split('-')[0]].get(('meta', pr, i))
            gold = GT[arm.split('-')[0]].get((pr, i), [])
            row = {'pr': pr, 'id': i, 'finding_severity': o['sevname'], 'confidence': o['conf'], 'behaves': o['behaves'], 'importance': o['importance'],
                   'R1': o['R1'], 'R1_rank_of': len(it), 'hidden_weight': round(wt, 2), 'boundary_tie': wt < 1, 'topic': meta[0] if meta else None, 'title': o['title'],
                   'goldens': [{'severity': g['severity'], 'category': g['category'], 'text': g['text']} for g in gold]}
            if o['audit']:
                a = AUDTXT.get((pr, i), {}); row['audit'] = {'verdict': o['audit'], 'would_fix': AUD[(pr, i)]['fix'], 'kind': AUD[(pr, i)]['kind'], 'claim': a.get('claim')}
            out.append(row)
    return sorted(out, key=lambda r: (r['R1'], r['pr'], r['id'])), N
res['listings_30pct_R1'] = {}
for arm in ('opus-high', 'haiku-high'):
    gl, N = listing(arm, 'R1', 0.3, lambda o: o['golden'])
    res['listings_30pct_R1'][arm] = {'hidden_findings': N, 'hidden_golden_findings': gl, 'hidden_hc_golden_findings': [r for r in gl if any(g['severity'].lower() in ('high', 'critical') for g in r['goldens'])]}
rl, _ = listing('opus-high', 'R1', 0.3, lambda o: o['audit'] == 'real-defect')
res['listings_30pct_R1']['opus-high']['hidden_audited_real_missing'] = rl

# pattern: composition of hidden against kept goldens at 30% R1 (golden findings, definite hidden + weighted)
def comp(arm):
    it = runs[arm]; w, N = weights(it, 'R1', 0.3); hid = collections.defaultdict(float); tot = collections.defaultdict(float)
    for o, wt in zip(it, w):
        if not o['golden']: continue
        gt = GT[arm.split('-')[0]].get((o['pr'], int(o['id'])), [])
        feats = ['finding_sev:' + o['sevname'], 'golden_sev:' + max((g['severity'] for g in gt), key=lambda s: ['low', 'medium', 'high', 'critical'].index(s.lower()), default='?').lower(),
                 'golden_cat:' + (gt[0]['category'] if gt else '?'), 'behaves:' + str(int(o['behaves'] + 0.5)), 'importance:' + str(int(o['importance'] + 0.5))]
        for f in feats: tot[f] += 1; hid[f] += wt
    return {f: {'hidden': round(hid[f], 1), 'total': tot[f], 'hidden_pct': pct(hid[f], tot[f])} for f in sorted(tot)}
res['golden_findings_hidden_by_feature_30pct_R1'] = {a: comp(a) for a in ('opus-high', 'haiku-high')}
# median Jev scores of hidden goldens against kept goldens
res['jev_score_means_30pct_R1'] = {}
for arm in ('opus-high', 'haiku-high'):
    it = runs[arm]; w, _ = weights(it, 'R1', 0.3)
    g = lambda sel: [o for o, wt in zip(it, w) if o['golden'] and sel(wt)]
    mean = lambda L, k: round(sum(o[k] for o in L) / len(L), 2) if L else None
    res['jev_score_means_30pct_R1'][arm] = {'hidden_golden': {'n': len(g(lambda x: x > 0)), 'behaves': mean(g(lambda x: x > 0), 'behaves'), 'importance': mean(g(lambda x: x > 0), 'importance')},
                                            'kept_golden': {'n': len(g(lambda x: x == 0)), 'behaves': mean(g(lambda x: x == 0), 'behaves'), 'importance': mean(g(lambda x: x == 0), 'importance')}}
json.dump(res, open(os.path.join(HERE, 'results.json'), 'w'), indent=1)
print('ok')
