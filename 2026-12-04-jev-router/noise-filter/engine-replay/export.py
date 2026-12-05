"""Writes the three JSONL files an engine replay script reads: heldout.jsonl, first.jsonl, second-set.jsonl.
One finding per line: run, pr, id, severity, confidence, behaves, importance, label, hc, preExisting, topic.
Joins the cached Jev answers (outside the repository, ~/.cache/jev-noise-filter) to the labelled findings exactly as
the experiments do (../prepare.py, ../heldout/prepare.py, ../second-set/prepare.py and their analyze.py files).
Makes no Jev call. Only ids, labels, severities and scores are written, never code or finding text."""
import csv, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
NF = os.path.join(HERE, '..')
SC = os.path.join(NF, '..', '..', 'martian', 'analysis', '2026-11-11-scorer')
sys.path.insert(0, os.path.join(SC, 'scripts'))
import data  # noqa: E402  (labels: opus(), haiku_fixed(), build(run))
ROOT = os.path.expanduser('~/.cache/jev-noise-filter')
REPLAYS = os.path.join(NF, '..', '..', 'agent-orchestrator', 'replays')


def line(run, pr, id_, sev, conf, a, label, hc, pre, topic):
    return dict(run=run, pr=pr, id=id_, severity=sev, confidence=conf or None, behaves=a['behaves']['score'],
                importance=a['importance']['score'], label=label, hc=hc, preExisting=pre, topic=topic)


def label_of(golden, fp): return 'golden' if golden else ('fp' if fp else 'neither')


def write(name, rows):
    p = os.path.join(HERE, name)
    with open(p, 'w') as f:
        for r in rows: f.write(json.dumps(r, separators=(',', ':')) + '\n')
    print(name, len(rows), 'lines', os.path.getsize(p), 'bytes')


def stored(items_by_pr):
    """(pr, id) -> stored finding fields we export (topic; preExisting is absent from the stored reviews)."""
    return {(data.pr_key(p['row']), it['i']): it for p in items_by_pr.values() for it in p['items']}


def first():
    S = json.load(open(os.path.join(NF, 'states.json')))
    meta = {'opus': stored(data.opus()), 'haiku': stored(data.haiku_fixed())}
    rows = []
    for o in S:
        a = json.load(open(f"{ROOT}/answers/{o['arm']}.{o['pr']}.{o['id']}.json"))['answers']
        it = meta[o['arm']][(o['pr'], o['id'])]
        rows.append(line(o['arm'] + '-high', o['pr'], o['id'], o['sev'], o['conf'], a, label_of(o['golden'], o['fp']),
                         bool(o['hc']), it.get('preExisting'), it.get('topic')))
    return rows


def heldout():
    S = json.load(open(f'{ROOT}/heldout-states.json'))
    meta = {}
    for r in sorted({o['run'] for o in S}):
        data.RUNS['x'] = r; meta[r] = stored(data.build('x'))
    rows = []
    for o in S:
        a = json.load(open(f"{ROOT}/heldout-answers/{o['h']}.json"))
        if 'answers' not in a: continue  # a failed Jev call is left out, as in ../heldout/analyze.py
        it = meta[o['run']][(o['pr'], o['id'])]
        rows.append(line(o['run'], o['pr'], o['id'], o['sev'], o['conf'], a['answers'], label_of(o['golden'], o['fp']),
                         o['nhc'] > 0, it.get('preExisting'), it.get('topic')))
    return rows


def second():
    S = json.load(open(f'{ROOT}/second-set/states.json'))
    tsv = lambda p: list(csv.DictReader(open(os.path.join(REPLAYS, p), encoding='utf8'), delimiter='\t'))
    where = {}  # (version, judged item) -> (event, index of the finding in its run file)
    for r in tsv('judging-2026-11-26/judge-key.tsv'):
        if r['tool'] == 'wachiman':
            ev, n = re.match(r'(\d+-r\d+)-W(\d+)$', r['source_id']).groups(); where[('v1.17', r['item'])] = (ev, int(n))
    for r in tsv('judging-2026-11-26-versions/judge-key.tsv'):
        if r['tool'] in ('v1.4', 'v1.9'):
            ev, n = re.match(r'(\d+-r\d+)-v1\.\d+-(\d+)$', r['source_id']).groups(); where[(r['tool'], r['item'])] = (ev, int(n))
    rundir = {'v1.17': 'runs-2026-11-26-events', 'v1.9': 'runs-2026-11-26-v1.9.0', 'v1.4': 'runs-2026-11-26-v1.4.0'}
    label = {'real': 'golden', 'style': 'fp', 'false': 'fp', 'unsure': 'neither'}
    rows = []
    for o in S:
        a = json.load(open(f"{ROOT}/second-set/answers/{o['h']}.json"))['answers']
        ev, n = where[(o['run'], o['id'])]
        fi = json.load(open(os.path.join(REPLAYS, rundir[o['run']], f'{ev}.json')))['findings'][n - 1]
        rows.append(line(o['run'], o['pr'], o['id'], o['sev'], o['conf'], a, label[o['verdict']], False, fi.get('preExisting'), fi.get('topic')))
    return rows


if __name__ == '__main__':
    write('first.jsonl', first()); write('heldout.jsonl', heldout()); write('second-set.jsonl', second())
