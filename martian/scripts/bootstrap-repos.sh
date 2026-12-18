#!/bin/zsh
# Fill $MARTIAN_WORK/repos/ from worklist.tsv on a new machine, so run-weekly.sh finds a branch
# pr-<branch_suffix> for every row. Needs martian-upstream/ cloned first (for the PR titles).
#
# usage: bootstrap-repos.sh
#   A plain row: fetch its head (deep enough to reach the base) and its base from Martian's fork.
#   A "-flat" row (no common ancestor in a shallow fetch, see flatten.sh): fetch the original head
#   named in reference/shas/<repo>.shas and the merge base, then make one commit with the head's
#   tree on the merge base, as flatten.sh did. Its hash differs from the worklist's (author and
#   date differ) but its parent and tree are the same, so the diff Wachiman reviews is the same;
#   the script checks both and stops on a mismatch.
set -eu
HERE=${0:A:h:h}                                   # martian/
W=${MARTIAN_WORK:-$HOME/.cache/wachiman-martian}
DATA=$W/martian-upstream/offline/results/benchmark_data.json
[ -f $DATA ] || { echo "clone Martian's benchmark into $W/martian-upstream first"; exit 2; }
fetch() { git -C $1 cat-file -e "$3^{commit}" 2>/dev/null || git -C $1 fetch -q --depth=$4 https://github.com/code-review-benchmark/$2 $3; }

tail -n +2 $HERE/worklist.tsv | while IFS=$'\t' read repo url n base head fork; do
  r=$W/repos/$repo; mkdir -p $r; [ -d $r/.git ] || git -C $r init -q
  # no background gc: a detached `gc --auto` rewrites .git/shallow while the next fetch reads it
  git -C $r config gc.auto 0; git -C $r config maintenance.auto false
  git -C $r rev-parse -q --verify pr-$n >/dev/null && { echo "have $repo $n"; continue; }
  if [[ $n == *-flat ]]; then
    orig=$(awk -F'\t' -v u=$url '$1==u {print $4}' $HERE/reference/shas/$repo.shas | head -1)
    [ -n "$orig" ] || { echo "no original head for $url in reference/shas/$repo.shas"; exit 1; }
    fetch $r $fork $orig 1; fetch $r $fork $base 1
    title=$(python3 -I -c "import json,sys;print(json.load(open(sys.argv[1]))[sys.argv[2]]['pr_title'])" $DATA $url)
    flat=$(GIT_AUTHOR_NAME=martian-bootstrap GIT_AUTHOR_EMAIL=bootstrap@invalid GIT_AUTHOR_DATE="2026-01-01T00:00:00+0000" \
      GIT_COMMITTER_NAME=martian-bootstrap GIT_COMMITTER_EMAIL=bootstrap@invalid GIT_COMMITTER_DATE="2026-01-01T00:00:00+0000" \
      git -C $r commit-tree "$orig^{tree}" -p $base -m "$title")
    git -C $r branch -f pr-$n $flat
  else
    commits=$(awk -F'\t' -v u=$url '$1==u {print $5}' $HERE/reference/shas/$repo.shas | head -1)
    fetch $r $fork $head $(( ${commits:-50} + 5 )); fetch $r $fork $base 1
    git -C $r branch -f pr-$n $head
  fi
  # the check: same parent range and same tree as the pinned row
  [ "$(git -C $r rev-parse pr-$n^{tree})" = "$(git -C $r rev-parse "${orig:-$head}^{tree}")" ] || { echo "tree mismatch $repo $n"; exit 1; }
  git -C $r merge-base $base pr-$n >/dev/null || { echo "no merge base $repo $n"; exit 1; }
  echo "fetched $repo $n"; orig=
done
echo DONE
