#!/usr/bin/env bash
# Run local Wachiman on the screening set (replay/screening-set.tsv), N times, on the signed-in
# Claude subscription. Saves each run's wachiman.review-result/2 file and its wachiman-cost lines.
#
# usage: screening-run.sh [-n|--dry-run] [--runs N] [--pin vX.Y.Z] [--out DIR] [--only ID]...
#                         <wachiman-dir> <kaipu-clone> <ao-clone>
#   wachiman-dir  a checkout of the engine at the pinned release (no other version is accepted)
#   kaipu-clone   a clone of niway-dev/kaipu-record that holds every SHA of the set (a bare one is fine)
#   ao-clone      a full or blob-less clone of OrchestratorInc/agent-orchestrator; run
#                 ../agent-orchestrator/scripts/fetch-heads.sh <ao-clone> first so the heads exist
#   --runs N      runs per case (default 3)
#   --pin         the release under test (default v1.22.2)
#   --out DIR     default: <repo root>/<today>-screening-baseline; output is DIR/run-<k>/<id>.{json,log,cost}
#   --only ID     run only this case (repeatable)
#   -n            print what would run, run nothing
# env: SCREENING_PROFILE  wachiman profile (default personal; see `wachiman profile list`)
# An existing non-empty .json is kept, so a stopped run resumes. ANTHROPIC_API_KEY is never passed on.
# Review settings are the engine's defaults (Sonnet 5.5, verifier off); only --no-verify is explicit,
# so the saved result is the input of screening-verify.sh.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
usage() { sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-2}"; }
DRY=0; RUNS=3; PIN=v1.22.2; OUT=""; ONLY=()
while :; do
  case "${1:-}" in
    -n|--dry-run) DRY=1; shift ;;
    --runs) RUNS=$2; shift 2 ;;
    --pin) PIN=$2; shift 2 ;;
    --out) OUT=$2; shift 2 ;;
    --only) ONLY+=("$2"); shift 2 ;;
    -h|--help) usage 0 ;;
    -*) usage ;;
    *) break ;;
  esac
done
[ "$#" -eq 3 ] || usage
W=$1; KAIPU=$2; AO=$3
case "$RUNS" in ''|*[!0-9]*|0) echo "screening-run: --runs must be a positive integer" >&2; exit 2 ;; esac
[ -n "$OUT" ] || OUT=$HERE/../$(date +%F)-screening-baseline
unset ANTHROPIC_API_KEY
PROFILE=${SCREENING_PROFILE:-personal}

# The engine must be the pinned release, or runs on different days stop being comparable.
[ -f "$W/src/cli.ts" ] && [ -f "$W/package.json" ] || { echo "screening-run: $W is not a Wachiman checkout" >&2; exit 2; }
have=$(sed -n 's/^ *"version": *"\([^"]*\)".*/\1/p' "$W/package.json" | head -1)
[ "v$have" = "$PIN" ] || { echo "screening-run: $W is v$have, the pin is $PIN" >&2; exit 2; }
if git -C "$W" rev-parse --git-dir >/dev/null 2>&1; then
  [ "$(git -C "$W" rev-parse HEAD)" = "$(git -C "$W" rev-parse "$PIN^{commit}" 2>/dev/null)" ] \
    || { echo "screening-run: $W is not at the commit of tag $PIN (check out the tag)" >&2; exit 2; }
fi
for c in "$KAIPU" "$AO"; do
  git -C "$c" rev-parse --git-dir >/dev/null 2>&1 || { echo "screening-run: '$c' is not a git clone" >&2; exit 2; }
done

want() { [ "${#ONLY[@]}" -eq 0 ] && return 0; local x; for x in "${ONLY[@]}"; do [ "$x" = "$1" ] && return 0; done; return 1; }
FAILED=(); N=0
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
for k in $(seq 1 "$RUNS"); do
  while IFS=$'\t' read -r id repo base head _; do
    [ "$id" = id ] && continue
    want "$id" || continue
    clone=$KAIPU; [ "$repo" = ao ] && clone=$AO
    dir=$OUT/run-$k; out=$dir/$id.json; log=$dir/$id.log
    wt=${TMPDIR:-/tmp}/screening-$id-$k
    N=$((N + 1)); echo "==> run $k, $id  $base..$head"
    cmd=(env -u ANTHROPIC_API_KEY "WACHIMAN_DIR=$W" "$W/bin/wachiman" local --repo-dir "$wt" --base "$base"
         --profile "$PROFILE" --no-verify --format json --result-version 2 --output "$out")
    if [ "$DRY" -eq 1 ]; then printf '%q ' "${cmd[@]}"; echo; continue; fi
    [ -s "$out" ] && { echo "    kept: $out"; continue; }
    mkdir -p "$dir"
    for sha in "$base" "$head"; do
      git -C "$clone" cat-file -e "$sha^{commit}" 2>/dev/null || { echo "    FAILED: $sha is not in $clone" >&2; FAILED+=("run $k $id (missing $sha)"); continue 2; }
    done
    git -C "$clone" worktree remove --force "$wt" >/dev/null 2>&1
    git -C "$clone" worktree add --quiet -B "screening/$id-$k" "$wt" "$head" || { FAILED+=("run $k $id (worktree)"); continue; }
    start=$(date +%s)
    if "${cmd[@]}" >"$log" 2>&1; then echo "    ok, $(( $(date +%s) - start )) s"
    else rc=$?; echo "    FAILED: exit $rc (see $log)" >&2; FAILED+=("run $k $id (exit $rc)"); rm -f "$out"; fi
    grep '^wachiman-cost ' "$log" > "$dir/$id.cost" || : > "$dir/$id.cost"
    git -C "$clone" worktree remove --force "$wt" >/dev/null 2>&1
    git -C "$clone" branch -D "screening/$id-$k" >/dev/null 2>&1
  done < "$HERE/screening-set.tsv"
done
[ "$DRY" -eq 1 ] && { echo "dry run: $N review(s), nothing ran"; exit 0; }
echo "done: $((N - ${#FAILED[@]})) of $N reviews ran or were kept, in $OUT"
[ "${#FAILED[@]}" -eq 0 ] || { printf 'failed: %s\n' "${FAILED[@]}" >&2; exit 1; }
