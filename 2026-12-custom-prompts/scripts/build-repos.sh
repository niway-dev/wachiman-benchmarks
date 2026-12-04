#!/usr/bin/env bash
# Build the scratch repos for one case. Never reads key.yml except `title` and `baseline`
# (the neutral commit message and the tag); the answer fields are not read here.
# usage: build-repos.sh <case> <work-dir>
# env: DEMO_SHOP (local wachiman-demo-shop checkout, read only)
# Creates <work-dir>/<case>/{A,B-dev,B-std}: branch `head` = base (+ focus commit for B) + plant commit.
# Writes <work-dir>/<case>/base-A.sha (the base for A and C).
set -euo pipefail
case_id=$1; work=$2
HERE=$(cd "$(dirname "$0")/.." && pwd)
: "${DEMO_SHOP:?set DEMO_SHOP}"
key=$(git -C "$DEMO_SHOP" show "origin/scenarios:scenarios/$case_id/key.yml")
tag=$(printf '%s\n' "$key" | sed -n 's/^baseline: *//p')
title=$(printf '%s\n' "$key" | sed -n 's/^title: *//p' | sed 's/^"\(.*\)"$/\1/')
mkdir -p "$work/$case_id"
patch=$work/$case_id/plant.patch
git -C "$DEMO_SHOP" show "origin/scenarios:scenarios/$case_id/plant.patch" > "$patch"
G=(git -c user.name=bench -c user.email=bench@example.invalid -c commit.gpgsign=false)
for arm in A B-dev B-std; do
  d=$work/$case_id/$arm; rm -rf "$d"
  git clone -q --no-hardlinks "$DEMO_SHOP" "$d"
  git -C "$d" checkout -q -b head "$tag"
  git -C "$d" remote remove origin   # no remote: nothing can be pushed or fetched
  [ "$arm" = A ] && git -C "$d" rev-parse HEAD > "$work/$case_id/base-A.sha"
  case $arm in
    B-dev) mkdir -p "$d/.github"; cp "$HERE/prompts/dev.md" "$d/.github/wachiman.md" ;;
    B-std) mkdir -p "$d/.github"; cp "$HERE/prompts/standards.md" "$d/.github/wachiman.md" ;;
  esac
  if [ "$arm" != A ]; then git -C "$d" add .github/wachiman.md; "${G[@]}" -C "$d" commit -q -m "Add review focus"; fi
  git -C "$d" rev-parse HEAD > "$d/../base-$arm.sha"
  git -C "$d" apply --index "$patch"
  "${G[@]}" -C "$d" commit -q -m "$title"
  echo "$case_id/$arm: base $(cat "$work/$case_id/base-$arm.sha") head $(git -C "$d" rev-parse HEAD)"
done
