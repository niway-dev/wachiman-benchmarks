import csv, json, re, sys
# usage: build.py <arm> <run dir> [<run dir> ...] ; writes /tmp/lens-score/<arm>/<event>.md
arm=sys.argv[1]; dirs=sys.argv[2:]
src="/tmp/pr-checks/scoring-levers/packages"
import os; os.makedirs(f"/tmp/lens-score/{arm}",exist_ok=True)
for e in ["8714-r1","8720-r1","9055-r1","9076-r1","9076-r3","9086-r1","9095-r1"]:
    ref=open(f"{src}/{e}.md").read().split("## Findings")[0]
    out=[ref,"\n## Findings\n"]
    for k,d in enumerate(dirs,1):
        try: fs=json.load(open(f"{d}/{e}.json")).get("findings") or []
        except Exception: out.append(f"\n(run R{k}: missing)\n"); continue
        for n,f in enumerate(fs,1):
            body=re.sub(r"\s+"," ",f.get("body","")).strip()[:2000]
            title=re.sub(r"^\[lens \w+\] ","",f.get("title",""))
            out.append(f"\n#### {e}-R{k}-f{n:02d} `{f.get('path')}:{f.get('line')}`\n\n{title}\n\n{body}\n")
    open(f"/tmp/lens-score/{arm}/{e}.md","w").write("".join(out))
print("ok")
