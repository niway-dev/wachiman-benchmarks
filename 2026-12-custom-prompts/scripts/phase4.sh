#!/usr/bin/env bash
# Phase 4 (experiments E0/E1/E2) with a cost gate: stop if one run exceeds $1.5 or the phase total exceeds $15.
# usage: scripts/phase4.sh <work-dir> <case> <arm:repeat>...    (work-dir holds the case; repeat may be empty, e.g. "E0:")
# Totals are kept in runs/$TOTALFILE (append-only, one cost per line) so parallel callers share the gate.
set -u
TOTALFILE=${TOTALFILE:-phase4.total}
W=$1; c=$2; shift 2; HERE=$(cd "$(dirname "$0")" && pwd)
for j in "$@"; do
  arm=${j%%:*}; rep=${j#*:}
  out=$("$HERE/run-arm.sh" "$c" "$arm" "$W" $rep 2>&1 | tail -1); echo "$out"
  cost=$(echo "$out" | sed -n 's/.*cost=\([0-9.]*\).*/\1/p')
  [ -n "$cost" ] || { echo "GATE: no cost captured for $c $j, stopping"; exit 3; }
  echo "$cost" >> "$HERE/../runs/$TOTALFILE"
  total=$(awk '{s+=$1} END{print s}' "$HERE/../runs/$TOTALFILE")
  python3 -c "import sys; sys.exit(0 if $cost<=${MAXRUN:-1.5} and $total<=${MAXTOTAL:-15} else 1)" || { echo "GATE: cost $cost or total $total over the limit, stopping"; exit 4; }
done
