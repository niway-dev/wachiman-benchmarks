#!/usr/bin/env bash
# Judge converted findings with ReviewBench's own evaluator and its leaderboard judge (Claude Sonnet 5).
# usage: judge.sh <ReviewBench checkout> <findings dir> <output json> [concurrency]
# Needs ANTHROPIC_API_KEY. judge-models.json sets compat.forceAdaptiveThinking: without it the bundled
# pi SDK sends thinking.type=enabled, which Claude Sonnet 5 rejects with a 400, and every PR fails
# with "matcher returned invalid JSON response".
set -euo pipefail
RB=$1; FINDINGS=$2; OUT=$3; CONC=${4:-4}
HERE=$(cd "$(dirname "$0")" && pwd)
[ -n "${ANTHROPIC_API_KEY:-}" ] || { echo "set ANTHROPIC_API_KEY"; exit 2; }
mkdir -p "$RB/.judge" && cp "$HERE/judge-models.json" "$RB/.judge/models.json"
cd "$RB" && PI_CODING_AGENT_DIR=$RB/.judge npm run judge -- --candidate "$FINDINGS" --golden ./golden \
  --manifest ./corpus/manifest.json --provider anthropic --model claude-sonnet-5 --output "$OUT" \
  --repo-dir "${JUDGE_REPOS:-$RB/.reviewbench-repos}" --concurrency "$CONC"
