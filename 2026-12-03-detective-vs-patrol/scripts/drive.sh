#!/usr/bin/env bash
# Paired runs: per case, patrol then detective. Stops on cumulative est. cost > $20 or a case failing twice.
set -u
cd "$1"; export WACHIMAN_DIR="$2"; unset ANTHROPIC_API_KEY
OUT=2026-12-03-detective-vs-patrol/runs
IDS="git-timeout-no-force-kill-permit-leak live-buffer-charged-before-coalescing-9715 checkpoint-ignore-probe-drops-untracked-14892 ssh-stale-pid-wrong-process detach-session-strands-pending-approval usage-resume-agent-cancelled-on-restart-29838"
mkdir -p $OUT/patrol $OUT/detective
for id in $IDS; do for mode in patrol detective; do
  ok=0
  for attempt in 1 2; do
    s=$(date +%s)
    if CASE_IDS=$id t3code/scripts/run-set.sh /tmp/t3code-fork escaped $OUT/$mode -- --mode $mode > /tmp/dvp-driver/$mode-$id-$attempt.log 2>&1; then
      printf '%s\t%s\t%s\t%s\n' "$mode" "$id" "$attempt" "$(( $(date +%s) - s ))" >> $OUT/wallclock.tsv; ok=1; break
    fi
    echo "FAIL $mode $id attempt $attempt"
  done
  [ $ok -eq 1 ] || { echo "STOP: $mode $id failed twice"; exit 3; }
  total=$(cat $OUT/*/*.json | jq -s '[.[].execution.costUsdEstimate // 0] | add')
  echo "done $mode $id  cumulative \$$total"
  awk -v t="$total" 'BEGIN{exit !(t>20)}' && { echo "STOP: cumulative $total > 20"; exit 4; }
done; done
echo ALL DONE
