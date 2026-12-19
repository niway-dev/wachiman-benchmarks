#!/usr/bin/env bash
# Clone each ReviewBench test-set PR from its frozen mirror (review-bench/<owner>_<repo>)
# and put a branch pr-<n> at its head, so `wachiman local` reviews a named branch.
# usage: fetch.sh <ReviewBench checkout> <work dir>
set -euo pipefail
RB=$1; W=$2; mkdir -p "$W/repos"
python3 -I -c '
import json,sys
for p in json.load(open(sys.argv[1])):
    o,r=p["repo"].removeprefix("https://github.com/").split("/")
    print("\t".join([o+"_"+r,str(p["pr_number"]),p["base"],p["head"]]))
' "$RB/corpus/test/test.json" > "$W/worklist.tsv"
while IFS=$'\t' read -r nwo n base head; do
  dir="$W/repos/$nwo"
  [ -d "$dir/.git" ] || git clone -q --filter=blob:none --no-checkout "https://github.com/review-bench/$nwo.git" "$dir" \
    || { echo "FAILED clone $nwo"; continue; }
  git -C "$dir" cat-file -e "$head^{commit}" 2>/dev/null || git -C "$dir" fetch -q origin "$head" || { echo "FAILED head $nwo $n"; continue; }
  git -C "$dir" cat-file -e "$base^{commit}" 2>/dev/null || git -C "$dir" fetch -q origin "$base" || { echo "FAILED base $nwo $n"; continue; }
  git -C "$dir" branch -f "pr-$n" "$head"
  echo "ok $nwo #$n"
done < "$W/worklist.tsv"
