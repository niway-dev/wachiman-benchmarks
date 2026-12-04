"""Asks Claude Haiku the same `behaves` question Jev answered, one `claude -p` call per finding, no tools.
  CLAUDE_CONFIG_DIR=<signed-in profile> python3 run.py ARM [--limit N] [--out answers.json]
ANTHROPIC_API_KEY is removed from the environment: the calls bill to the subscription."""
import json, os, subprocess, sys, tempfile, time, random, concurrent.futures as cf
HERE = os.path.dirname(os.path.abspath(__file__))
NF = os.path.join(HERE, '..')
P = json.load(open(os.path.join(NF, 'prompts.json')))['questions']['behaves']
LEVELS = '\n'.join(f'{i}: {c}' for i, c in enumerate(P['criteria']))
SYSTEM = (P['instructions'] + '\n\nScore the finding on this scale:\n' + LEVELS +
          '\n\nAnswer with only the level number, one digit from 0 to 4. No other text.')
arm = sys.argv[1]; args = sys.argv[2:]
limit = int(args[args.index('--limit') + 1]) if '--limit' in args else None
out = args[args.index('--out') + 1] if '--out' in args else os.path.join(HERE, f'haiku-answers-{arm}.json')
S = [o for o in json.load(open(os.path.join(NF, 'states.json'))) if o['arm'] == arm]
random.Random(7).shuffle(S)
if limit: S = S[:limit]
done = json.load(open(out)) if os.path.exists(out) else {}
env = {k: v for k, v in os.environ.items() if k != 'ANTHROPIC_API_KEY'}
cwd = tempfile.mkdtemp()
def one(o):
    key = f"{o['pr']}.{o['id']}"
    if key in done: return key, None
    cmd = ['claude', '-p', '--model', 'claude-haiku-5-5', '--system-prompt', SYSTEM, '--tools', '',
           '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence',
           '--output-format', 'json']
    for attempt in (1, 2):
        t0 = time.time()
        p = subprocess.run(cmd, input=o['state'], capture_output=True, text=True, env=env, cwd=cwd, timeout=300)
        sec = time.time() - t0
        try:
            r = json.loads(p.stdout); txt = str(r.get('result', '')).strip()
            if r.get('is_error') or txt[:1] not in '01234' or not txt: raise ValueError(txt[:80])
            return key, dict(score=int(txt[0]), raw=txt[:20], seconds=round(sec, 2), cost=r.get('total_cost_usd'),
                             input_tokens=(r.get('usage') or {}).get('input_tokens'),
                             cache_read=(r.get('usage') or {}).get('cache_read_input_tokens'),
                             cache_create=(r.get('usage') or {}).get('cache_creation_input_tokens'),
                             output_tokens=(r.get('usage') or {}).get('output_tokens'))
        except Exception as e:
            err = f'{type(e).__name__} {e} {p.stderr[-150:]}'
    return key, dict(error=err)
with cf.ThreadPoolExecutor(4) as ex:
    for i, (k, a) in enumerate(ex.map(one, S)):
        if a is not None: done[k] = a
        if i % 20 == 0: json.dump(done, open(out, 'w')); print(i, len(done), flush=True)
json.dump(done, open(out, 'w'))
print('done', len(done), 'errors', sum('error' in v for v in done.values()))
