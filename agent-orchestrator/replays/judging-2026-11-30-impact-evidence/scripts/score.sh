#!/usr/bin/env bash
# Join blind verdicts with the arm mapping and the target flags; print per-arm recall.
set -euo pipefail
S=$1; J=$S/judge
awk -F'\t' '{t=($3!="hunk" && $4 ~ /^repo-context/)?"target":"other"; print $1"\t"t}' $J/items.tsv > $J/itemflag.tsv
cat $J/out/*-verdicts.tsv | awk -F'\t' '$1!="item"' > $J/verdicts.all.tsv
awk -F'\t' 'FNR==NR&&FILENAME~/itemflag/{f[$1]=$2;next} FILENAME~/mapping/{arm[$1]=$2;name[$1]=$3;next} {r=$2; sub(/^.*--/,"",r); sub(/\.md$/,"",r); print $1"\t"f[$1]"\t"arm[r]"\t"name[r]"\t"$3"\t"$4}' $J/itemflag.tsv $J/mapping.tsv $J/verdicts.all.tsv > $J/joined.tsv
echo "== recall (yes / yes+partial) per arm and item class, counted over item x run"
awk -F'\t' '{k=$3" "$2; n[k]++; if($5=="yes")y[k]++; if($5=="yes"||$5=="partial")p[k]++} END{for(k in n) printf "%-14s n=%d yes=%d yes+partial=%d\n",k,n[k],y[k],p[k]}' $J/joined.tsv | sort
echo "== per target item: yes count per arm (out of 2 runs)"
awk -F'\t' '$2=="target"{if($5=="yes")y[$1" "$3]++; else if($5=="partial")pp[$1" "$3]++; seen[$1]=1} END{for(i in seen) printf "%s\tbase yes=%d partial=%d\timpact yes=%d partial=%d\n", i, y[i" base"], pp[i" base"], y[i" impact"], pp[i" impact"]}' $J/joined.tsv | sort
echo "== noise"
cat $J/out/*-runs.tsv | awk -F'\t' '$1!="run"' | while IFS=$'\t' read r e f u; do r=${r##*--}; r=${r%.md}; a=$(awk -F'\t' -v r=$r '$1==r{print $2}' $J/mapping.tsv); echo -e "$a\t$f\t$u"; done | awk -F'\t' '{f[$1]+=$2;u[$1]+=$3} END{for(a in f) print a, "findings="f[a], "unmatched="u[a]}'
