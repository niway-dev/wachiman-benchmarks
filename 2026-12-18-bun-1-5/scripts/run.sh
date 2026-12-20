#!/usr/bin/env bash
# Bun 1.4.5 vs 1.5.0: the claims of the Bun 1.5 release post that apply to a TypeScript
# monorepo, measured with wall time, CPU time (user+sys) and memory. macOS arm64 or Linux x64.
# Phases run one after another, never two at once, and arms alternate inside each round.
#   micro   runtime micro-benchmarks (micro.js), 3 rounds per version
#   idle    idle CPU of a Bun.serve app after load (idle.py), 2 rounds per version
#   install bun install cold and warm cache, 3 rounds per version
#   tools   bun check / lint / fmt per version, and tsc 7.1.2, 5 rounds
#   tests   the wachiman suite: serial, --parallel, --parallel --isolate=modules
# Every arm runs on the same tree (wachiman b74664ad, the last commit on Bun 1.4.5), except
# lint and fmt, which use cd9bf348 (the migration commit) for its Bun 1.5 config.
set -u
REPO=${REPO:?path to a wachiman checkout}
S=${S:?scratch folder}
CLEAN=${CLEAN:?a PATH without version-manager shims}
PHASES=${PHASES:-micro idle install tools tests}
ROUNDS=${ROUNDS:-3}            # test rounds after the warm-up round
HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$S/logs" && cd "$S" || exit 1

if [ "$(uname)" = Darwin ]; then
  ASSET=bun-darwin-aarch64; load1() { sysctl -n vm.loadavg | awk '{print $2}'; }
  HW="$(sysctl -n machdep.cpu.brand_string), $(sysctl -n hw.ncpu) cpus, $(($(sysctl -n hw.memsize)/1073741824)) GB, macOS $(sw_vers -productVersion)"
else
  ASSET=bun-linux-x64; load1() { cut -d' ' -f1 /proc/loadavg; }
  HW="$(lscpu | sed -n 's/^Model name: *//p'), $(nproc) cpus, $(free -g | awk '/Mem:/{print $2}') GB, $(. /etc/os-release; echo "$PRETTY_NAME")"
fi
echo "$HW" > hw.txt

for v in 1.4.5 1.5.0; do
  d=bin${v//./}; [ -x "$d/bun" ] && continue
  mkdir -p "$d" && curl -fsSL -o "$d.zip" "https://github.com/oven-sh/bun/releases/download/bun-v$v/$ASSET.zip" \
    && unzip -q -o "$d.zip" -d "$d.tmp" && mv "$d.tmp/$ASSET/bun" "$d/bun" && rm -rf "$d.zip" "$d.tmp"
done
git -C "$REPO" fetch -q origin main
tree() { # dir commit
  [ -d "$1" ] && return
  mkdir "$1" && git -C "$REPO" archive "$2" | tar -x -C "$1"
  (cd "$1" && git init -q && git add -A && git -c user.name=bench -c user.email=bench@localhost commit -qm "archive of $2")
  (cd "$1" && PATH="$S/bin145:$CLEAN" bun install --frozen-lockfile >/dev/null 2>&1) || echo "install failed in $1"
}
tree w-base b74664ad
tree w-after cd9bf348

out=results.tsv
[ -f $out ] || echo -e "machine\tphase\tround\tlabel\twall_s\tcpu_s\tpeak_rss_mb\tpeak_tree_rss_mb\texit\tpass\tfail\tload1_before\tstarted_utc" > $out
M=$(hostname -s)
run() { # phase round label dir bin cmd
  local p=$1 r=$2 l=$3 d=$4 b=$5 c=$6 load log res
  load=$(load1); log="$S/logs/$p-$r-${l//[^A-Za-z0-9.]/_}.log"
  res=$(PATH="$S/$b:$CLEAN" python3 "$HERE/measure.py" "$S/" "$S/$d" "$log" "$c")
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$M" "$p" "$r" "$l" "$res" \
    "$(grep -oE '^ *[0-9]+ pass' "$log" | tail -1 | tr -dc 0-9)" "$(grep -oE '^ *[0-9]+ fail' "$log" | tail -1 | tr -dc 0-9)" \
    "$load" "$(date -u +%FT%TZ)" | tee -a $out
}

for phase in $PHASES; do case $phase in
micro)
  for r in 1 2 3; do for b in bin145 bin150; do
    "$S/$b/bun" "$HERE/micro.js" | sed "s/^/$M\t$r\t$b\t/" >> micro.tsv
  done; done ;;
idle)
  for r in 1 2; do for b in bin145 bin150; do
    printf '%s\t%s\t%s\t%s\n' "$M" "$r" "$b" "$(python3 "$HERE/idle.py" "$S/$b/bun" "$HERE")" | tee -a idle.tsv
  done; done ;;
install)
  [ -d w-inst ] || { mkdir w-inst && git -C "$REPO" archive b74664ad | tar -x -C w-inst; }
  for r in 1 2 3; do for b in bin145 bin150; do
    rm -rf "cache-$b" w-inst/node_modules
    run install $r "${b#bin} install cold" w-inst $b "BUN_INSTALL_CACHE_DIR=$S/cache-$b bun install --frozen-lockfile"
    rm -rf w-inst/node_modules
    run install $r "${b#bin} install warm" w-inst $b "BUN_INSTALL_CACHE_DIR=$S/cache-$b bun install --frozen-lockfile"
    run install $r "${b#bin} install no-op" w-inst $b "BUN_INSTALL_CACHE_DIR=$S/cache-$b bun install --frozen-lockfile"
  done; done ;;
tools)
  [ -x ts71/node_modules/.bin/tsc ] || { mkdir -p ts71 && (cd ts71 && echo '{}' > package.json && PATH="$S/bin150:$CLEAN" bun add typescript@7.1.2 >/dev/null 2>&1); }
  for r in 0 1 2 3 4 5; do
    for b in bin145 bin150; do
      run tools $r "${b#bin} bun check --all" w-base $b "bun check --all --no-script"
      run tools $r "${b#bin} bun lint" w-after $b "bun lint --no-script"
      run tools $r "${b#bin} bun fmt --check" w-after $b "bun fmt --check --no-script"
    done
    run tools $r "tsc 7.1.2 --noEmit" w-base bin150 "bun $S/ts71/node_modules/typescript/bin/tsc -p . --noEmit"
  done ;;
tests)
  for r in $(seq 0 "$ROUNDS"); do   # round 0 is the warm-up
    run tests $r "1.4.5 serial" w-base bin145 "bun test"
    run tests $r "1.4.5 --parallel" w-base bin145 "bun test --parallel"
    run tests $r "1.5.0 serial" w-base bin150 "bun test"
    run tests $r "1.5.0 --parallel" w-base bin150 "bun test --parallel"
    run tests $r "1.5.0 --parallel --isolate=modules" w-base bin150 "bun test --parallel --isolate=modules"
  done ;;
esac; echo "phase $phase done $(date -u +%FT%TZ)" >> progress.txt; done
echo done >> progress.txt
