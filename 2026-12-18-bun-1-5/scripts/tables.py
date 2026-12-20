import re
import csv,statistics as st,collections,sys
K={'linux-desktop':0.037,'mac-mini':0.154,'macbook-pro':0.186}
NAME={'linux-desktop':'Linux desktop','mac-mini':'Mac mini M4','macbook-pro':'MacBook Pro M5'}
M=['linux-desktop','mac-mini','macbook-pro']
def med(x): return st.median(x) if x else None
R={}
for m in M:
    d=collections.defaultdict(lambda: collections.defaultdict(list))
    for r in csv.DictReader(open(f'{m}-results.tsv'),delimiter='\t'):
        if r['round']=='0': continue
        w=float(r['wall_s']);c=float(r['cpu_s'])-K[m]*w
        d[r['label']]['w'].append(w);d[r['label']]['c'].append(c)
        d[r['label']]['rss'].append(float(r['peak_rss_mb']));d[r['label']]['tree'].append(float(r['peak_tree_rss_mb'] or 0))
        if r['fail']: d[r['label']]['f'].append(int(r['fail']))
    R[m]=d
def g(m,l,k):
    v=med(R[m][l][k]); return v
out=[]
P=out.append
P('### Engine test suite, 7,411 tests\n')
P('| Machine | Mode | 1.4.5 wall (s) | 1.5.0 wall (s) | 1.4.5 CPU (s) | 1.5.0 CPU (s) | Failures 1.4.5 / 1.5.0 |')
P('| --- | --- | --- | --- | --- | --- | --- |')
for m in M:
    for mode,a,b in [('serial','1.4.5 serial','1.5.0 serial'),('--parallel','1.4.5 --parallel','1.5.0 --parallel'),('--parallel --isolate=modules',None,'1.5.0 --parallel --isolate=modules')]:
        if b not in R[m]: continue
        f=lambda l:'n/a' if not l else f"{g(m,l,'w'):.1f}"
        c=lambda l:'n/a' if not l else f"{g(m,l,'c'):.0f}"
        fl=lambda l:'n/a' if not l or not R[m][l]['f'] else f"{min(R[m][l]['f'])}-{max(R[m][l]['f'])}" if min(R[m][l]['f'])!=max(R[m][l]['f']) else str(R[m][l]['f'][0])
        P(f"| {NAME[m]} | `{mode}` | {f(a)} | {f(b)} | {c(a)} | {c(b)} | {fl(a)} / {fl(b)} |")
P('\n### Memory of the parallel run (summed worker RSS, peak)\n')
P('| Machine | Bun 1.4.5 (GB) | Bun 1.5.0 (GB) | One serial process, 1.5.0 (GB) |')
P('| --- | --- | --- | --- |')
for m in M:
    P(f"| {NAME[m]} | {g(m,'1.4.5 --parallel','tree')/1024:.1f} | {g(m,'1.5.0 --parallel','tree')/1024:.1f} | {g(m,'1.5.0 serial','rss')/1024:.1f} |")
P('\n### bun install and tooling on the engine\n')
P('| Step | Machine | 1.4.5 wall (s) | 1.5.0 wall (s) | 1.4.5 CPU (s) | 1.5.0 CPU (s) | 1.4.5 memory (MB) | 1.5.0 memory (MB) |')
P('| --- | --- | --- | --- | --- | --- | --- | --- |')
for step in ['install cold','install warm','install no-op','bun check --all','bun fmt --check']:
    for m in M:
        a,b='145 '+step,'150 '+step
        P(f"| `{('bun '+step) if step.startswith('install') else step}` | {NAME[m]} | {g(m,a,'w'):.2f} | {g(m,b,'w'):.2f} | {g(m,a,'c'):.2f} | {g(m,b,'c'):.2f} | {g(m,a,'rss'):.0f} | {g(m,b,'rss'):.0f} |")
for m in M:
    l='tsc 7.1.2 --noEmit'
    P(f"| `tsc` 7.1.2 (for comparison) | {NAME[m]} | n/a | {g(m,l,'w'):.2f} | n/a | {g(m,l,'c'):.2f} | n/a | {g(m,l,'rss'):.0f} |")
P('\n### Idle server (Bun.serve, 120 s idle, then 20 s of requests)\n')
P('| Machine | Idle CPU (ms) 1.4.5 / 1.5.0 | Idle memory (MB) 1.4.5 / 1.5.0 | Requests in 20 s (millions) 1.4.5 / 1.5.0 |')
P('| --- | --- | --- | --- |')
for m in M:
    d=collections.defaultdict(lambda: collections.defaultdict(list))
    for r in csv.reader(open(f'{m}-idle.tsv'),delimiter='\t'):
        d[r[2]]['q'].append(int(r[3]));d[r[2]]['c'].append(int(r[4]));d[r[2]]['m'].append(int(r[5]))
    A,B=d['bin145'],d['bin150']
    P(f"| {NAME[m]} | {med(A['c']):.0f} / {med(B['c']):.0f} | {med(A['m']):.0f} / {med(B['m']):.0f} | {med(A['q'])/1e6:.2f} / {med(B['q'])/1e6:.2f} |")
P('\n### Runtime micro-benchmarks, times faster on Bun 1.5.0\n')
P('| Case | Linux desktop (x) | Mac mini M4 (x) | MacBook Pro M5 (x) |')
P('| --- | --- | --- | --- |')
S={}
for m in M:
    d=collections.defaultdict(list)
    for r in csv.reader(open(f'{m}-micro.tsv'),delimiter='\t'):
        try: d[(r[3],r[2])].append(float(r[4]))
        except: pass
    S[m]={c:med(d[(c,'bin145')])/med(d[(c,'bin150')]) for c in dict.fromkeys(k[0] for k in d)}
for c in sorted(S['linux-desktop'],key=lambda c:-S['linux-desktop'][c]):
    P(f"| {c} | {S['linux-desktop'][c]:.2f} | {S['mac-mini'][c]:.2f} | {S['macbook-pro'][c]:.2f} |")
text='\n'.join(out)
blocks=re.split(r'\n?### ',text)
res=[]
for b in blocks:
    if not b.strip(): continue
    title,_,body=b.partition('\n')
    res.append(f'<details class="detail-table" open>\n<summary>{title.strip()}</summary>\n\n{body.strip()}\n\n</details>')
print('\n\n'.join(res))
