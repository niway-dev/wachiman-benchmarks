#!/usr/bin/env bash
# Build the scratch repos for one hard case (see hard-cases.tsv). The change base..head is
# applied as ONE squashed commit with a neutral message, identically in all arms (one range
# has a merge commit, which cannot be replayed on top of the focus commit).
# usage: build-hard.sh <case-id> <src-clone> <work-dir>
#   src-clone: a clone that holds base and head (full, or a blob-filtered partial clone)
# Layout matches build-repos.sh: <work>/<case>/{A,B-dev,B-std}, base-<arm>.sha.
set -euo pipefail
id=$1; src=$2; work=$3
HERE=$(cd "$(dirname "$0")/.." && pwd)
row=$(awk -F'\t' -v id="$id" '$1==id' "$HERE/hard-cases.tsv")
[ -n "$row" ] || { echo "unknown case $id" >&2; exit 2; }
base=$(echo "$row" | cut -f3); head=$(echo "$row" | cut -f4)
G=(git -c user.name=bench -c user.email=bench@example.invalid -c commit.gpgsign=false)
mkdir -p "$work/$id"
git -C "$src" diff --binary "$base" "$head" > "$work/$id/change.patch"
for arm in A B-dev B-std; do
  d=$work/$id/$arm; rm -rf "$d"
  git clone -q --no-hardlinks --no-checkout "$src" "$d"
  git -C "$d" checkout -q -b head "$base"
  git -C "$d" remote remove origin
  case $arm in
    B-dev) mkdir -p "$d/.github"; cp "$HERE/prompts/dev.md" "$d/.github/wachiman.md" ;;
    B-std) mkdir -p "$d/.github"; cp "$HERE/prompts/standards.md" "$d/.github/wachiman.md" ;;
  esac
  if [ "$arm" != A ]; then git -C "$d" add .github/wachiman.md; "${G[@]}" -C "$d" commit -q -m "Add review focus"; fi
  git -C "$d" rev-parse HEAD > "$work/$id/base-$arm.sha"
  git -C "$d" apply --index "$work/$id/change.patch"
  "${G[@]}" -C "$d" commit -q -m "Apply the change"
  echo "$id/$arm base $(cat "$work/$id/base-$arm.sha") head $(git -C "$d" rev-parse HEAD)"
done
