"""Count the blind verdicts of an OSS evaluation folder per judge, sample and arm, and join the Martian extras review.

usage: python3 -I verdicts.py oss <evaluation dir> [arm ...]
       python3 -I verdicts.py extras <key.json> <verdicts dir>
"""
import collections, csv, glob, json, sys

NAMES = {"real-critical": "high", "real-important": "high", "real-minor": "minor", "style-nit": "style",
         "false-positive": "false_positive", "unverifiable": "unverifiable"}
if sys.argv[1] == "oss":
    root, arms = sys.argv[2], sys.argv[3:]
    key, out = json.load(open(root + "/key/key.json")), {}
    for folder, judge in (("judged", "claude-sonnet-5-5"), ("judged-cross", "gpt-6.3-astra")):
        c = collections.defaultdict(lambda: dict.fromkeys(dict.fromkeys(NAMES.values()), 0))
        cases = set()
        for f in glob.glob(f"{root}/{folder}/*.json"):
            j = json.load(open(f)); k = key[j["case_id"]]; cases.add(j["case_id"])
            for x in j.get("findings") or []:
                arm = k["arms"][x["arm_label"]]["tool"]
                if not arms or arm in arms:
                    c[k["mode"], arm][NAMES[x["verdict"]]] += 1
        out[judge] = {"pull_requests": len(cases), "counts": [dict(sample=m, arm=a, **v) for (m, a), v in sorted(c.items())]}
    json.dump(out, sys.stdout, indent=1); print()
else:
    key = json.load(open(sys.argv[2])); w = csv.writer(sys.stdout, delimiter="\t", lineterminator="\n")
    w.writerow(["id", "arm", "pull_request", "posted_severity", "verdict", "preexisting", "duplicate_of", "evidence"])
    rows = {j["id"]: j for f in glob.glob(sys.argv[3] + "/*.jsonl") for j in map(json.loads, filter(str.strip, open(f)))}
    assert set(rows) == set(key)
    for i in sorted(rows):
        r, k = rows[i], key[i]
        w.writerow([i, {"s55": "sonnet-5-5", "s56": "sonnet-5-6"}[k["arm"]], k["url"], k["severity"], r["verdict"],
                    str(bool(r["preexisting"])).lower(), r["duplicate_of"] or "", " ".join(r["evidence"].split())])
