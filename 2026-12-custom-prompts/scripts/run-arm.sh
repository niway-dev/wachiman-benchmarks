#!/usr/bin/env bash
# Run one arm of one case. Writes runs/<case>/<arm>.json (or .md for Wachiman's stderr log) and
# appends to runs/costs.tsv: case arm cost_usd seconds model.
# usage: run-arm.sh <case> <A|B-dev|B-std|C-dev|C-std> <work-dir>
set -uo pipefail
case_id=$1; arm=$2; work=$3
HERE=$(cd "$(dirname "$0")/.." && pwd)
OUT=$HERE/runs/$case_id; mkdir -p "$OUT"
unset ANTHROPIC_API_KEY
MODEL=claude-sonnet-5-5; EFFORT=high      # Wachiman's defaults (configuration.md); demo-shop .wachiman.yml sets neither
start=$(date +%s)
case $arm in
  A|B-dev|B-std)
    d=$work/$case_id/$arm
    base=$(cat "$work/$case_id/base-$arm.sha")
    env -u ANTHROPIC_API_KEY wachiman local --repo-dir "$d" --base "$base" --profile personal \
      --format json --output "$OUT/$arm.json" 2> "$OUT/$arm.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.execution.costUsdEstimate // empty' "$OUT/$arm.json" 2>/dev/null)
    ;;
  C-dev|C-std)
    d=$work/$case_id/A
    base=$(cat "$work/$case_id/base-A.sha")
    pf=$HERE/prompts/$([ "$arm" = C-dev ] && echo dev.md || echo standards.md)
    prompt="Review the change between $base and HEAD in this repository (run \`git diff $base..HEAD\`). $(cat "$pf") Report each problem as: severity (high/medium/low), file:line, and a short explanation."
    ( cd "$d" && printf '%s' "$prompt" | env -u ANTHROPIC_API_KEY CLAUDE_CONFIG_DIR="$HOME/.claude-personal" claude -p --output-format json \
        --model "$MODEL" --effort "$EFFORT" --max-budget-usd 3 \
        --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)" ) > "$OUT/$arm.json" 2> "$OUT/$arm.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.total_cost_usd // empty' "$OUT/$arm.json" 2>/dev/null)
    ;;
  *) echo "unknown arm $arm" >&2; exit 2 ;;
esac
[ -f "$HERE/runs/costs.tsv" ] && { grep -v -P "^$case_id\t$arm\t" "$HERE/runs/costs.tsv" > "$HERE/runs/costs.tmp"; mv "$HERE/runs/costs.tmp" "$HERE/runs/costs.tsv"; }
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$case_id" "$arm" "${cost:-CAPTURE_FAILED}" "$secs" "$MODEL" "rc=$rc" >> "$HERE/runs/costs.tsv"
echo "$case_id $arm rc=$rc cost=${cost:-CAPTURE_FAILED} ${secs}s"
