#!/usr/bin/env bash
# One command to rerun the custom-prompts benchmark and compare it with the baseline.
#   scripts/rerun.sh --label <name> [--wachiman <cmd>] [--arms A[,C-dev-isolated,...]] [--repeats 3]
#                    [--cases s-001,...] [--work-dir <dir>] [--budget 15] [--dry-run]
# Output: runs/<label>/ (runs, costs.tsv, meta.json, judging/, report.md); the baseline under runs/ is never touched.
# Needs: python3, git, jq, claude and wachiman logged in with your own key (see README, How to rerun).
set -euo pipefail
exec python3 "$(dirname "$0")/rerun.py" "$@"
