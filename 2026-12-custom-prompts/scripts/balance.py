"""Join blind verdicts with the pool key and runs/costs.tsv; print per-arm balance."""
import csv, glob, collections, sys
key = {r['item_id']: r for r in csv.DictReader(open('judging/pool-key.tsv'), delimiter='\t')}
ver = {}
for f in glob.glob('judging/verdicts-*.tsv'):
    for r in csv.DictReader(open(f), delimiter='\t'):
        ver[r['item_id']] = r
def norm(arm): return arm.replace('-isolated', '')
cost = collections.defaultdict(float); runs = collections.defaultdict(set)
for row in csv.reader(open('runs/costs.tsv'), delimiter='\t'):
    case, arm = row[0], row[1]
    if arm in ('C-dev', 'C-std'): continue  # contaminated
    base, _, rep = arm.partition('.')
    a = norm(base); s = 'demo' if case.startswith('s-') else 'hard'
    cost[(s, a)] += float(row[2]); runs[(s, a)].add((case, rep or 'r1'))
stat = collections.defaultdict(lambda: collections.Counter())
clusters = collections.defaultdict(set); keys = collections.defaultdict(set)
for iid, k in key.items():
    v = ver.get(iid)
    if not v: print('missing verdict', iid, file=sys.stderr); continue
    s = 'demo' if k['set'] != 'hard' else 'hard'; a = norm(k['arm'])
    stat[(s, a)][v['verdict']] += 1; stat[(s, a)]['items'] += 1
    if v['verdict'] in ('real', 'real-minor'):
        clusters[(s, a)].add((k['case'], v['cluster'], v['verdict']))
    if v['matches_known'] not in ('-', ''):
        keys[(s, a)].add((k['case'], v['matches_known']))
print('set\tarm\truns\tcost\titems\treal\tminor\tstyle\tfalse\tunver\tdistinct_real\tdistinct_minor\tkey_hits\tcost_per_distinct_real_or_minor')
for sa in sorted(set(stat) | set(cost)):
    c = stat[sa]; cl = clusters[sa]
    dr = len({x for x in cl if x[2] == 'real'}); dm = len({(x[0], x[1]) for x in cl}) - dr
    n = dr + dm
    print(f"{sa[0]}\t{sa[1]}\t{len(runs[sa])}\t{cost[sa]:.2f}\t{c['items']}\t{c['real']}\t{c['real-minor']}\t{c['style']}\t{c['false']}\t{c['unverifiable']}\t{dr}\t{dm}\t{len(keys[sa])}\t{(cost[sa]/n if n else float('nan')):.2f}")
