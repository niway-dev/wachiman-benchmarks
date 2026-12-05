"""Builds the held-out states (one per finding of each held-out run), with judge labels and the source of the code
(exact reviewed commit or the pull request's current head ref). Output goes to the cache directory, not the repository.
Answers already cached by the first experiment are reused when the state text is identical."""
import json, os, sys, hashlib, shutil, collections, urllib.request, urllib.error
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
NF = os.path.join(HERE, '..')
SC = os.path.join(NF, '..', '..', 'martian', 'analysis', '2026-11-11-scorer')
sys.path.insert(0, os.path.join(SC, 'scripts'))
import data
ROOT = os.path.expanduser('~/.cache/jev-noise-filter')
SRC = os.path.join(ROOT, 'heldout-src'); ANS = os.path.join(ROOT, 'heldout-answers'); OLD = os.path.join(ROOT, 'answers')
os.makedirs(SRC, exist_ok=True); os.makedirs(ANS, exist_ok=True)
RUNS = ['2026-11-11-v1.9.0-opus-5-5-medium', '2026-11-11-v1.9.0-sonnet-5-5-high', '2026-11-11-v1.9.0-sonnet-5-5-medium',
        '2026-11-12-v1.9.0-opus-5-5-high-r2', '2026-11-12-v1.9.0-opus-5-5-high-r3', '2026-11-12-v1.9.0-sonnet-5-5-high-r2',
        '2026-11-12-v1.9.0-sonnet-5-5-high-r3', '2026-11-26-v1.22.0-sonnet-5-5-high', '2026-11-10-v1.10.0-haiku-5-5-high-opus-verifier']
HALF = 30

def get(url):
    for _ in range(3):
        try:
            return urllib.request.urlopen(url, timeout=30).read().decode('utf8', 'replace')
        except urllib.error.HTTPError as e:
            if e.code == 404: return ''
        except Exception: pass
    return ''

def fetch(repo, sha, path, pull):
    """Returns (text or None, source) with source in exact, pullref, missing."""
    f = os.path.join(SRC, hashlib.sha1(f'{repo}@{sha}:{pull}:{path}'.encode()).hexdigest() + '.json')
    if os.path.exists(f):
        d = json.load(open(f)); return d['text'] or None, d['source']
    base = f'https://raw.githubusercontent.com/{repo}/'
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

def rows(P):
    for u, p in P.items():
        row = p['row']; repo = '/'.join(u.split('/')[3:5])
        for it in p['items']: yield u, row, repo, it

# 1. seed answers from the first experiment (identical state text)
hashes = lambda s: hashlib.sha1(s.encode()).hexdigest()
jobs = []
old = []
for arm, f in (('opus', data.opus), ('haiku', data.haiku_fixed)):
    for u, row, repo, it in rows(f()): old.append((arm, data.pr_key(row), it['i'], u, row, repo, it))
for r in RUNS:
    data.RUNS['x'] = r
    for u, row, repo, it in rows(data.build('x')): jobs.append((r, u, row, repo, it))
want = {(row['head'], repo, it['path'], u.split('/')[-1]) for _, u, row, repo, it in jobs if it['path']}
want |= {(row['head'], repo, it['path'], u.split('/')[-1]) for _, _, _, u, row, repo, it in old if it['path']}
with ThreadPoolExecutor(8) as ex: list(ex.map(lambda k: fetch(k[1], k[0], k[2], k[3]), sorted(want)))
seeded = 0
for arm, pr, i, u, row, repo, it in old:
    code, _ = fetch(repo, row['head'], it['path'], u.split('/')[-1]) if it['path'] else (None, 'none')
    p = f'{OLD}/{arm}.{pr}.{i}.json'; q = f'{ANS}/{hashes(state(it, code))}.json'
    if os.path.exists(p) and not os.path.exists(q): shutil.copy(p, q); seeded += 1
out = []
for r, u, row, repo, it in jobs:
    code, src = fetch(repo, row['head'], it['path'], u.split('/')[-1]) if it['path'] else (None, 'nopath')
    st = state(it, code)
    out.append(dict(run=r, pr=data.pr_key(row), id=it['i'], sev=it['sev'], conf=it['conf'], golden=bool(it['golds']), ngold=len(it['golds']),
                    nhc=sum(g['sev'] in ('high', 'critical') for g in it['golds']), fp=bool(it['fp']), source=src, h=hashes(st), state=st))
json.dump(out, open(os.path.join(ROOT, 'heldout-states.json'), 'w'))
print('seeded', seeded, 'states', len(out), 'unique', len({o['h'] for o in out}), dict(collections.Counter(o['source'] for o in out)))
print('already answered', sum(os.path.exists(f"{ANS}/{h}.json") for h in {o['h'] for o in out}))
