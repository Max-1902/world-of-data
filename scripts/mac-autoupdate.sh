#!/bin/bash
# Keeps /Applications/World of Data.app at the commit origin/main points to in this repo.
#
# Run by the LaunchAgent that scripts/install-mac-autoupdate.sh installs: launchd starts it whenever
# origin/main moves locally (after a push or a pull), at login, and every few minutes as a fallback.
# It builds from a clean `git archive` of that exact commit in its own folder, never from the working
# tree, so uncommitted edits (or another session's half-finished work) can't reach the app. The typecheck and the
# full test suite must pass on that commit first; otherwise the installed app stays as it is.
#
# If the app is open it is quit (SIGTERM, which Electron treats as a normal quit), replaced and reopened.
# The version it replaced is kept as previous.app in the state folder, overwritten on the next update.
# Keys and settings live in ~/Library/Application Support/World of Data and are not touched.
set -uo pipefail

REPO="${WOD_REPO:?WOD_REPO must point at the repository}"
APP="${WOD_APP:-/Applications/World of Data.app}"
STATE="$HOME/Library/Application Support/World of Data Updater"
BUILD="$STATE/build"
LOG="$STATE/update.log"
NAME="World of Data"

mkdir -p "$STATE"
# keep the log short: the last ~2000 lines
if [ -f "$LOG" ] && [ "$(wc -l <"$LOG")" -gt 4000 ]; then tail -n 2000 "$LOG" >"$LOG.tmp" && mv "$LOG.tmp" "$LOG"; fi
exec >>"$LOG" 2>&1

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*"; }
notify() { osascript -e "display notification \"$1\" with title \"World of Data\"" >/dev/null 2>&1 || true; }

# one run at a time; a lock left by a crashed run is taken over
LOCK="$STATE/lock"
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then exit 0; fi
  rm -rf "$LOCK"; mkdir "$LOCK" || exit 0
fi
echo $$ >"$LOCK/pid"
trap 'rm -rf "$LOCK"' EXIT

case "$(uname -m)" in arm64) ARCH=--arm64; OUT=mac-arm64 ;; *) ARCH=--x64; OUT=mac ;; esac

# The same checks as CI, run on the exact commit before anything is installed. A failed
# test run is repeated once with a longer limit: this job runs at background priority, and a slow machine must not look
# like a broken commit. (Vitest already uses every core, so splitting the suite only makes tests time out.)
check() {
  log "typecheck and tests"
  npm run -s typecheck || { log "typecheck failed"; return 1; }
  npx --no-install vitest run --reporter=dot --testTimeout=30000 && return 0
  log "tests failed, trying once more"
  npx --no-install vitest run --reporter=dot --testTimeout=60000 && return 0
  log "tests failed twice"; return 1
}

build() { # $1 = commit
  mkdir -p "$BUILD"
  find "$BUILD" -mindepth 1 -maxdepth 1 ! -name node_modules -exec rm -rf {} + || return 1
  git -C "$REPO" archive "$1" | tar -x -C "$BUILD" || return 1
  cd "$BUILD" || return 1
  local sum; sum=$(shasum package-lock.json | cut -d' ' -f1)
  if [ ! -d node_modules ] || [ "$sum" != "$(cat "$STATE/lock-sum" 2>/dev/null)" ]; then
    log "dependencies changed: npm ci"
    npm ci --no-audit --no-fund || return 1
    echo "$sum" >"$STATE/lock-sum"
  fi
  check || return 1
  node scripts/build-desktop.mjs || return 1
  npx --no-install electron-builder --mac dir "$ARCH" --publish never || return 1
  [ -d "$BUILD/release/$OUT/$NAME.app" ]
}

install_app() { # swaps the built app in; returns 1 (and leaves the old app) if the running app won't quit
  local new="$BUILD/release/$OUT/$NAME.app" was_running=0
  if pgrep -xq "$NAME"; then
    was_running=1
    pkill -TERM -x "$NAME"
    for _ in $(seq 1 30); do pgrep -xq "$NAME" || break; sleep 1; done
    if pgrep -xq "$NAME"; then log "app did not quit; will retry on the next trigger"; return 1; fi
  fi
  rm -rf "$APP.new" && ditto "$new" "$APP.new" || return 1
  rm -rf "$STATE/previous.app"
  [ -d "$APP" ] && mv "$APP" "$STATE/previous.app"
  mv "$APP.new" "$APP" || return 1
  [ "$was_running" = 1 ] && open "$APP"
  return 0
}

while :; do
  TARGET=$(git -C "$REPO" rev-parse --verify -q refs/remotes/origin/main) || exit 0
  [ "$TARGET" = "$(cat "$STATE/installed-sha" 2>/dev/null)" ] && exit 0
  [ "$TARGET" = "$(cat "$STATE/failed-sha" 2>/dev/null)" ] && exit 0 # don't rebuild a broken commit every few minutes
  SHORT=${TARGET:0:7}
  log "updating to $SHORT"
  if ! build "$TARGET"; then
    log "checks or build of $SHORT failed"; echo "$TARGET" >"$STATE/failed-sha"
    notify "Update to $SHORT did not pass its checks or build; the current app stays. Log: ~/Library/Application Support/World of Data Updater/update.log"
    exit 1
  fi
  install_app || exit 1
  echo "$TARGET" >"$STATE/installed-sha"
  log "installed $SHORT"
  notify "Updated to $SHORT: $(git -C "$REPO" log -1 --format=%s "$TARGET" | cut -c1-80 | tr -d '"\\')"
  # loop: if another push landed during the build, pick it up now
done
