#!/bin/bash
# Installs (or with --uninstall removes) a LaunchAgent that keeps /Applications/World of Data.app at
# this repo's origin/main: after every push or pull it rebuilds and reinstalls the app (see
# scripts/mac-autoupdate.sh). macOS only; nothing leaves the machine except `npm ci` when the lockfile changes.
#
#   bash scripts/install-mac-autoupdate.sh            install / reinstall
#   bash scripts/install-mac-autoupdate.sh --uninstall
set -euo pipefail

LABEL=app.worldofdata.autoupdate
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN="gui/$(id -u)"

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
if [ "${1:-}" = "--uninstall" ]; then rm -f "$PLIST"; echo "Removed $LABEL."; exit 0; fi

NODE_DIR="$(dirname "$(command -v node)")"
GIT_DIR="$(git -C "$REPO" rev-parse --absolute-git-dir)"
esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' <<<"$1"; }

mkdir -p "$(dirname "$PLIST")"
cat >"$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$(esc "$REPO/scripts/mac-autoupdate.sh")</string></array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>WOD_REPO</key><string>$(esc "$REPO")</string>
    <key>PATH</key><string>$(esc "$NODE_DIR"):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <!-- origin/main moves: after a push or pull from this Mac -->
  <key>WatchPaths</key>
  <array>
    <string>$(esc "$GIT_DIR/refs/remotes/origin")</string>
    <string>$(esc "$GIT_DIR/refs/remotes/origin/main")</string>
    <string>$(esc "$GIT_DIR/packed-refs")</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>300</integer>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>ProcessType</key><string>Background</string>
</dict>
</plist>
EOF
plutil -lint "$PLIST" >/dev/null
launchctl bootstrap "$DOMAIN" "$PLIST"
echo "Installed $LABEL: /Applications/World of Data.app now follows origin/main of $REPO."
echo "Log: ~/Library/Application Support/World of Data Updater/update.log"
