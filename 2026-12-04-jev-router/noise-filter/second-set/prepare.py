"""Second set: Wachiman findings on 10 agent-orchestrator pull requests, with the blind judge's verdict per finding.
Builds one state per finding (identical text layout to ../prepare.py) into the cache directory, not the repository.
Labels: agent-orchestrator/replays/judging-2026-11-26 (v1.17 findings, 'events') and judging-2026-11-26-versions
(v1.4 and v1.9 findings). The v1.17 findings were judged a second time in the versions set; the first judgement is used
here, the second is kept as `verdict2` for an agreement check."""
import csv, json, os, re, glob, hashlib, collections, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
REPLAYS = os.path.join(HERE, '..', '..', '..', 'agent-orchestrator', 'replays')
ROOT = os.path.expanduser('~/.cache/jev-noise-filter/second-set')
SRC = os.path.join(ROOT, 'src'); os.makedirs(SRC, exist_ok=True)
REPO = 'OrchestratorInc/agent-orchestrator'
HALF = 30
RUNDIR = {'v1.17': 'runs-2026-11-26-events', 'v1.9': 'runs-2026-11-26-v1.9.0', 'v1.4': 'runs-2026-11-26-v1.4.0'}

tsv = lambda p: list(csv.DictReader(open(os.path.join(REPLAYS, p), encoding='utf8'), delimiter='\t'))
ev = {r['id']: r for r in tsv('events.tsv')}

def verdicts(d):
    out = {}
    for f in glob.glob(os.path.join(REPLAYS, d, 'out-*.tsv')):
        for r in csv.DictReader(open(f, encoding='utf8'), delimiter='\t'): out[r['item']] = r
    return out

def get(url):
    for _ in range(3):
        try: return urllib.request.urlopen(url, timeout=30).read().decode('utf8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code == 404: return ''
        except Exception: pass
    return ''

def fetch(sha, path, pull):
    f = os.path.join(SRC, hashlib.sha1(f'{sha}:{pull}:{path}'.encode()).hexdigest() + '.json')
    if os.path.exists(f):
        d = json.load(open(f)); return d['text'] or None, d['source']
    base = f'https://raw.githubusercontent.com/{REPO}/'
    txt = get(f'{base}{sha}/{path}'); src = 'exact'
    if not txt:
        txt = get(f'{base}refs/pull/{pull}/head/{path}'); src = 'pullref'
        if not txt: src = 'missing'
    json.dump({'text': txt, 'source': src}, open(f, 'w'))
    return txt or None, src

def state(item, code):  # identical to ../prepare.py
    head = (f"Code review finding\nSeverity: {item['sev']}\nLocation: {item['path']}:{item['line']}\n"
            f"Title: {item['title']}\n\n{item['body']}\n\n")
    if code is None: return head + 'Source code: not available.\n'
    lines = code.split('\n'); n = item['line'] or 1
    lo, hi = max(1, n - HALF), min(len(lines), n + HALF)
    body = '\n'.join(f"{i}{'>' if i == n else ' '} {lines[i-1]}" for i in range(lo, hi + 1))
    return head + f"Source code of {item['path']} at the pull request head, lines {lo}-{hi} (the cited line is marked >):\n{body}\n"

# labelled Wachiman findings: (set, tag) -> judge key rows
first = {r['source_id']: r for r in tsv('judging-2026-11-26/judge-key.tsv') if r['tool'] == 'wachiman'}
v1 = verdicts('judging-2026-11-26'); v2 = verdicts('judging-2026-11-26-versions')
items = []  # (version, event, n, item id, verdict row, verdict2)
for sid, r in first.items():
    ev_id, n = re.match(r'(\d+-r\d+)-W(\d+)$', sid).groups()
    items.append(('v1.17', ev_id, int(n), r['item'], v1[r['item']], None))
v17_second = {r['source_id']: r['item'] for r in tsv('judging-2026-11-26-versions/judge-key.tsv') if r['tool'] == 'v1.17'}
for i, it in enumerate(items):
    s = f'{it[1]}-W{it[2]}'
    if s in v17_second: items[i] = it[:5] + (v2[v17_second[s]],)
for r in tsv('judging-2026-11-26-versions/judge-key.tsv'):
    if r['tool'] in ('v1.4', 'v1.9'):
        ev_id, n = re.match(r'(\d+-r\d+)-v1\.\d+-(\d+)$', r['source_id']).groups()
        items.append((r['tool'], ev_id, int(n), r['item'], v2[r['item']], None))

jobs = []
for ver, ev_id, n, item, vr, vr2 in items:
    fi = json.load(open(os.path.join(REPLAYS, RUNDIR[ver], f'{ev_id}.json')))['findings'][n - 1]
    jobs.append((ver, ev_id, n, item, vr, vr2, fi))
want = {(ev[e]['head'], fi['path'], ev[e]['pr']) for _, e, _, _, _, _, fi in jobs if fi.get('path')}
with ThreadPoolExecutor(8) as ex: list(ex.map(lambda k: fetch(*k), sorted(want)))
out = []
for ver, ev_id, n, item, vr, vr2, fi in jobs:
    e = ev[ev_id]
    line = int(fi['line']) if str(fi.get('line') or '').isdigit() else 0
    it = dict(sev=fi['severity'], path=fi.get('path') or '', line=line, title=fi['title'], body=fi['body'])
    code, src = fetch(e['head'], it['path'], e['pr']) if it['path'] else (None, 'nopath')
    st = state(it, code)
    out.append(dict(run=ver, pr=e['pr'], event=ev_id, id=item, sev=fi['severity'], conf=fi.get('confidence') or '', verdict=vr['verdict'],
                    vsev=vr['severity'], verdict2=(vr2 or {}).get('verdict'), source=src, h=hashlib.sha1(st.encode()).hexdigest(), state=st))
json.dump(out, open(os.path.join(ROOT, 'states.json'), 'w'))
print('states', len(out), 'unique', len({o['h'] for o in out}), collections.Counter((o['run'], o['verdict']) for o in out), collections.Counter(o['source'] for o in out))
