#!/usr/bin/env bash
# Re-judge a fixed random sample of baseline findings with the scripted judge and report the agreement with the
# baseline verdicts (exact verdict, real-or-minor versus not, cluster reuse). The baseline judge was a different setup.
#   scripts/calibrate-judge.sh --label <name> [--sample 30] [--seed 66] [--cases s-001,...] [--work-dir <dir>] [--budget 5]
# Writes runs/<label>/calibration.md and calibration.json; rerun.sh puts calibration.md into report.md.
set -euo pipefail
exec python3 "$(dirname "$0")/calibrate_judge.py" "$@"
