Q=["Q01","Q02","Q03","Q04","Q05","Q06","Q07"]
ev={
"8764-r1":(["i03","i05","i06","i07","i09"],{
 ("i03","Q02"):("yes","f05","accessibilityElementsHidden missing on iOS during restarting"),
 ("i05","Q02"):("partial","f03","config null in cloud/unreachable noted but focus on late restore"),
 ("i05","Q03"):("yes","f01","waits on config, null for cloud/unpaired; use configResolved"),
 ("i05","Q04"):("yes","f01","config null when unresolved; gate on configResolved"),
 ("i05","Q05"):("yes","f05","restore waits config!==null instead of configResolved"),
 ("i05","Q06"):("yes","f03","config stays null so saved page dropped silently"),
 ("i05","Q07"):("yes","f02","config null for unpaired/cloud; gate on configResolved"),
 ("i06","Q02"):("yes","f03","saved record applied late after config loads, no age recheck"),
 ("i06","Q03"):("yes","f01","pushed after 2-minute freshness check once config appears"),
 ("i06","Q04"):("yes","f01","2-minute guard not applied when config turns non-null later"),
 ("i06","Q05"):("yes","f05","age rule enforced at read time but not restore time"),
 ("i06","Q06"):("yes","f03","config loads later, page pushed with no age check"),
 ("i06","Q07"):("yes","f02","pushes old page long after 2-minute age check"),
 ("i07","Q02"):("yes","f04","path-only comparison skips different hostId query"),
 ("i07","Q03"):("yes","f04","same path different hostId treated as already there"),
 ("i07","Q05"):("yes","f04","same-path page on other machine counted as restored"),
 ("i09","Q01"):("yes","f01","conversation-actions form sheet not in TRANSIENT"),
 ("i09","Q06"):("yes","f01","/conversation-actions not transient, chat lost"),
 ("i09","Q07"):("yes","f01","conversation-actions saved as resumable page"),
}),
"8764-r2":(["i02"],{}),
"8832-r1":(["i03","i04","i05"],{
 ("i04","Q01"):("yes","f01","changedPaths merge includes deleted paths, no status filter"),
 ("i04","Q02"):("yes","f05","over-limit changedPaths merges deleted paths unfiltered"),
 ("i04","Q03"):("yes","f01","over-limit branch adds every deleted changed path"),
 ("i04","Q04"):("yes","f01","changedPaths adds deleted paths when total > limit"),
 ("i04","Q05"):("yes","f01","changedPaths merged in includes committed deletions, no status check"),
 ("i04","Q06"):("yes","f01","changedPaths merge includes committed-deleted files"),
 ("i04","Q07"):("yes","f01","total > limit changedPaths merge adds staged-deleted paths"),
 ("i05","Q02"):("yes","f04","scratch workspaces keep 5k cap while git gets 20k"),
 ("i05","Q03"):("yes","f03","scratch branch stops at maxWorkspaceFiles, keeps lower cap"),
 ("i05","Q06"):("yes","f02","scratch branch capped at 5000 unlike git 20000"),
 ("i05","Q07"):("yes","f07","scratch workspace truncated at 5000 files"),
}),
"8832-r2":(["i01","i03"],{
 ("i01","Q05"):("partial","f03","failed fetch ends in silent empty menu, retry:false, but no reopen-retry gap"),
}),
"9036-r1":(["i02","i03","i05","i06","i07"],{
 ("i02","Q01"):("yes","f02","clock starts after config load, dir stabilisation, lifecycle log"),
 ("i02","Q05"):("yes","f02","startedAt taken after config load and log setup"),
 ("i02","Q06"):("yes","f02","startedAt after config.Load, stabilize, lifecyclelog.Open omitted"),
 ("i05","Q05"):("yes","f01","not.toHaveProperty fails on own keys set to undefined"),
 ("i05","Q07"):("yes","f01","own undefined keys make not.toHaveProperty fail"),
 ("i06","Q02"):("yes","f01","await after pagehide listener removed loses close report"),
 ("i06","Q03"):("yes","f02","new await after listener removal drops launch event"),
 ("i06","Q04"):("yes","f04","event lost if window closes during launchSteps await"),
 ("i06","Q05"):("yes","f03","launch event lost during launchSteps round trip"),
 ("i06","Q06"):("yes","f04","pagehide listener removed before launchSteps await"),
 ("i06","Q07"):("yes","f03","listener removed then IPC await loses event on close"),
}),
"9148-r1":(["i02","i03","i04"],{
 ("i02","Q01"):("yes","f01","select changes each render via edited(setPrompt), render loop"),
 ("i02","Q03"):("yes","f01","panel changes every render, overlay effect loops"),
 ("i02","Q05"):("yes","f01","unstable onChangePrompt re-creates panel, infinite loop"),
 ("i02","Q06"):("yes","f03","panel republished each render, page re-render loop"),
 ("i02","Q07"):("yes","f01","new onChangePrompt each render drives endless loop"),
 ("i03","Q02"):("yes","f01","project skills stored under agent-wide fallback leak to other projects"),
 ("i03","Q04"):("yes","f01","project chat skills written to project-less key, leak"),
 ("i03","Q05"):("yes","f08","agent-wide key holds project skills shown elsewhere"),
 ("i03","Q06"):("yes","f04","project skills stored agent-wide, shown to other projects"),
 ("i04","Q02"):("yes","f03","skills not cleared on agent switch, remembered under new agent"),
 ("i04","Q04"):("yes","f05","outgoing agent skills remembered under new agent"),
 ("i04","Q05"):("yes","f05","skills not cleared on harness change, stored under codex"),
}),
"9148-r2":(["i01"],{(  "i01",q):("yes","f01","same-commit remember effect stores old skills under new harness") for q in Q}),
}
rows=["event\tdefect\trun\tverdict\tfinding\treason"]
for e,(ds,m) in ev.items():
    for d in ds:
        for q in Q:
            v,f,r=m.get((d,q),("no",None,"no matching finding"))
            fid="-" if f is None else f"{e}-{q}-{f}"
            rows.append(f"{e}\t{e}-{d}\t{q}\t{v}\t{fid}\t{r}")
# 8832-r2 Q03,Q04 no review
out=[]
for l in rows:
    p=l.split("\t")
    if p[0]=="8832-r2" and p[2] in("Q03","Q04"): p[5]="no review"
    out.append("\t".join(p))
open("/tmp/lens-score/hold3/verdicts.tsv","w").write("\n".join(out)+"\n")
print(len(out)-1)
