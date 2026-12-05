"""Join blind verdicts with the pool key and runs/costs.tsv; print per-arm balance.

usage: scripts/balance.py            (reads judging/ and runs/costs.tsv of this folder)
The functions below are reused by scripts/rerun.py to score a rerun with the same rules.
"""
import csv, glob, collections, os, sys

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..")))
HEADER = ("set\tarm\truns\tcost\titems\treal\tminor\tstyle\tfalse\tunver\tdistinct_real\tdistinct_minor\tkey_hits"
          "\tcost_per_distinct_real_or_minor")


def norm(arm):
    return arm.replace('-isolated', '')


def read_tsv(path):
    with open(path) as f:
        return list(csv.DictReader(f, delimiter='\t'))


def load_key(path=None):
    return {r['item_id']: r for r in read_tsv(path or os.path.join(HERE, 'judging', 'pool-key.tsv'))}


def load_verdicts(paths=None):
    ver = {}
    for p in (paths if paths is not None else glob.glob(os.path.join(HERE, 'judging', 'verdicts-*.tsv'))):
        for r in read_tsv(p):
            ver[r['item_id']] = r
    return ver


def load_costs(path=None):
    with open(path or os.path.join(HERE, 'runs', 'costs.tsv')) as f:
        return list(csv.reader(f, delimiter='\t'))


def _set_of(case):
    return 'demo' if case.startswith('s-') else 'hard'


def balance_rows(key, ver, cost_rows, cases=None, quiet=False):
    """Per (set, arm) totals. `cases` limits both costs and findings to those cases."""
    cost = collections.defaultdict(float); runs = collections.defaultdict(set)
    for row in cost_rows:
        case, arm = row[0], row[1]
        if arm in ('C-dev', 'C-std'): continue  # contaminated
        if cases is not None and case not in cases: continue
        try: value = float(row[2])
        except ValueError: continue             # CAPTURE_FAILED
        base, _, rep = arm.partition('.')
        a = norm(base); s = _set_of(case)
        cost[(s, a)] += value; runs[(s, a)].add((case, rep or 'r1'))
    stat = collections.defaultdict(lambda: collections.Counter())
    clusters = collections.defaultdict(set); keys = collections.defaultdict(set)
    for iid, k in key.items():
        if cases is not None and k['case'] not in cases: continue
        v = ver.get(iid)
        if not v:
            if not quiet: print('missing verdict', iid, file=sys.stderr)
            continue
        s = 'demo' if k['set'] != 'hard' else 'hard'; a = norm(k['arm'])
        stat[(s, a)][v['verdict']] += 1; stat[(s, a)]['items'] += 1
        if v['verdict'] in ('real', 'real-minor'):
            clusters[(s, a)].add((k['case'], v['cluster'], v['verdict']))
        if v['matches_known'] not in ('-', ''):
            keys[(s, a)].add((k['case'], v['matches_known']))
    out = {}
    for sa in set(stat) | set(cost):
        c = stat[sa]; cl = clusters[sa]
        dr = len({x for x in cl if x[2] == 'real'}); dm = len({(x[0], x[1]) for x in cl}) - dr
        out[sa] = dict(runs=len(runs[sa]), cost=cost[sa], items=c['items'], real=c['real'], minor=c['real-minor'],
                       style=c['style'], false=c['false'], unver=c['unverifiable'], distinct_real=dr,
                       distinct_minor=dm, key_hits=len(keys[sa]))
    return out


def recall(key, ver, cases=None):
    """Distinct (case, cluster) real or real-minor findings per (set, arm): the mean over single passes
    (one repeat of every case) against the union over all passes."""
    per = collections.defaultdict(lambda: collections.defaultdict(set))
    for iid, k in key.items():
        if cases is not None and k['case'] not in cases: continue
        v = ver.get(iid)
        s = 'demo' if k['set'] != 'hard' else 'hard'; a = norm(k['arm'])
        per[(s, a)][k['repeat']]  # a pass exists even when it found nothing
        if v and v['verdict'] in ('real', 'real-minor'):
            per[(s, a)][k['repeat']].add((k['case'], v['cluster']))
    out = {}
    for sa, passes in per.items():
        union = set().union(*passes.values())
        out[sa] = {'one_pass': sum(len(p) for p in passes.values()) / len(passes), 'all_passes': len(union),
                   'passes': len(passes)}
    return out


def fmt_row(sa, r):
    n = r['distinct_real'] + r['distinct_minor']
    cpd = f"{(r['cost'] / n if n else float('nan')):.2f}"
    return (f"{sa[0]}\t{sa[1]}\t{r['runs']}\t{r['cost']:.2f}\t{r['items']}\t{r['real']}\t{r['minor']}\t{r['style']}\t"
            f"{r['false']}\t{r['unver']}\t{r['distinct_real']}\t{r['distinct_minor']}\t{r['key_hits']}\t{cpd}")


def main():
    rows = balance_rows(load_key(), load_verdicts(), load_costs())
    print(HEADER)
    for sa in sorted(rows):
        print(fmt_row(sa, rows[sa]))


if __name__ == "__main__":
    main()
