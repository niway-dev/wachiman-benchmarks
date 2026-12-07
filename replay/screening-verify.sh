#!/usr/bin/env bash
# Replay the verifier on the frozen results of screening-run.sh, then write a cost and verdict summary.
#
# usage: screening-verify.sh [-n|--dry-run] [--verifier-model ID] <results-dir> <wachiman-dir> <kaipu-clone> <ao-clone>
#   results-dir   the dated folder screening-run.sh wrote (it holds run-<k>/<id>.json)
#   wachiman-dir  a Wachiman checkout that has scripts/replay-verifier.ts (an internal benchmark tool;
#                 the engine release under test does not ship it, so use a newer checkout)
# Output per result: run-<k>/<id>.verified.json and run-<k>/<id>.verify.log (the log holds the
# wachiman-cost line of the verifier call). Then verify-summary.tsv in the results dir.
# A result that already has a non-empty .verified.json is kept.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
usage() { sed -n '2,11p' "$0" | sed 's/^# \{0,1\}//'; exit "${1:-2}"; }
DRY=0; VM=()
while :; do
  case "${1:-}" in
    -n|--dry-run) DRY=1; shift ;;
    --verifier-model) VM=(--verifier-model "$2"); shift 2 ;;
    -h|--help) usage 0 ;;
    -*) usage ;;
    *) break ;;
  esac
done
[ "$#" -eq 4 ] || usage
RES=$1; W=$2; KAIPU=$3; AO=$4
[ -d "$RES" ] || { echo "screening-verify: $RES is not a directory" >&2; exit 2; }
if [ ! -f "$W/scripts/replay-verifier.ts" ]; then
  echo "screening-verify: $W/scripts/replay-verifier.ts is missing. It is added by the Wachiman change 'replay the verifier on saved findings' (an internal tool); use a checkout that has it." >&2
  exit 2
fi
unset ANTHROPIC_API_KEY
FAILED=(); N=0
for res in "$RES"/run-*/*.json; do
  [ -e "$res" ] || continue
  case "$res" in *.verified.json) continue ;; esac
  dir=$(dirname "$res"); id=$(basename "$res" .json); k=$(basename "$dir")
  row=$(awk -F'\t' -v id="$id" '$1 == id { print $2 "\t" $4 }' "$HERE/screening-set.tsv")
  [ -n "$row" ] || { echo "screening-verify: $id is not in screening-set.tsv" >&2; FAILED+=("$k $id"); continue; }
  repo=${row%%$'\t'*}; head=${row##*$'\t'}
  clone=$KAIPU; [ "$repo" = ao ] && clone=$AO
  N=$((N + 1)); echo "==> $k $id"
  wt=${TMPDIR:-/tmp}/screening-verify-$id-$k
  ver=${dir:?}/${id:?}.verified.json
  cmd=(bun "$W/scripts/replay-verifier.ts" --result "$res" --repo "$wt" ${VM[@]+"${VM[@]}"} --out "$ver")
  if [ "$DRY" -eq 1 ]; then printf '%q ' "${cmd[@]}"; echo; continue; fi
  [ -s "$ver" ] && { echo "    kept"; continue; }
  git -C "$clone" worktree remove --force "$wt" >/dev/null 2>&1
  git -C "$clone" worktree add --quiet -B "screening-verify/$id-$k" "$wt" "$head" || { FAILED+=("$k $id (worktree)"); continue; }
  if "${cmd[@]}" >/dev/null 2>"$dir/$id.verify.log"; then echo "    ok"
  else echo "    FAILED (see $dir/$id.verify.log)" >&2; FAILED+=("$k $id"); rm -f "$ver"; fi
  git -C "$clone" worktree remove --force "$wt" >/dev/null 2>&1
  git -C "$clone" branch -D "screening-verify/$id-$k" >/dev/null 2>&1
done
[ "$DRY" -eq 1 ] && { echo "dry run: $N result(s), nothing ran"; exit 0; }
python3 -I "$HERE/screening-summary.py" "$RES" > "$RES/verify-summary.tsv" && echo "summary: $RES/verify-summary.tsv"
[ "${#FAILED[@]}" -eq 0 ] || { printf 'failed: %s\n' "${FAILED[@]}" >&2; exit 1; }
