"""Builds states.json: one Jev state per finding of the Opus run and the Haiku (corrected) run, with labels.
Source files are fetched at the pull request head commit from the public repository and cached."""
import json, os, sys, urllib.request, urllib.error, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
SC = os.path.join(HERE, '..', '..', 'martian', 'analysis', '2026-11-11-scorer')
sys.path.insert(0, os.path.join(SC, 'scripts'))
import data
CACHE = os.path.expanduser('~/.cache/jev-noise-filter/src'); os.makedirs(CACHE, exist_ok=True)
HALF = 30
import collections
SRC = collections.Counter()

def get(url):
    try:
        return urllib.request.urlopen(url, timeout=30).read().decode('utf8', 'replace')
    except urllib.error.HTTPError as e:
        if e.code != 404: raise
        return ''

def fetch(repo, sha, path, pull):
    # The benchmark head commit is not always reachable by hash; fall back to the pull request's current head ref.
    f = os.path.join(CACHE, hashlib.sha1(f'{repo}@{sha}:{pull}:{path}'.encode()).hexdigest())
    if os.path.exists(f): return open(f).read() or None
    base = f'https://raw.githubusercontent.com/{repo}/'
    txt = get(f'{base}{sha}/{path}')
    if txt: SRC['sha'] += 1
    else:
        txt = get(f'{base}refs/pull/{pull}/head/{path}')
        if txt: SRC['pullref'] += 1
        else: SRC['missing'] += 1
    open(f, 'w').write(txt)
    return txt or None

def state(item, code):
    head = (f"Code review finding\nSeverity: {item['sev']}\nLocation: {item['path']}:{item['line']}\n"
            f"Title: {item['title']}\n\n{item['body']}\n\n")
    if code is None:
        return head + 'Source code: not available.\n'
    lines = code.split('\n'); n = item['line'] or 1
    lo, hi = max(1, n - HALF), min(len(lines), n + HALF)
    body = '\n'.join(f"{i}{'>' if i == n else ' '} {lines[i-1]}" for i in range(lo, hi + 1))
    return head + f"Source code of {item['path']} at the pull request head, lines {lo}-{hi} (the cited line is marked >):\n{body}\n"

audit = {}
import csv
for r in csv.DictReader(open(os.path.join(SC, 'audit', 'audit.csv'))):
    audit[(r['pr'], r['id'])] = r['verdict']
sev_rank = data.SEV; conf_rank = data.CONF
out = []
for arm, f in (('opus', data.opus), ('haiku', data.haiku_fixed)):
    for u, p in f().items():
        row = p['row']; pr = data.pr_key(row)
        repo = '/'.join(u.split('/')[3:5])
        for it in p['items']:
            code = fetch(repo, row['head'], it['path'], u.split('/')[-1]) if it['path'] else None
            out.append(dict(arm=arm, pr=pr, id=it['i'], path=it['path'], line=it['line'], sev=it['sev'], conf=it['conf'],
                            golden=len(it['golds']) > 0, ngold=len(it['golds']), nhc=sum(g['sev'] in ('high', 'critical') for g in it['golds']), hc=any(g['sev'] in ('high', 'critical') for g in it['golds']),
                            fp=it['fp'], audit=audit.get((pr, str(it['i']))) if arm == 'opus' else None,
                            have_code=code is not None, state=state(it, code)))
json.dump(out, open(os.path.join(HERE, 'states.json'), 'w'))
print(dict(SRC)); print(len(out), 'states;', sum(not o['have_code'] for o in out), 'without code')
