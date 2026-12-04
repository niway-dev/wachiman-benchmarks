#!/usr/bin/env python3
"""Build a blind findings pool from every run output.

usage: scripts/pool.py [--seed N]            rebuild the whole pool (reshuffles every item id: only before judging starts)
       scripts/pool.py --append [--seed N]   keep pool.tsv and pool-key.tsv as they are; add the findings of runs not yet
                                             in pool-key.tsv with ids that continue the sequence, and write their ids to
                                             judging/new-items.txt (or the name given with --ids-file)
reads  runs/<case>/<arm>[.rN].json  (every set, arm and repeat; the contaminated C-dev / C-std runs are skipped)
writes judging/pool.tsv      item_id, case, file, line, severity_as_reported, text
       judging/pool-key.tsv  item_id, set, case, arm, repeat      (never give this file to the judge)
Wachiman JSON: findings[] (title + body). Claude Code JSON: the markdown `result` is split into findings
by a header heuristic (a top-level line that starts with a bold, numbered or '##' marker and carries a
file path or a severity word). Tool, arm, model and prompt names are scrubbed from the text.
"""
import csv, glob, json, os, random, re, sys

HERE = os.path.dirname(os.path.abspath(os.path.join(__file__, "..")))
RUNS = os.path.join(HERE, "runs")
OUT = os.path.join(HERE, "judging")
DEMO = {"s-001", "s-008", "s-027", "s-009", "s-012"}
CONTAMINATED = {"C-dev", "C-std"}
SEV_MAP = {"blocker": "high", "fix": "medium", "consider": "low", "info": "low",
           "critical": "high", "high": "high", "medium": "medium", "low": "low"}
SEV_WORD = re.compile(r"\b(critical|high|medium|low)\b", re.I)
PATH = re.compile(r"`([\w./@\[\]-]+\.(?:tsx?|jsx?|json|md|ya?ml|sql|css|sh))(?::(\d+)(?:\s*[-–]\s*\d+)?)?")
SCRUB = re.compile(r"(blocker|wachiman|claude(?: code)?|anthropic|sonnet|haiku|opus|k9|detective|patrol|coderabbit|macroscope|"
                   r"focus (?:file|list)|\.github/wachiman\.md|dev\.md|standards\.md|"
                   r"solid, kiss, yagni|api-price estimate)", re.I)
BOILER = re.compile(r"(i (?:did not|didn't|haven't|have not) run|i could not run|i couldn't run|cs-capture-evidence)", re.I)


def clean(t):
    t = re.sub(r"[*_`#]", "", t)
    t = re.sub(r"\s*\([^()]*\b(?:KISS|YAGNI|SOLID|DRY)\b[^()]*\)", "", t)
    t = re.sub(r"\b(?:KISS|YAGNI|SOLID)\b(?: and |, )?", "", t)
    t = re.sub(r"\s+", " ", t).strip()
    # drop whole sentences that name a tool, a prompt or the harness
    parts = re.split(r"(?<=[.!?])\s+", t)
    parts = [p for p in parts if not SCRUB.search(p) and not BOILER.search(p)]
    t = " ".join(parts).strip()
    # a reporting-style prefix such as "11. low — " or "2. Medium: " is the severity column's job
    t = re.sub(r"^(?:\d+[.)]\s*)?(?:critical|high|medium|low)(?:[-–/]\w+)?\b[\s,:.—–-]*(?=\S)", "", t, flags=re.I)
    return t


def sev_of(text):
    m = SEV_WORD.search(text or "")
    return SEV_MAP[m.group(1).lower()] if m else None


def wachiman_findings(doc):
    for f in doc.get("findings") or []:
        sev = SEV_MAP.get(str(f.get("severity", "")).lower(), "low")
        yield (f.get("path") or "", f.get("line") or "", sev, clean(f"{f.get('title','')}. {f.get('body','')}"))


HEADER_START = re.compile(r"^(#{1,4}\s*)?(\d+[.)]\s*|[-*]\s+)?\*\*")
NUM_START = re.compile(r"^\d+[.)]\s")
SECTION = re.compile(r"^(#{1,4}\s+(.*)|\*\*([^*]+)\*\*\s*:?\s*)$")


def claude_findings(text):
    lines = text.split("\n")
    blocks, cur, cur_sev, sec_sev = [], None, None, None
    for ln in lines:
        s = ln.strip()
        indent = len(ln) - len(ln.lstrip())
        header = False
        if s and indent <= 1 and not s.startswith("#") and not re.match(r"^[-*]?\s*\**Severity", s):
            rest = re.sub(r"^#{1,4}\s*", "", s)
            starts_marked = bool(re.match(r"^(\*\*|[-*]\s+\*\*|\d+[.)]\s)", rest)) or rest is not s
            rest = re.sub(r"^[-*]\s+", "", rest).lstrip("*")
            nm = re.match(r"\d+[.)]\s*", rest)
            body = rest[nm.end():].lstrip("*") if nm else rest
            if starts_marked and (nm or re.match(r"`[\w./@\[\]-]+\.\w+", body) or SEV_WORD.match(body)
                                  or re.match(r"Finding \d+", body)):
                header = True
        sec = SECTION.match(s) if s else None
        if header:
            if cur:
                blocks.append(cur)
            cur = {"head": s, "lines": [], "sec_sev": sec_sev}
        elif sec and not header:
            name = (sec.group(2) or sec.group(3) or "")
            sec_sev = sev_of(name) if re.fullmatch(r"\W*(critical|high|medium|low)\W*(severity)?\W*", name, re.I) else sec_sev
            if cur:
                blocks.append(cur)
            cur = None
        elif cur is not None:
            cur["lines"].append(ln)
    if cur:
        blocks.append(cur)
    for b in blocks:
        full = b["head"] + "\n" + "\n".join(b["lines"])
        m = PATH.search(b["head"]) or PATH.search(full)
        file_, line = (m.group(1), m.group(2) or "") if m else ("", "")
        sev = sev_of(re.sub(r"^(#{1,4}\s*)?(\d+[.)]\s*|[-*]\s+)?", "", b["head"])[:90])
        if not sev:
            sm = re.search(r"Severity:\**\s*(critical|high|medium|low)", full, re.I)
            sev = SEV_MAP[sm.group(1).lower()] if sm else b["sec_sev"]
        head = re.sub(r"^(#{1,4}\s*)?(\d+[.)]\s*|[-*]\s+)?\**\s*(finding \d+:?\s*)?((critical|high|medium|low)([-–/ ]\w+)?\s*[:.,—–-]*\s*)?", "", b["head"], flags=re.I)
        yield (file_, line, sev or "medium", clean(head + " " + " ".join(l.strip() for l in b["lines"])))


def parse_name(path):
    case = os.path.basename(os.path.dirname(path))
    base = os.path.basename(path)[:-5]
    m = re.match(r"^(.*?)(?:\.(r\d+))?$", base)
    return case, m.group(1), (m.group(2) or "r1")


def append(seed):
    """Add the runs absent from pool-key.tsv, shuffled among themselves; existing rows are not touched."""
    key_path, pool_path = os.path.join(OUT, "pool-key.tsv"), os.path.join(OUT, "pool.tsv")
    seen, last = set(), 0
    for row in csv.DictReader(open(key_path), delimiter="\t"):
        seen.add((row["case"], row["arm"], row["repeat"]))
        last = max(last, int(row["item_id"].split("-")[1]))
    items = []
    for path in sorted(glob.glob(os.path.join(RUNS, "*", "*.json"))):
        case, arm, rep = parse_name(path)
        if arm in CONTAMINATED or (case, arm, rep) in seen:
            continue
        doc = json.load(open(path))
        it = wachiman_findings(doc) if "findings" in doc else claude_findings(doc.get("result") or "")
        for file_, line, sev, text in it:
            if text:
                items.append((case, file_, line, sev, text, "demo-shop" if case in DEMO else "hard", arm, rep))
    random.Random(seed).shuffle(items)
    esc = lambda s: str(s).replace("\\", "\\\\").replace("\t", "\\t").replace("\r", "").replace("\n", "\\n")
    ids = []
    with open(pool_path, "a") as p, open(key_path, "a") as k:
        for i, (case, file_, line, sev, text, st, arm, rep) in enumerate(items, last + 1):
            iid = f"f-{i:04d}"
            ids.append(iid)
            p.write("\t".join([iid, case, esc(file_), esc(line), sev, esc(text)]) + "\n")
            k.write("\t".join([iid, st, case, arm, rep]) + "\n")
    ids_name = sys.argv[sys.argv.index("--ids-file") + 1] if "--ids-file" in sys.argv else "new-items.txt"
    with open(os.path.join(OUT, ids_name), "w") as f:
        f.write("".join(i + "\n" for i in ids))
    print(f"{len(ids)} new findings appended after f-{last:04d}")


def main():
    seed = int(sys.argv[sys.argv.index("--seed") + 1]) if "--seed" in sys.argv else 66
    if "--append" in sys.argv:
        return append(seed)
    items = []
    for path in sorted(glob.glob(os.path.join(RUNS, "*", "*.json"))):
        case, arm, rep = parse_name(path)
        if arm in CONTAMINATED:
            continue
        doc = json.load(open(path))
        it = wachiman_findings(doc) if "findings" in doc else claude_findings(doc.get("result") or "")
        for file_, line, sev, text in it:
            if not text:
                continue
            items.append((case, file_, line, sev, text, "demo-shop" if case in DEMO else "hard", arm, rep))
    random.Random(seed).shuffle(items)
    os.makedirs(OUT, exist_ok=True)
    esc = lambda s: str(s).replace("\\", "\\\\").replace("\t", "\\t").replace("\r", "").replace("\n", "\\n")
    with open(os.path.join(OUT, "pool.tsv"), "w") as p, open(os.path.join(OUT, "pool-key.tsv"), "w") as k:
        p.write("item_id\tcase\tfile\tline\tseverity_as_reported\ttext\n")
        k.write("item_id\tset\tcase\tarm\trepeat\n")
        for i, (case, file_, line, sev, text, st, arm, rep) in enumerate(items, 1):
            iid = f"f-{i:04d}"
            p.write("\t".join([iid, case, esc(file_), esc(line), sev, esc(text)]) + "\n")
            k.write("\t".join([iid, st, case, arm, rep]) + "\n")
    print(f"{len(items)} findings")


if __name__ == "__main__":
    main()
