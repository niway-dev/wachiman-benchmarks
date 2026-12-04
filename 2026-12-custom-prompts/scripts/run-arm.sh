#!/usr/bin/env bash
# Run one arm of one case. Writes runs/<case>/<arm>.json (or .md for Wachiman's stderr log) and
# appends to runs/costs.tsv: case arm cost_usd seconds model.
# usage: run-arm.sh <case> <A|B-dev|B-std|D|D-dev|C-dev-isolated|C-std-isolated> <work-dir> [repeat, e.g. r2]
# D = detective mode (--mode detective) on the A repo; D-dev = detective on the B-dev repo.
# E0|E1|E2|E3 = the worktree engine (WACHIMAN_ENGINE_DIR, bin/wachiman, the launcher the installed command uses)
#   on the A repo, patrol, no focus file: E0 WACHIMAN_EXPERIMENT unset, E1 targeted-reads, E2 targeted-reads,lean-instructions, E3 lean-instructions.
# With a repeat tag, files and the costs.tsv arm are <arm>.<repeat>.
set -uo pipefail
case_id=$1; arm=$2; work=$3; rep=${4:-}
tag=$arm${rep:+.$rep}
HERE=$(cd "$(dirname "$0")/.." && pwd)
OUT=$HERE/runs/$case_id; mkdir -p "$OUT"
unset ANTHROPIC_API_KEY
MODEL=claude-sonnet-5-5; EFFORT=high      # Wachiman's defaults (configuration.md); demo-shop .wachiman.yml sets neither
start=$(date +%s)
case $arm in
  A|B-dev|B-std|D|D-dev)
    repo=$arm; extra=()
    [ "$arm" = D ] && { repo=A; extra=(--mode detective); }
    [ "$arm" = D-dev ] && { repo=B-dev; extra=(--mode detective); }
    d=$work/$case_id/$repo
    base=$(cat "$work/$case_id/base-$repo.sha")
    env -u ANTHROPIC_API_KEY wachiman local --repo-dir "$d" --base "$base" --profile personal ${extra[@]+"${extra[@]}"} \
      --format json --output "$OUT/$tag.json" 2> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.execution.costUsdEstimate // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  E0|E1|E2|E3)
    ENGINE_DIR=${WACHIMAN_ENGINE_DIR:-/home/cristian/Documents/Workspace/Personal/wachiman-workspace/wachiman/.claude/worktrees/lean-patrol}
    case $arm in E0) exp="" ;; E1) exp=targeted-reads ;; E2) exp=targeted-reads,lean-instructions ;; E3) exp=lean-instructions ;; esac
    d=$work/$case_id/A
    base=$(cat "$work/$case_id/base-A.sha")
    echo "engine $("$ENGINE_DIR/bin/wachiman" --version) commit $(git -C "$ENGINE_DIR" rev-parse --short HEAD) experiment='${exp}'" > "$OUT/$tag.stderr.log"
    mkdir -p "${BENCH_TMPDIR:=$HOME/.cache/wachiman-bench-tmp}"   # /tmp has a user quota; the engine snapshots the base under TMPDIR
    env -u ANTHROPIC_API_KEY -u WACHIMAN_EXPERIMENT TMPDIR="$BENCH_TMPDIR" ${exp:+WACHIMAN_EXPERIMENT=$exp} "$ENGINE_DIR/bin/wachiman" local --repo-dir "$d" --base "$base" --profile personal \
      --format json --output "$OUT/$tag.json" 2>> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.execution.costUsdEstimate // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  C-dev|C-std|C-dev-isolated|C-std-isolated)
    d=$work/$case_id/A
    base=$(cat "$work/$case_id/base-A.sha")
    case $arm in C-dev*) pf=$HERE/prompts/dev.md ;; *) pf=$HERE/prompts/standards.md ;; esac
    iso=(); isoenv=(); case $arm in *-isolated) isoenv=(ANTHROPIC_DEFAULT_HAIKU_MODEL=$MODEL ANTHROPIC_SMALL_FAST_MODEL=$MODEL); iso=(--restricted --strict-mcp-config --disable-slash-commands --no-session-persistence --settings "$HERE/scripts/c-isolated.settings.json" --tools "Read,Grep,Glob,Bash" --disallowedTools "Read(//proc/**),Grep(//proc/**),Glob(//proc/**)") ;; esac
    prompt="Review the change between $base and HEAD in this repository (run \`git diff $base..HEAD\`). $(cat "$pf") Report each problem as: severity (high/medium/low), file:line, and a short explanation."
    ( cd "$d" && printf '%s' "$prompt" | env -u ANTHROPIC_API_KEY ${isoenv[@]+"${isoenv[@]}"} CLAUDE_CONFIG_DIR="$HOME/.claude-personal" claude -p --output-format json \
        --model "$MODEL" --effort "$EFFORT" --max-budget-usd 3 ${iso[@]+"${iso[@]}"} \
        --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)" ) > "$OUT/$tag.json" 2> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.total_cost_usd // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  *) echo "unknown arm $arm" >&2; exit 2 ;;
esac
[ -f "$HERE/runs/costs.tsv" ] && { grep -v -P "^$case_id\t$tag\t" "$HERE/runs/costs.tsv" > "$HERE/runs/costs.tmp"; mv "$HERE/runs/costs.tmp" "$HERE/runs/costs.tsv"; }
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$case_id" "$tag" "${cost:-CAPTURE_FAILED}" "$secs" "$MODEL" "rc=$rc" >> "$HERE/runs/costs.tsv"
echo "$case_id $arm rc=$rc cost=${cost:-CAPTURE_FAILED} ${secs}s"
