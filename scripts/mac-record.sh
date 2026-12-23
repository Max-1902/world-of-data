#!/bin/bash
# Runs the local recorder (scripts/record.ts) once and publishes what it changed. Started hourly by the LaunchAgent
# that scripts/install-mac-recorder.sh installs.
#
# Works in its own clone of the repo, reset to origin/main first, so it never touches the working tree, its branch or
# anyone's uncommitted edits. It commits only the two data files below, and only when they changed: the forecast ledger
# when World Bank or IMF data changed, the airspace baseline at most weekly. A push that is refused because main moved
# is dropped, never forced; the next run starts from the new main and records again.
set -uo pipefail

REPO="${WOD_REPO:?WOD_REPO must point at the repository}"
STATE="${WOD_STATE:-$HOME/Library/Application Support/World of Data Recorder}"
CLONE="$STATE/repo"
FILES=(public/data/forecast-ledger.json src/data/airspace-baseline.json)

mkdir -p "$STATE"
LOG="$STATE/record.log"
if [ -f "$LOG" ] && [ "$(wc -l <"$LOG")" -gt 4000 ]; then tail -n 2000 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"; fi
exec >>"$LOG" 2>&1
log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }

# launchd never starts a second copy of the same job, but a run by hand can overlap one
LOCK="$STATE/lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then exit 0; fi
  rm -rf "$LOCK"; mkdir "$LOCK" || exit 0
fi
echo $$ >"$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT

export GIT_TERMINAL_PROMPT=0 GIT_SSH_COMMAND="ssh -o BatchMode=yes -o ConnectTimeout=20"
URL=$(git -C "$REPO" remote get-url origin) || exit 1
if [ ! -d "$CLONE/.git" ]; then git clone -q --depth 1 --branch main "$URL" "$CLONE" || { log "clone failed"; exit 1; }; fi
cd "$CLONE" || exit 1
# offline: still record against the last known main, so an hour of airspace is not lost
ONLINE=1; git fetch -q --depth 1 origin main || { ONLINE=0; log "fetch failed (offline?)"; }
git reset -q --hard origin/main || exit 1

# build with the repo's own esbuild; api/ and src/ code used here has no runtime npm dependency
"$REPO/node_modules/.bin/esbuild" scripts/record.ts --bundle --platform=node --format=esm --outfile="$STATE/record.mjs" --log-level=error || { log "build failed"; exit 1; }
if [ -f "$REPO/.env" ]; then
  for k in OPENSKY_USER OPENSKY_PASS; do
    v=$(sed -n "s/^$k=//p" "$REPO/.env" | tail -1 | sed -e 's/^["'\'']//' -e 's/["'\'']$//'); [ -n "$v" ] && export "$k=$v"
  done
fi
log "run"
FORECASTS_BEFORE=$(cat "$STATE/forecasts-checked" 2>/dev/null)
node "$STATE/record.mjs" "$CLONE" "$STATE"

git add -- "${FILES[@]}"
git diff --cached --quiet && exit 0
git -c user.name="$(git -C "$REPO" config user.name)" -c user.email="$(git -C "$REPO" config user.email)" \
  commit -q -m "Data: recorded forecasts and airspace baseline ($(date -u +%F))" || exit 1
if [ "$ONLINE" = 1 ] && git push -q origin HEAD:main; then log "published $(git rev-parse --short HEAD)"; exit 0; fi
# not published: forget today's forecast check so the next run records them again
log "push failed, will retry on the next run"
printf '%s' "$FORECASTS_BEFORE" >"$STATE/forecasts-checked"
exit 1
