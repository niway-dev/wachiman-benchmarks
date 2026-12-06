#!/usr/bin/env bash
# Run one arm of one case. Writes runs/<case>/<arm>.json (or .md for Wachiman's stderr log) and
# appends to runs/costs.tsv: case arm cost_usd seconds model.
# usage: run-arm.sh <case> <A|B-dev|B-std|D|D-dev|C-dev-isolated|C-std-isolated|W-*> <work-dir> [repeat, e.g. r2]
# D = detective mode (--mode detective) on the A repo; D-dev = detective on the B-dev repo.
# W-* = the pitch arms, Wachiman on the A repo with the repository's dev.md prompt or patrol-v2, Context Graph on,
#   --result-version 2 (per-finding sources and hunkLedger kept in the JSON):
#   W-own-instead          --prompt dev.md --prompt-runs instead
#   W-own-instead-vsonnet  W-own-instead + --verify, verifier WACHIMAN_VERIFIER_MODEL=claude-sonnet-5-5
#   W-own-beside           --prompt dev.md --prompt-runs beside
#   W-default-graph        default patrol
#   W-default-v2           --mode patrol-v2
# E0|E1|E2|E3 = the worktree engine (WACHIMAN_ENGINE_DIR, bin/wachiman, the launcher the installed command uses)
#   on the A repo, patrol, no focus file: E0 WACHIMAN_EXPERIMENT unset, E1 targeted-reads, E2 targeted-reads,lean-instructions, E3 lean-instructions.
# With a repeat tag, files and the costs.tsv arm are <arm>.<repeat>.
# Environment (all optional unless noted):
#   RUNS_DIR                  where outputs and costs.tsv go (default: <this folder>/runs, the baseline)
#   WACHIMAN_CMD              command that starts the engine for A to D-dev and W-* (default: wachiman); may hold several words,
#                             e.g. "/path/to/wachiman/bin/wachiman"
#   WACHIMAN_ENGINE_DIR       engine checkout for E0 to E3 (required for those arms)
#   BENCH_TMPDIR              TMPDIR for the engine (default: $HOME/.cache/wachiman-bench-tmp; /tmp has a user quota)
#   BENCH_PROFILE             Wachiman profile with the own key (default: personal)
#   BENCH_CLAUDE_CONFIG_DIR   Claude Code config dir with the own key, for the C arms (default: $HOME/.claude-personal)
set -uo pipefail
case_id=$1; arm=$2; work=$3; rep=${4:-}
tag=$arm${rep:+.$rep}
HERE=$(cd "$(dirname "$0")/.." && pwd)
RUNS_DIR=${RUNS_DIR:-$HERE/runs}
OUT=$RUNS_DIR/$case_id; mkdir -p "$OUT"
read -r -a WM <<< "${WACHIMAN_CMD:-wachiman}"
PROFILE=${BENCH_PROFILE:-personal}
mkdir -p "${BENCH_TMPDIR:=$HOME/.cache/wachiman-bench-tmp}"
export TMPDIR=$BENCH_TMPDIR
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
    env -u ANTHROPIC_API_KEY "${WM[@]}" local --repo-dir "$d" --base "$base" --profile "$PROFILE" ${extra[@]+"${extra[@]}"} \
      --format json --output "$OUT/$tag.json" 2> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.execution.costUsdEstimate // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  W-own-instead|W-own-instead-vsonnet|W-own-beside|W-default-graph|W-default-v2)
    d=$work/$case_id/A
    base=$(cat "$work/$case_id/base-A.sha")
    # Context Graph is set explicitly so the arms do not depend on the default. --verify uses the env var
    # WACHIMAN_VERIFIER_MODEL: the engine has no --verifier-model flag.
    wenv=(WACHIMAN_CONTEXT_GRAPH=1); wargs=(--result-version 2)
    case $arm in
      W-own-instead) wargs+=(--prompt "$HERE/prompts/dev.md" --prompt-runs instead) ;;
      W-own-instead-vsonnet) wargs+=(--prompt "$HERE/prompts/dev.md" --prompt-runs instead --verify); wenv+=(WACHIMAN_VERIFIER_MODEL=claude-sonnet-5-5) ;;
      W-own-beside) wargs+=(--prompt "$HERE/prompts/dev.md" --prompt-runs beside) ;;
      W-default-graph) ;;
      W-default-v2) wargs+=(--mode patrol-v2) ;;
    esac
    env -u ANTHROPIC_API_KEY "${wenv[@]}" "${WM[@]}" local --repo-dir "$d" --base "$base" --profile "$PROFILE" "${wargs[@]}" \
      --format json --output "$OUT/$tag.json" 2> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.execution.costUsdEstimate // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  E0|E1|E2|E3)
    ENGINE_DIR=${WACHIMAN_ENGINE_DIR:?set WACHIMAN_ENGINE_DIR to the engine checkout for E0 to E3}
    case $arm in E0) exp="" ;; E1) exp=targeted-reads ;; E2) exp=targeted-reads,lean-instructions ;; E3) exp=lean-instructions ;; esac
    d=$work/$case_id/A
    base=$(cat "$work/$case_id/base-A.sha")
    echo "engine $("$ENGINE_DIR/bin/wachiman" --version) commit $(git -C "$ENGINE_DIR" rev-parse --short HEAD) experiment='${exp}'" > "$OUT/$tag.stderr.log"
    env -u ANTHROPIC_API_KEY -u WACHIMAN_EXPERIMENT ${exp:+WACHIMAN_EXPERIMENT=$exp} "$ENGINE_DIR/bin/wachiman" local --repo-dir "$d" --base "$base" --profile "$PROFILE" \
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
    ( cd "$d" && printf '%s' "$prompt" | env -u ANTHROPIC_API_KEY ${isoenv[@]+"${isoenv[@]}"} CLAUDE_CONFIG_DIR="${BENCH_CLAUDE_CONFIG_DIR:-$HOME/.claude-personal}" claude -p --output-format json \
        --model "$MODEL" --effort "$EFFORT" --max-budget-usd 3 ${iso[@]+"${iso[@]}"} \
        --allowedTools "Read,Grep,Glob,Bash(git diff:*),Bash(git log:*),Bash(git show:*)" ) > "$OUT/$tag.json" 2> "$OUT/$tag.stderr.log"
    rc=$?
    secs=$(( $(date +%s) - start ))
    cost=$(jq -r '.total_cost_usd // empty' "$OUT/$tag.json" 2>/dev/null)
    ;;
  *) echo "unknown arm $arm" >&2; exit 2 ;;
esac
COSTS=$RUNS_DIR/costs.tsv
[ -f "$COSTS" ] && { grep -v -P "^$case_id\t$tag\t" "$COSTS" > "$COSTS.tmp"; mv "$COSTS.tmp" "$COSTS"; }
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$case_id" "$tag" "${cost:-CAPTURE_FAILED}" "$secs" "$MODEL" "rc=$rc" >> "$COSTS"
echo "$case_id $arm rc=$rc cost=${cost:-CAPTURE_FAILED} ${secs}s"
