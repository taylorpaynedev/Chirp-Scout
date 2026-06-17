#!/usr/bin/env bash
#
# Double-click this file in Finder to set up and launch BirdApp.
# (Finder opens it in Terminal and runs scripts/setup.sh.)
#
# If macOS blocks it the first time, right-click → Open, or run once:
#   chmod +x setup.command
#
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bash "$DIR/scripts/setup.sh" "$@"
status=$?

echo
if [[ $status -eq 0 ]]; then
  echo "Done. You can close this window."
else
  echo "Setup exited with an error (code $status). Scroll up for details."
fi
# Keep the Terminal window open when launched via double-click.
echo "Press Return to close…"
read -r _
