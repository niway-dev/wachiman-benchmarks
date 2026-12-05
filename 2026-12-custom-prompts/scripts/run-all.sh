#!/usr/bin/env bash
# usage: DEMO_SHOP=<checkout> scripts/run-all.sh <work-dir> [case...]   (default: the five cases)
set -u
work=$1; shift
cases=("$@"); [ ${#cases[@]} -gt 0 ] || cases=(s-001 s-008 s-027 s-009 s-012)
HERE=$(cd "$(dirname "$0")" && pwd)
for c in "${cases[@]}"; do
  "$HERE/build-repos.sh" "$c" "$work" || continue
  for a in A B-dev B-std C-dev C-std; do "$HERE/run-arm.sh" "$c" "$a" "$work"; done
done
