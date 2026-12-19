#!/usr/bin/env bash
# Judge converted findings with ReviewBench's own evaluator and its leaderboard judge (Claude Sonnet 5).
# usage: judge.sh <ReviewBench checkout> <findings dir> <output json> [concurrency]
# Needs ANTHROPIC_API_KEY. judge-models.json sets compat.forceAdaptiveThinking: without it the bundled
# pi SDK sends thinking.type=enabled, which Claude Sonnet 5 rejects with a 400, and every PR fails
# with "matcher returned invalid JSON response".
# env: RUN_META (default: run-meta.json in the findings directory's parent, where review.sh wrote its section),
#      CORPUS (the PRs that were meant to be scored, default <ReviewBench>/corpus/test/test.json)
# Records the judge's provenance in run-meta.json before judging (ReviewBench commit, SHA-256 of the --golden directory,
# the findings directory, test.json, the manifest, the converter and judge-models.json). After judging it rebuilds the
# recall breakdown from the golden records the judge scored and checks it against the results (analyze_results.py):
# <output>.breakdown.md and <output>.breakdown.json on success, a non-zero exit and the mismatches on failure.
set -euo pipefail
RB=$(cd "$1" && pwd); FINDINGS=$(cd "$2" && pwd); OUT=$(realpath -m "$3"); CONC=${4:-4}
HERE=$(cd "$(dirname "$0")" && pwd)
[ -n "${ANTHROPIC_API_KEY:-}" ] || { echo "set ANTHROPIC_API_KEY"; exit 2; }
python3 -I "$HERE/run_meta.py" judge "${RUN_META:-$(dirname "$FINDINGS")/run-meta.json}" --rb "$RB" --golden "$RB/golden" \
  --manifest "$RB/corpus/manifest.json" --findings "$FINDINGS" --judge-models "$HERE/judge-models.json" \
  --provider anthropic --model claude-sonnet-5 --concurrency "$CONC"
mkdir -p "$RB/.judge" "$(dirname "$OUT")" && cp "$HERE/judge-models.json" "$RB/.judge/models.json"
(cd "$RB" && PI_CODING_AGENT_DIR=$RB/.judge npm run judge -- --candidate "$FINDINGS" --golden ./golden \
  --manifest ./corpus/manifest.json --provider anthropic --model claude-sonnet-5 --output "$OUT" \
  --repo-dir "${JUDGE_REPOS:-$RB/.reviewbench-repos}" --concurrency "$CONC")
python3 -I "$HERE/analyze_results.py" --results "$OUT" --golden "$RB/golden" --findings "$FINDINGS" \
  --corpus "${CORPUS:-$RB/corpus/test/test.json}" --json "${OUT%.json}.breakdown.json" > "${OUT%.json}.breakdown.md" \
  || { rm -f "${OUT%.json}.breakdown.md" "${OUT%.json}.breakdown.json"
       echo "judge.sh: the breakdown did not reconcile with $OUT; see the errors above" >&2; exit 1; }
echo "breakdown: ${OUT%.json}.breakdown.md"
