"""Union of several judged runs, filtered by the frozen R1 rule (Jev `behaves` rank + severity-then-confidence rank).
Offline: reads the judge labels (martian data.py + the evaluations for golden identity) and the cached Jev answers.
Writes results.json next to this file. See README.md for definitions."""
import json, os, sys, re, itertools, collections, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
NF = os.path.join(HERE, '..')
SC = os.path.join(NF, '..', '..', 'martian', 'analysis', '2026-11-11-scorer')
sys.path.insert(0, os.path.join(SC, 'scripts'))
import data
ROOT = os.path.expanduser('~/.cache/jev-noise-filter')
SEV = {'blocker': 0, 'fix': 1, 'consider': 2, 'info': 3}; CONF = {'high': 0, 'medium': 1, 'low': 2}
LINE_WINDOW, TITLE_JACCARD = 5, 0.25   # fixed before looking at results

# name -> (how to build, where the Jev answers are, $ per PR from martian/models.md)
RUNS = {
 'opus-high-r1':   dict(build=lambda: data.opus(), arm='opus', usd=0.50),            # "about $0.50"
 'opus-high-r2':   dict(run='2026-11-12-v1.9.0-opus-5-5-high-r2', usd=0.51),
 'opus-high-r3':   dict(run='2026-11-12-v1.9.0-opus-5-5-high-r3', usd=0.51),
 'sonnet-high-r1': dict(run='2026-11-11-v1.9.0-sonnet-5-5-high', usd=0.36),
 'sonnet-high-r2': dict(run='2026-11-12-v1.9.0-sonnet-5-5-high-r2', usd=0.34),
 'sonnet-high-r3': dict(run='2026-11-12-v1.9.0-sonnet-5-5-high-r3', usd=0.34),
 'haiku-high':     dict(build=lambda: data.haiku_fixed(), arm='haiku', usd=0.19),
 'haiku-high-opus-verifier': dict(run='2026-11-10-v1.10.0-haiku-5-5-high-opus-verifier', usd=0.57),  # run metrics.json: $0.572/PR (not in models.md)
}
FAMILY = {'sonnet': ['sonnet-high-r1', 'sonnet-high-r2', 'sonnet-high-r3'], 'opus': ['opus-high-r1', 'opus-high-r2', 'opus-high-r3'],
          'haiku': ['haiku-high', 'haiku-high-opus-verifier']}
TARGET_RUNS = {'sonnet': FAMILY['sonnet'], 'opus': FAMILY['opus'], 'haiku': ['haiku-high']}   # runs whose mean unfiltered precision is the target


def ranks(v):
    order = sorted(range(len(v)), key=lambda i: v[i]); r = [0.0] * len(v); i = 0
    while i < len(order):
        j = i
        while j + 1 < len(order) and v[order[j + 1]] == v[order[i]]: j += 1
        for k in range(i, j + 1): r[order[k]] = (i + j) / 2 + 1
        i = j + 1
    return r

def set_r1(items):
    ra, rb = ranks([o['behaves'] for o in items]), ranks([o['sevconf'] for o in items])
    for o, a, b in zip(items, ra, rb): o['R1'] = a + b

def order(items):  # label-free deterministic order: R1, then severity-confidence, behaves, then position
    return sorted(items, key=lambda o: (-o['R1'], -o['sevconf'], -o['behaves'], o['pr'], o['path'], o['line'], o['i']))


# ---- load runs with golden identity and Jev scores
S1 = json.load(open(os.path.join(NF, 'states.json')))
S1 = {(o['arm'], o['pr'], int(o['id'])): o for o in S1}
S2 = {(o['run'], o['pr'], int(o['id'])): o for o in json.load(open(f'{ROOT}/heldout-states.json'))}

def evaluations(spec):
    """Per PR url -> evaluation dict, same file selection as data.build."""
    if 'run' in spec: base = data.MARTIAN + '/runs/' + spec['run'] + '/data'; fix = None
    elif spec['arm'] == 'opus': base = data.MARTIAN + '/runs/' + data.RUNS['opus'] + '/data'; fix = data.MARTIAN + '/runs/' + data.FIX
    else: base = data.MARTIAN + '/runs/' + data.RUNS['haiku'] + '/data'; fix = os.path.abspath(data.HAIKU_FIX)
    ev = json.load(open(base + '/evaluations/wachiman.json')); out = {}
    for u in ev:
        e = ev[u]['wachiman']
        if fix and u in data.FIXED_URLS: e = json.load(open(fix + '/data/evaluations/wachiman.json'))[u]['wachiman']
        out[u] = e
    return out

def load(name):
    spec = RUNS[name]
    if 'run' in spec: data.RUNS['x'] = spec['run']; P = data.build('x')
    else: P = spec['build']()
    ev = evaluations(spec); items = []; missing = 0
    for u, p in P.items():
        row = p['row']; pr = data.pr_key(row); its = p['items']
        for it in its: it['gids'] = []
        for g in ev[u]['true_positives']:
            m = data._match(its, g['matched_candidate'])
            if m: m[0]['gids'].append((u, g['golden_comment'], g['severity'].lower()))
        for it in its:
            assert len(it['gids']) == len(it['golds'])
            if 'run' in spec: st = S2[(spec['run'], pr, it['i'])]; a = json.load(open(f"{ROOT}/heldout-answers/{st['h']}.json"))
            else:
                st = S1[(spec['arm'], pr, it['i'])]; a = json.load(open(f"{ROOT}/answers/{spec['arm']}.{pr}.{it['i']}.json"))
            if 'answers' not in a: missing += 1; continue
            items.append(dict(run=name, pr=pr, i=it['i'], path=it['path'] or '', line=it['line'], title=it['title'], sev=it['sev'],
                              sevconf=-(SEV[it['sev']] * 3 + CONF[it['conf']]), behaves=a['answers']['behaves']['score'],
                              gids={(g[0], g[1]) for g in it['gids']}, hc={(g[0], g[1]) for g in it['gids'] if g[2] in ('high', 'critical')},
                              fp=bool(it['fp'])))
    return items, missing

RUN = {}; MISSING = {}
for n in RUNS:
    RUN[n], MISSING[n] = load(n); set_r1(RUN[n])
ALLG = {g for n in RUN for o in RUN[n] for g in o['gids']}; ALLHC = {g for n in RUN for o in RUN[n] for g in o['hc']}


# ---- metrics and merge
def metrics(items):
    G = set().union(*[o['gids'] for o in items]) if items else set(); H = set().union(*[o['hc'] for o in items]) if items else set()
    fp = sum(o['fp'] for o in items); n = len(items)
    return dict(findings=n, goldens=len(G), hc_goldens=len(H), fp=fp, precision=round(100 * len(G) / n, 1) if n else None,
                precision_benchmark=round(100 * len(G) / (len(G) + fp), 1) if G or fp else None)

def tokens(t): return {w for w in re.findall(r'[a-z0-9_]+', t.lower()) if len(w) > 2}
def same(a, b, title_jaccard):
    if a['pr'] != b['pr'] or a['path'] != b['path'] or abs(a['line'] - b['line']) > LINE_WINDOW: return False
    if title_jaccard is None: return True
    ta, tb = tokens(a['title']), tokens(b['title'])
    return bool(ta | tb) and len(ta & tb) / len(ta | tb) >= title_jaccard

def merge(names, title_jaccard=TITLE_JACCARD, inherit=True):
    """Concatenate the runs, cluster cross-run duplicates, keep the copy with the higher R1 of the concatenated pool.
    A cluster takes at most one finding per run (greedy from the best-ranked finding). The kept copy inherits the
    goldens of the whole cluster (inherit=True) so a golden matched only by the dropped copy is not lost."""
    pool = [dict(o) for n in names for o in RUN[n]]
    # R1 within the pool, to choose the keeper (the final R1 is recomputed after dedup)
    set_r1(pool); pool = order(pool)
    bypr = collections.defaultdict(list)
    for o in pool: bypr[o['pr']].append(o)
    kept = []; dup = 0; used = set()
    for o in pool:
        if id(o) in used: continue
        used.add(id(o)); cl = [o]; runs = {o['run']}
        for p in bypr[o['pr']]:
            if id(p) in used or p['run'] in runs: continue
            if same(o, p, title_jaccard): used.add(id(p)); cl.append(p); runs.add(p['run']); dup += 1
        k = dict(o)
        if inherit:
            k['gids'] = set().union(*[c['gids'] for c in cl]); k['hc'] = set().union(*[c['hc'] for c in cl])
            k['fp'] = (not k['gids']) and any(c['fp'] for c in cl)
        kept.append(k)
    set_r1(kept)
    return kept, len(pool), dup

def topk(items, K): return order(items)[:K]

def avg(rows):
    keys = [k for k in rows[0] if isinstance(rows[0][k], (int, float))]
    return {k: round(sum(r[k] for r in rows if r[k] is not None) / len(rows), 2) for k in keys}

def family_of(names): return next(f for f, v in FAMILY.items() if names[0] in v)

def single_mean(names, K=None):
    rows = []
    for n in names:
        it = RUN[n] if K is None else topk(RUN[n], K)
        rows.append(metrics(it))
    return avg(rows)

def target_precision(fam):
    return sum(metrics(RUN[n])['precision'] for n in TARGET_RUNS[fam]) / len(TARGET_RUNS[fam])

def evaluate(names, title_jaccard=TITLE_JACCARD, inherit=True, subsets=None):
    """One combination (list of runs) -> metrics. subsets: list of run-name tuples whose results are averaged (all pairs)."""
    fam = family_of(names); tgt = target_precision(fam); rows = []
    for sub in (subsets or [tuple(names)]):
        kept, raw, dup = merge(list(sub), title_jaccard, inherit)
        ordk = order(kept); G = set(); H = set(); fpc = 0; Kp = 0; best = None
        for k, o in enumerate(ordk, 1):
            G |= o['gids']; H |= o['hc']; fpc += o['fp']
            if 100 * len(G) / k >= tgt - 1e-9: Kp = k
        single_n = round(sum(len(RUN[n]) for n in sub) / len(sub))
        r = dict(raw_findings=raw, duplicates_removed=dup, **{'merged_' + k: v for k, v in metrics(kept).items()})
        for tag, K in (('at_precision_target', Kp), ('same_budget', single_n)):
            m = metrics(topk(kept, K)); r.update({f'{tag}_K': K} | {f'{tag}_{k}': v for k, v in m.items()})
        s_all = single_mean(sub)
        r.update({'single_' + k: v for k, v in s_all.items()})
        s_k = single_mean(sub, Kp); r.update({'single_filtered_at_precision_K_' + k: v for k, v in s_k.items()})
        r['target_precision'] = round(tgt, 1)
        rows.append(r)
    out = avg(rows); out['n_subsets'] = len(rows); out['runs'] = list(names)
    out['usd_per_pr_sum'] = round(sum(RUNS[n]['usd'] for n in names) / (1 if subsets is None else 1) if subsets is None else sum(sum(RUNS[n]['usd'] for n in sub) for sub in subsets) / len(subsets), 2)
    return out

COMBOS = {
 'Sonnet high r1+r2': (['sonnet-high-r1', 'sonnet-high-r2'], None),
 'Sonnet high r1+r2+r3': (['sonnet-high-r1', 'sonnet-high-r2', 'sonnet-high-r3'], None),
 'Sonnet high, all 3 pairs averaged': (['sonnet-high-r1', 'sonnet-high-r2', 'sonnet-high-r3'], list(itertools.combinations(FAMILY['sonnet'], 2))),
 'Opus high r1+r2': (['opus-high-r1', 'opus-high-r2'], None),
 'Opus high r1+r2+r3': (['opus-high-r1', 'opus-high-r2', 'opus-high-r3'], None),
 'Opus high, all 3 pairs averaged': (['opus-high-r1', 'opus-high-r2', 'opus-high-r3'], list(itertools.combinations(FAMILY['opus'], 2))),
 'Haiku high + Haiku-with-verifier': (['haiku-high', 'haiku-high-opus-verifier'], None),
}
res = {'definitions': {'precision': 'unique goldens matched by the kept findings / kept findings',
                       'precision_benchmark': 'unique goldens / (unique goldens + judge-FP kept findings), the benchmark definition',
                       'dedup': f'same PR, same file, |line difference| <= {LINE_WINDOW}, title word-Jaccard >= {TITLE_JACCARD}; one finding per run per cluster; keeper = higher R1 of the concatenated pool; keeper inherits cluster goldens; R1 recomputed after dedup',
                       'K_at_precision_target': "largest K whose top-K by R1 has precision >= the family's mean single-run unfiltered precision",
                       'same_budget': "K = mean finding count of the runs in the combination",
                       'order tie-break': 'R1, severity-confidence, behaves, then PR/path/line (no labels)'},
       'universe': {'goldens': len(ALLG), 'hc_goldens': len(ALLHC)},
       'missing_jev_answers': MISSING,
       'single_runs': {n: metrics(RUN[n]) | {'usd_per_pr': RUNS[n]['usd']} for n in RUN},
       'target_precision': {f: round(target_precision(f), 1) for f in FAMILY},
       'combos': {}}
for lab, (names, subs) in COMBOS.items(): res['combos'][lab] = evaluate(names, subsets=subs)

# dedup validation: cross-run pairs that matched the same golden vs pairs the rule merges
val = {}
for fam, ns in (('sonnet', FAMILY['sonnet']),):
    pa = ps = pb = 0; sameg = 0; rule_same = 0; rule_diffg = 0
    for a, b in itertools.combinations(ns, 2):
        for x in RUN[a]:
            for y in RUN[b]:
                if x['pr'] != y['pr']: continue
                shared = bool(x['gids'] & y['gids']); r = same(x, y, TITLE_JACCARD)
                sameg += shared; rule_same += shared and r
                rule_diffg += r and not shared and bool(x['gids'] or y['gids'])
    val[fam] = dict(pairs_sharing_a_golden=sameg, of_which_merged_by_rule=rule_same, merged_pairs_with_a_golden_but_different=rule_diffg)
res['dedup_validation_sonnet'] = val
# sensitivity of the key combination to the dedup rule
sens = {}
for lab, tj, inh in (('title>=0.25, inherit (main)', TITLE_JACCARD, True), ('title>=0.25, no inherit', TITLE_JACCARD, False), ('no title test, inherit', None, True), ('title>=0.5, inherit', 0.5, True), ('no dedup', 2.0, True)):
    sens[lab] = {n: evaluate(c, tj, inh, s) for n, (c, s) in COMBOS.items() if n in ('Sonnet high r1+r2+r3', 'Sonnet high, all 3 pairs averaged')}
res['dedup_sensitivity'] = {k: {c: {x: v[x] for x in ('merged_findings', 'merged_goldens', 'merged_hc_goldens', 'merged_precision', 'at_precision_target_K', 'at_precision_target_goldens', 'at_precision_target_hc_goldens', 'same_budget_goldens', 'same_budget_hc_goldens')} for c, v in d.items()} for k, d in sens.items()}
json.dump(res, open(os.path.join(HERE, 'results.json'), 'w'), indent=1)
print('universe', res['universe'], 'missing', MISSING)
print(json.dumps({n: (m['findings'], m['goldens'], m['hc_goldens'], m['precision'], m['precision_benchmark']) for n, m in res['single_runs'].items()}))
print(res['target_precision'], res['dedup_validation_sonnet'])
for lab, c in res['combos'].items():
    print(lab, {k: c[k] for k in ('raw_findings', 'merged_findings', 'merged_goldens', 'merged_hc_goldens', 'merged_precision', 'at_precision_target_K', 'at_precision_target_goldens', 'at_precision_target_hc_goldens', 'at_precision_target_precision', 'same_budget_K', 'same_budget_goldens', 'same_budget_hc_goldens', 'same_budget_precision', 'single_findings', 'single_goldens', 'single_hc_goldens', 'single_precision', 'single_filtered_at_precision_K_goldens', 'single_filtered_at_precision_K_hc_goldens', 'usd_per_pr_sum')})
print(json.dumps(res['dedup_sensitivity'], indent=0)[:2500])
