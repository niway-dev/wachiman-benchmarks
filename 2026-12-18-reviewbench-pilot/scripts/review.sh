#!/usr/bin/env bash
# Review every worklist PR with `wachiman local`, QUEUES queues in parallel, up to 2 attempts each.
# usage: review.sh <work dir> <run label> [model] [effort]
# env: PROFILE (wachiman profile, default personal), QUEUES (default 2), BUDGET (USD per review, default 10), ONLY (regex on the worklist row),
#      RB (ReviewBench checkout, default <work dir>/ReviewBench), WACHIMAN_GIT_SHA or WACHIMAN_REPO (which Wachiman commit runs; see run_meta.py)
# Writes <run dir>/run-meta.json first: Wachiman version and git commit, ReviewBench commit, model, effort, budget. It refuses to
# start when it cannot tell which Wachiman commit is running, so a result never carries only a version number.
set -uo pipefail
W=$1; LABEL=$2; MODEL=${3:-claude-sonnet-5-5}; EFFORT=${4:-high}
QUEUES=${QUEUES:-2}; BUDGET=${BUDGET:-10}
HERE=$(cd "$(dirname "$0")" && pwd)
RUN=$W/runs/$LABEL; mkdir -p "$RUN/reviews" "$RUN/wt"
log() { echo "$(date +%H:%M:%S) $*" | tee -a "$RUN/run.log"; }
[ -n "${ANTHROPIC_API_KEY:-}" ] && { echo "unset ANTHROPIC_API_KEY first"; exit 2; }
python3 -I "$HERE/run_meta.py" review "$RUN/run-meta.json" --rb "${RB:-$W/ReviewBench}" --label "$LABEL" --model "$MODEL" \
  --effort "$EFFORT" --budget "$BUDGET" --queues "$QUEUES" --profile "${PROFILE:-personal}" || exit 2
log "run $LABEL: wachiman $(wachiman --version), model $MODEL, effort $EFFORT, queues $QUEUES, budget \$$BUDGET"
queue() {
  while IFS=$'\t' read -r nwo n base head; do
    out=$RUN/reviews/$nwo-$n.json; wt=$RUN/wt/$nwo-$n
    for attempt in 1 2; do
      [ -s "$out" ] && break
      git -C "$W/repos/$nwo" worktree prune
      [ -d "$wt" ] || git -C "$W/repos/$nwo" worktree add -q "$wt" "pr-$n"
      s=$(date +%s)
      env -u ANTHROPIC_API_KEY AGENT_REVIEW_MODEL=$MODEL AGENT_REVIEW_EFFORT=$EFFORT AGENT_REVIEW_BUDGET_USD=$BUDGET \
        wachiman local --repo-dir "$wt" --base "$base" --format json --profile "${PROFILE:-personal}" \
        --max-depth 5000 --output "$out" 2> "$RUN/reviews/$nwo-$n.stderr"
      log "review $nwo #$n attempt $attempt exit $? $(( $(date +%s) - s ))s"
    done
    git -C "$W/repos/$nwo" worktree remove --force "$wt" 2>/dev/null
  done < "$1"
}
grep -E "${ONLY:-.}" "$W/worklist.tsv" > "$RUN/worklist.tsv"
for q in $(seq 1 "$QUEUES"); do awk -v q="$q" -v Q="$QUEUES" 'NR%Q==q%Q' "$RUN/worklist.tsv" > "$RUN/queue-$q.tsv"; done
for q in $(seq 1 "$QUEUES"); do queue "$RUN/queue-$q.tsv" & done
wait
log "reviews done: $(find "$RUN/reviews" -name '*.json' -size +0 | wc -l) of $(wc -l < "$RUN/worklist.tsv")"
