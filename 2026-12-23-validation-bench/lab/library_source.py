"""The source of the libraries a change uses, at the pinned version. Downloads and unpacks archives; installs nothing and runs nothing from them.
usage: python3 -I lab/library_source.py <task-regex>      over the `work` pull requests, after scripts/fetch.py
writes ~/.cache/wachiman-lab-libs/<task>/<package>@<version>/ and <task>.json beside them"""
import io,json,re,subprocess,sys,tarfile,urllib.request,zipfile
from pathlib import Path
D=Path(__file__).resolve().parent.parent; LIBS=Path.home()/'.cache/wachiman-lab-libs'; W=Path.home()/'.cache/wachiman-validation-bench'; MAXP=24; MAXB=40_000_000
TEST=re.compile(r'(^|/)(tests?|__tests__|testing|e2e|fixtures|docs?)(/|$)|[._-](test|spec)s?\.|(^|/)test_|_test\.|\.stories\.|(vitest|vite|playwright|tsdown|jest)[\w.]*config\.')
JS=re.compile(r'\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$')
def git(d,*a): return subprocess.run(['git','-C',str(d),*a],capture_output=True,text=True,errors='replace').stdout
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'source-reader/0.1'}),timeout=60) as r: return r.read(MAXB)
def up(d,f,names):
    """lockfiles from the folder of f up to the root"""
    p=Path(f).parent
    while True:
        for n in names:
            if (d/p/n).is_file(): yield d/p/n
        if str(p)=='.': return
        p=p.parent
def npm_version(d,f,name):
    e=re.escape(name)
    for l in up(d,f,['package-lock.json','npm-shrinkwrap.json','pnpm-lock.yaml','yarn.lock','bun.lock']):
        s=l.read_text(errors='replace')
        if l.name in('package-lock.json','npm-shrinkwrap.json'):
            v=json.loads(s).get('packages',{}).get(f'node_modules/{name}',{}).get('version')
            if v: return v
        else:
            # the version the nearest importer uses, else the only one there is
            m={'pnpm-lock.yaml':rf"^  '?{e}@(\d[^:('\s]*)'?:",'yarn.lock':rf'^"{e}@npm:[^\n]*\n  version: (\S+)','bun.lock':rf'"{e}": \["{e}@(\d[^"]*)"'}[l.name]
            v=re.findall(m,s,re.M)
            if v: return sorted(v,key=lambda x:[int(n) for n in re.findall(r'\d+',x)[:3]])[-1]
def js_names(s):
    for m in re.findall(r'''(?:from|import|require\(|import\()\s*['"]([^'"./][^'"]*)['"]''',s):
        if m.startswith(('node:','#','@/','~')): continue
        yield '/'.join(m.split('/')[:2]) if m[0]=='@' else m.split('/')[0]
def py_pins(d,f):
    """name -> version: manifest.json beside the file (Home Assistant), then requirements and uv.lock up the tree"""
    out={}
    for l in up(d,f,['manifest.json','uv.lock','requirements.txt','requirements_all.txt','poetry.lock']):
        s=l.read_text(errors='replace')
        if l.name in('uv.lock','poetry.lock'): P=re.findall(r'name = "([^"]+)"\nversion = "([^"]+)"',s)
        else: P=re.findall(r'([A-Za-z0-9_.\-]+)(?:\[[^\]]*\])?==([0-9][^\s";,\]]*)',s)
        for n,v in P: out.setdefault(re.sub(r'[-_.]+','-',n).lower(),v)
    return out
def wanted(d):
    """(ecosystem,name,version) -> why. A version the change moves comes first, then what the changed production files import."""
    files=[f for f in git(d,'diff','--name-only','--diff-filter=d','greptile-base...HEAD').split('\n') if f]; W_={}
    def add(k,why,rank):
        if k[2]: x=W_.setdefault(k,{'why':set(),'rank':rank}); x['why'].add(why); x['rank']=min(x['rank'],rank)
    for f in files:
        b=Path(f).name; t=git(d,'diff','-U0','greptile-base...HEAD','--',f) if re.search(r'manifest\.json|requirements.*\.txt|^package\.json|Cargo\.toml',b) else ''
        for l in t.split('\n'):
            if l.startswith('-') and not l.startswith('---') and b not in('package.json','Cargo.toml'):
                for n,v in re.findall(r'([A-Za-z0-9_.\-]+)(?:\[[^\]]*\])?==([0-9][^\s";,\]]*)',l[1:]): add(('pypi',re.sub(r'[-_.]+','-',n).lower(),v),f'{f}: the version before this change',0)
            if not l.startswith('+') or l.startswith('+++'): continue
            if b=='package.json':
                for n,v in re.findall(r'"((?:@[\w.-]+/)?[\w.-]+)": "[\^~]?(\d[^"]*)"',l): add(('npm',n,v),f'{f} changes its version',0) if n!='version' else None
            elif b!='Cargo.toml':
                for n,v in re.findall(r'([A-Za-z0-9_.\-]+)(?:\[[^\]]*\])?==([0-9][^\s";,\]]*)',l[1:]): add(('pypi',re.sub(r'[-_.]+','-',n).lower(),v),f'{f} changes its version',0)
    for f in files:
        if TEST.search(f) or not (d/f).is_file(): continue
        s=(d/f).read_text(errors='replace'); new='\n'.join(l[1:] for l in git(d,'diff','-U0','greptile-base...HEAD','--',f).split('\n') if l.startswith('+'))
        if JS.search(f):
            for n in set(js_names(s)): add(('npm',n,npm_version(d,f,n)),f,1 if n in set(js_names(new)) else 2)
        elif f.endswith('.py'):
            pins=py_pins(d,f)
            for n in set(re.findall(r'^\s*(?:from|import) ([A-Za-z_]\w*)',s,re.M)):
                k=re.sub(r'_+','-',n).lower(); add(('pypi',k,pins.get(k)),f,1 if re.search(rf'\b{n}\b',new) else 2)
            mf=d/Path(f).parent/'manifest.json'
            if mf.is_file():
                for r in json.loads(mf.read_text()).get('requirements',[]):
                    if '==' in r: n,v=r.split('==')[:2]; add(('pypi',re.sub(r'[-_.]+','-',n.split('[')[0]).lower(),v),str(mf.relative_to(d)),1)
        elif f.endswith('.rs'):
            L=next(up(d,f,['Cargo.lock']),None)
            if not L: continue
            lock=L.read_text()
            for n in set(re.findall(r'\b([a-z][a-z0-9_]*)::',s)):
                for c in {n,n.replace('_','-')}:
                    m=re.findall(rf'name = "{re.escape(c)}"\nversion = "([^"]+)"\nsource = "registry',lock)
                    if m: add(('crate',c,m[-1]),f,1 if re.search(rf'\b{n}::',new) else 2)
    # crates a manifest of the change adds, with the parts a workspace splits a crate into
    for f in files:
        if Path(f).name=='Cargo.lock':
            for n,v in re.findall(r'^\+name = "([^"]+)"\n\+version = "([^"]+)"',git(d,'diff','-U0','greptile-base...HEAD','--',f),re.M): add(('crate',n,v),f'{f} adds it',0)
    return W_
def fetch(k,to):
    e,n,v=k
    if to.exists(): return
    if e=='npm': b=get(f"https://registry.npmjs.org/{n}/-/{n.split('/')[-1]}-{v}.tgz")
    elif e=='crate': b=get(f'https://static.crates.io/crates/{n}/{n}-{v}.crate')
    else:
        U=json.loads(get(f'https://pypi.org/pypi/{n}/{v}/json'))['urls']; u=next((x for x in U if x['packagetype']=='sdist'),None) or next((x for x in U if x['filename'].endswith('.whl')),None)
        if not u: raise ValueError('no archive')
        b=get(u['url'])
        if u['filename'].endswith(('.whl','.zip')):
            to.mkdir(parents=True)
            with zipfile.ZipFile(io.BytesIO(b)) as z:
                for i in z.infolist():
                    if i.file_size<3_000_000 and not i.is_dir() and '..' not in i.filename and not i.filename.startswith('/'): z.extract(i,to)
            return
    if len(b)>=MAXB: raise ValueError('too large')
    to.mkdir(parents=True)
    with tarfile.open(fileobj=io.BytesIO(b)) as z:
        for m in z:
            if m.isfile() and m.size<3_000_000: z.extract(m,to,filter='data')
def family(k,to,d):
    """the parts a library is split into (@scope/x of @scope/y, name-core of name): the code that decides is often there"""
    e,n,v=k
    if e=='npm':
        p=next(to.glob('*/package.json'),None); sc=n.split('/')[0] if n[0]=='@' else None
        for m,r in (json.loads(p.read_text(errors='replace')).get('dependencies',{}) if p else {}).items():
            if (sc and m.startswith(sc+'/')) or m.startswith((n+'-',f'@{n}/')):
                x=re.search(r'\d+\.\d+\.\d+[^\s]*',r)
                if x: yield (e,m,x[0])
    elif e=='crate':
        p=next(to.glob('*/Cargo.toml'),None); L=(d/'Cargo.lock').read_text() if (d/'Cargo.lock').is_file() else ''
        for m in set(re.findall(rf'^\[dependencies\.({re.escape(n)}-[\w-]+)\]',p.read_text(errors='replace') if p else '',re.M)):
            x=re.search(rf'name = "{re.escape(m)}"\nversion = "([^"]+)"',L)
            if x and m.endswith(('core','types','common')): yield (e,m,x[1])
def run(t):
    d=W/'snap'/t; W_=wanted(d); K=sorted(W_,key=lambda k:(W_[k]['rank'],-len(W_[k]['why']),k)); out=[]; bad=[]
    for k in K:
        if len(out)>=MAXP: break
        if any(o['name']==k[1] and o['version']==k[2] for o in out): continue
        to=LIBS/t/f"{k[1].replace('/','__')}@{k[2]}"
        try: fetch(k,to)
        except Exception as x: bad.append([*k,f'{type(x).__name__}: {x}'[:90]]); continue
        out.append({'eco':k[0],'name':k[1],'version':k[2],'dir':to.name,'why':sorted(W_[k]['why'])[:4],'rank':W_[k]['rank'],'bytes':sum(p.stat().st_size for p in to.rglob('*') if p.is_file())})
        for q in family(k,to,d):
            if q not in W_ and q not in K: W_[q]={'why':{f'part of {k[1]}'},'rank':W_[k]['rank']}; K.insert(K.index(k)+1,q)
    LIBS.mkdir(parents=True,exist_ok=True); (LIBS/f'{t}.json').write_text(json.dumps({'packages':out,'failed':bad,'left_out':[f'{k[1]}@{k[2]}' for k in K if f"{k[1]}@{k[2]}" not in {f"{o['name']}@{o['version']}" for o in out}]},indent=1))
    print(t[17:],len(K),'wanted |',', '.join(f"{o['name']}@{o['version']}({o['rank']})" for o in out),'| failed',bad[:6])
if __name__=='__main__':
    for t in [l.split('\t')[1] for l in (D/'order.tsv').read_text().splitlines()[1:]][:json.loads((D/'changes.json').read_text())['workSize']]:
        if re.search(sys.argv[1],t): run(t)
