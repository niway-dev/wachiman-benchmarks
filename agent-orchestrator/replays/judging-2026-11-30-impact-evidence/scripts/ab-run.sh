#!/usr/bin/env bash
# usage: ab-run.sh <engine-dir> <arm-name> <runs> [env assignments...]
set -u
S=<scratch>
B=~/Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks/agent-orchestrator
ENGINE=$1; ARM=$2; RUNS=$3; shift 3
mkdir -p $S/ab/$ARM
for r in $(seq 1 $RUNS); do
for ev in 8832-r1 9086-r1 9055-r1 9055-r2 9055-r5 9148-r1 8714-r1 8764-r1 9095-r1; do
  base=$(awk -F'\t' -v e=$ev '$1==e{print $4}' $B/replays/events.tsv)
  out=$S/ab/$ARM/$ev-run$r.json; [ -s $out ] && continue
  echo "$(date +%T) $ARM $ev run$r"
  env -u ANTHROPIC_API_KEY WACHIMAN_DIR=$ENGINE "$@" wachiman local --repo-dir $S/aowt-$ev --base $base --profile personal --format json --output $out > $S/ab/$ARM/$ev-run$r.log 2>&1 || echo "  failed $ev run$r"
done; done
echo done
