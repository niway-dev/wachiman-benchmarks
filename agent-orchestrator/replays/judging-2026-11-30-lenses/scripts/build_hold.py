import csv, json, re, random, sys, os
# usage: build_hold.py <name> <arm>=<dir>[,<dir>...] ...
B="~/Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks/.claude/worktrees/ao-rerun/agent-orchestrator"
name=sys.argv[1]; arms={}
for a in sys.argv[2:]:
    k,v=a.split("=",1); arms[k]=v.split(",")
OUT=f"/tmp/lens-score/{name}"; os.makedirs(f"{OUT}/packages",exist_ok=True)
events=["8764-r1","8764-r2","8832-r1","8832-r2","9036-r1","9148-r1","9148-r2"]
key=list(csv.DictReader(open(f"{B}/replays/judging-2026-11-29-scoring/key.tsv"),delimiter="\t"))
rng=random.Random(424242); runkey={}
for e in events:
    runs=[(a,d) for a,ds in arms.items() for d in ds if os.path.exists(f"{d}/{e}.json")]
    codes=[f"Q{i+1:02d}" for i in range(len(runs))]; rng.shuffle(codes)
    runkey[e]={c:{"arm":a,"dir":d} for c,(a,d) in zip(codes,runs)}
    out=[f"# Event {e}\n\n## Reference defects\n"]
    for r in key:
        if r["event"]==e: out.append(f"\n#### {r['defect']} `{r['loc']}`\n\n{r['text']}\n")
    out.append("\n## Findings\n")
    for c in sorted(runkey[e]):
        d=runkey[e][c]["dir"]; fs=json.load(open(f"{d}/{e}.json")).get("findings") or []
        if not fs: out.append(f"\n(run {c}: no findings)\n")
        for n,f in enumerate(fs,1):
            body=re.sub(r"\s+"," ",f.get("body","")).strip()[:1800]
            title=re.sub(r"^\[lens \w+\] ","",f.get("title",""))
            out.append(f"\n#### {e}-{c}-f{n:02d} `{f.get('path')}:{f.get('line')}`\n\n{title}\n\n{body}\n")
    open(f"{OUT}/packages/{e}.md","w").write("".join(out))
json.dump(runkey,open(f"{OUT}/key.json","w"),indent=1)
print({e:len(v) for e,v in runkey.items()})
