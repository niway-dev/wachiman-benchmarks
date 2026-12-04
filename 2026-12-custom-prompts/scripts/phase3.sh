#!/usr/bin/env bash
# Phase 3 runs with a cost gate: stop if one run exceeds $6 or the phase total exceeds $20.
# usage: scripts/phase3.sh <hard-work-dir>   (the dir that holds ao-9055, t3-git-timeout, t3-detach-session)
set -u
W=$1; HERE=$(cd "$(dirname "$0")" && pwd)
total=0
run() {  # case arm [repeat]
  out=$("$HERE/run-arm.sh" "$@" "$W" 2>&1 | tail -1)
  echo "$out"
}
jobs_list=()
for c in ao-9055 t3-git-timeout t3-detach-session; do
  for r in r2 r3; do jobs_list+=("$c A $r" "$c C-dev-isolated $r"); done
  jobs_list+=("$c D" "$c D-dev")
done
for j in "${jobs_list[@]}"; do
  set -- $j
  case_id=$1; arm=$2; rep=${3:-}
  out=$("$HERE/run-arm.sh" "$case_id" "$arm" "$W" $rep 2>&1 | tail -1); echo "$out"
  cost=$(echo "$out" | sed -n 's/.*cost=\([0-9.]*\).*/\1/p')
  [ -n "$cost" ] || { echo "GATE: no cost captured, stopping"; exit 3; }
  total=$(python3 -c "print($total+$cost)")
  python3 -c "import sys; sys.exit(0 if $cost<=6 and $total<=20 else 1)" || { echo "GATE: cost $cost or total $total over the limit, stopping"; exit 4; }
done
echo "phase3 total $total"
