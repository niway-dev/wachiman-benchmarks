"""Blind sample of Martian findings that matched no golden: 60 from Sonnet 5.5 and 60 from Sonnet 5.6, same engine."""
import json,glob,os,random,collections,csv
D=os.path.dirname(os.path.abspath(__file__)); R='.'
RUN={'s55':'2026-12-18-v2.0.0-beta.4-sonnet-5-5-high','s56':'2026-12-21-v2.0.0-beta.4-sonnet-5-6-high'}
wl=list(csv.DictReader(open('../worklist.tsv'),delimiter='\t',fieldnames=['repo','url','n','base','head','fork'])); by={w['url']:w for w in wl}
allf={}; 
for a,l in RUN.items():
    fd={}; ver=collections.Counter()
    for w in wl:
        p=f"{l}/data/reviews/{w['repo']}/{w['n']}.json"
        if not os.path.exists(p): continue
        j=json.load(open(p)); ver.update({k:v for k,v in j['verification'].items() if isinstance(v,(int,float))})
        for x in j['findings']: fd[w['url'],x['title'].strip()]=x
    e=json.load(open(f'{l}/data/evaluations/wachiman.json')); out=[]; tp=collections.Counter(); fp=collections.Counter(); st=collections.Counter(); miss=0
    for u,v in e.items():
        for kind,c in (('true_positives',tp),('false_positives',fp)):
            for x in v['wachiman'].get(kind,[]):
                t=x.get('matched_candidate') or x.get('candidate') or ''
                f=fd.get((u,t.split('\n')[0].strip()))
                if not f: miss+=1; continue
                c[f['severity']]+=1
                if kind[0]=='f': st[(f.get('verdict') or f.get('verification') or {}).get('status') if isinstance(f.get('verdict') or f.get('verification'),dict) else '?']+=1; out.append((a,u,f))
    allf[a]=out; print(a,'tp',dict(tp),'fp',dict(fp),'unmapped',miss,'fp verifier status',dict(st)); print('  verification sums',dict(ver))
rng=random.Random(20261221); pick=[x for a in RUN for x in rng.sample(allf[a],60)]; rng.shuffle(pick)
key={}; g=collections.defaultdict(list)
for i,(a,u,f) in enumerate(pick,1):
    k=f'F{i:03d}'; w=by[u]; key[k]={'arm':a,'url':u,'severity':f['severity']}; g[w['repo'].replace('-greptile','')].append((w,k,f))
json.dump(key,open(D+'/key.json','w'),indent=1)
names=[]
for r,xs in g.items():
    xs.sort(key=lambda z:(z[0]['repo'],z[0]['n'],z[1])); s=f'# Findings to check: {r}\n'; last=None
    for w,k,f in xs:
        if (w['repo'],w['n'])!=last:
            last=(w['repo'],w['n']); s+=f"\n## Repository `~/.cache/wachiman-martian/repos/{w['repo']}`, head `pr-{w['n']}`, base `{w['base']}`\n"
        s+=f"\n### {k}\n`{f['path']}:{f['line']}`\n\n**{f['title']}**\n\n{f['body']}\n"
    open(f'{D}/packets/{r}.md','w').write(s); names.append((r,len(xs)))
print(names)
