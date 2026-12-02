#!/usr/bin/env bash
# usage: arm.sh <name> <engine worktree dir> [ENV=VALUE]   ; three runs of the arm's target events
set -u
name=$1; dir=$2; extra=${3:-}

for e in $extra; do export "$e"; done
echo "=== $name at $(git -C $dir rev-parse --short HEAD) $extra"
for r in ${RUNS:-1 2 3}; do
  WACHIMAN_DIR=$dir bash ~/Documents/Workspace/Personal/wachiman-workspace/wachiman-benchmarks/.claude/worktrees/ao-rerun/agent-orchestrator/scripts/run-set.sh --manifest /tmp/pr-checks/events-$name.tsv "${AO_CLONE:-~/Documents/Workspace/Personal/agent-orchestrator}" /tmp/pr-checks/$name-r$r
done
echo "=== $name end"
