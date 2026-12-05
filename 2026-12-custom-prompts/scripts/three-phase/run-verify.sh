#!/usr/bin/env bash
# Runs verify.ts for every (case, repeat) of the arms given, 3P first. Stops when one verifier call costs more than
# $0.60 or when the new spend of the job (scorer + verifier + the discarded call) passes $8.
# usage: run-verify.sh <engine-copy> <hard-work> <arm>...
set -uo pipefail
HERE=$(cd "$(dirname "$0")/../.." && pwd)
export ENGINE_COPY=$1 HARD_WORK=$2 TMPDIR=${TMPDIR:-$HOME/.cache/wachiman-bench-tmp}; shift 2
spent() { jq -s '[.[].cost_verifier] | add // 0' "$HERE"/three-phase/verifier/*.json "$HERE"/three-phase/discarded/*.json 2>/dev/null; }
for arm in "$@"; do
  for case in ao-9055 t3-git-timeout t3-detach-session; do
    for rep in r1 r2 r3; do
      total=$(echo "$(spent) + $(jq '[.[].cost]|add' "$HERE/three-phase/scores.json")" | bc -l)
      if [ "$(echo "$total > 8" | bc -l)" = 1 ]; then echo "STOP: job spend $total > 8"; exit 3; fi
      (cd "$HERE/scripts/three-phase" && bun verify.ts "$case" "$rep" "$arm") 2>&1 | tail -2
      f=$HERE/three-phase/verifier/$case.$rep.$arm.json
      [ -f "$f" ] || { echo "STOP: no output for $case $rep $arm"; exit 4; }
      c=$(jq .cost_verifier "$f")
      if [ "$(echo "$c > 0.60" | bc -l)" = 1 ]; then echo "STOP: $case $rep $arm call cost $c > 0.60"; exit 5; fi
    done
  done
done
echo done spent "$(spent)"
