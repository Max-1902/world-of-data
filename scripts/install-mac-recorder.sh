#!/bin/bash
# Installs (or with --uninstall removes) a LaunchAgent that runs scripts/mac-record.sh every hour while this Mac is
# awake: it records airspace counts and the G20 forecasts, and pushes the two data files to main when they changed.
# macOS only. Recorded samples stay in ~/Library/Application Support/World of Data Recorder, also after --uninstall.
#
#   bash scripts/install-mac-recorder.sh            install / reinstall
#   bash scripts/install-mac-recorder.sh --uninstall
set -euo pipefail

LABEL=app.worldofdata.recorder
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DOMAIN="gui/$(id -u)"

launchctl bootout "$DOMAIN/$LABEL" 2>/dev/null || true
if [ "${1:-}" = "--uninstall" ]; then rm -f "$PLIST"; echo "Removed $LABEL."; exit 0; fi

NODE_DIR="$(dirname "$(command -v node)")"
esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' <<<"$1"; }

mkdir -p "$(dirname "$PLIST")"
cat >"$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$(esc "$REPO/scripts/mac-record.sh")</string></array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>WOD_REPO</key><string>$(esc "$REPO")</string>
    <key>PATH</key><string>$(esc "$NODE_DIR"):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <!-- every hour at :20; a run missed while asleep happens once on waking -->
  <key>StartCalendarInterval</key><dict><key>Minute</key><integer>20</integer></dict>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
</dict>
</plist>
EOF
plutil -lint "$PLIST" >/dev/null
launchctl bootstrap "$DOMAIN" "$PLIST"
echo "Installed $LABEL: records hourly. Log: ~/Library/Application Support/World of Data Recorder/record.log"
