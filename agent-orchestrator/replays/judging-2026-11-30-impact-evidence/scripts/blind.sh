#!/usr/bin/env bash
# Blind the A/B runs: one findings file per run under a random id, the mapping kept apart.
set -euo pipefail
S=$1; out=$S/judge/runs; rm -rf $out; mkdir -p $out; : > $S/judge/mapping.tsv
for f in $S/ab/base/*.json $S/ab/impact/*.json; do
  arm=$(basename $(dirname $f)); b=$(basename $f .json); ev=${b%-run*}
  id=$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')
  printf "%s\t%s\t%s\t%s\n" "$id" "$arm" "$b" "$ev" >> $S/judge/mapping.tsv
  { echo "# Run $id (event $ev)"; jq -r '.findings[] | "\n## \(.path):\(.line) [\(.severity)] \(.title)\n\(.body)"' $f; } > $out/$ev--$id.md
done
wc -l < $S/judge/mapping.tsv
