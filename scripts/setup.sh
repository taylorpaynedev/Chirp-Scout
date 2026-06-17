#!/usr/bin/env bash
#
# BirdApp one-shot setup + launch.
# Installs JS deps, installs CocoaPods, builds the native dev client, and
# launches it on the iOS Simulator. Safe to re-run.
#
# Usage:
#   bash scripts/setup.sh            # set up and launch
#   bash scripts/setup.sh --no-run   # set up only, don't build/launch
#
set -u

# Always build with UTF-8 so CocoaPods doesn't choke.
export LANG=en_US.UTF-8

# --- pretty output -----------------------------------------------------------
BOLD="$(tput bold 2>/dev/null || true)"
DIM="$(tput dim 2>/dev/null || true)"
RED="$(tput setaf 1 2>/dev/null || true)"
GREEN="$(tput setaf 2 2>/dev/null || true)"
YELLOW="$(tput setaf 3 2>/dev/null || true)"
BLUE="$(tput setaf 4 2>/dev/null || true)"
RESET="$(tput sgr0 2>/dev/null || true)"

step()  { echo "${BOLD}${BLUE}==>${RESET} ${BOLD}$*${RESET}"; }
ok()    { echo "${GREEN}  ✓${RESET} $*"; }
warn()  { echo "${YELLOW}  !${RESET} $*"; }
fail()  { echo "${RED}  ✗ $*${RESET}"; }
die()   { fail "$*"; echo "${RED}${BOLD}Setup aborted.${RESET}"; exit 1; }

# --- locate project root (parent of this script) -----------------------------
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$ROOT_DIR" || die "Could not cd into project root."

RUN_AFTER=1
for arg in "$@"; do
  case "$arg" in
    --no-run) RUN_AFTER=0 ;;
    *) warn "Ignoring unknown argument: $arg" ;;
  esac
done

echo
echo "${BOLD}🐦  BirdApp setup${RESET}"
echo "${DIM}    $ROOT_DIR${RESET}"
echo

# --- 1. macOS check ----------------------------------------------------------
step "Checking platform"
if [[ "$(uname)" != "Darwin" ]]; then
  die "This setup builds for iOS and requires macOS (found: $(uname))."
fi
ok "macOS detected"

# --- 2. Required tooling -----------------------------------------------------
step "Checking required tools"

command -v node >/dev/null 2>&1 || die "Node.js is not installed. Install the LTS from https://nodejs.org"
ok "node $(node -v)"

command -v npm >/dev/null 2>&1 || die "npm is not installed (it ships with Node.js)."
ok "npm $(npm -v)"

if ! command -v xcodebuild >/dev/null 2>&1; then
  die "Xcode is not installed or command-line tools aren't selected. Install Xcode 26.x from the App Store, then run: sudo xcode-select -s /Applications/Xcode.app/Contents/Developer"
fi

# SDK 56 needs Xcode 26.x (Swift 6.2). Warn loudly if older.
XCODE_VER="$(xcodebuild -version 2>/dev/null | head -1 | awk '{print $2}')"
XCODE_MAJOR="${XCODE_VER%%.*}"
if [[ -n "$XCODE_MAJOR" && "$XCODE_MAJOR" -lt 26 ]]; then
  warn "Xcode $XCODE_VER detected — SDK 56 requires Xcode 26.x (Swift 6.2)."
  warn "The native build will likely fail with a 'Swift tools version 6.2.0' error."
  warn "Switch with: sudo xcode-select -s /Applications/Xcode-26.x.app/Contents/Developer"
else
  ok "Xcode ${XCODE_VER:-?}"
fi

# CocoaPods is needed for the iOS build (expo run:ios will also invoke it).
if command -v pod >/dev/null 2>&1; then
  ok "CocoaPods $(pod --version 2>/dev/null)"
else
  warn "CocoaPods not found on PATH. 'expo run:ios' may install pods itself; if it fails, run: sudo gem install cocoapods"
fi

# --- 3. JS dependencies ------------------------------------------------------
step "Installing JavaScript dependencies (npm install)"
if npm install; then
  ok "Dependencies installed"
else
  die "npm install failed. See the output above."
fi

# --- 4. Model files sanity check --------------------------------------------
step "Checking ML model assets"
if [[ -f "assets/model/bird_model.tflite" ]]; then
  ok "bird_model.tflite present"
else
  warn "assets/model/bird_model.tflite is missing — the app will run, but"
  warn "the camera will show 'Model not available' until you add it."
fi
[[ -f "assets/model/labels.txt" ]] && ok "labels.txt present" || warn "assets/model/labels.txt is missing."

# --- 5. CocoaPods install ----------------------------------------------------
if [[ -d "ios" ]]; then
  step "Installing CocoaPods (ios/)"
  if command -v pod >/dev/null 2>&1; then
    if ( cd ios && pod install ); then
      ok "Pods installed"
    else
      warn "pod install failed — 'expo run:ios' will retry this step."
    fi
  else
    warn "Skipping pod install (CocoaPods not on PATH); 'expo run:ios' will handle it."
  fi
else
  warn "No ios/ directory yet — 'expo run:ios' will generate it (expo prebuild)."
fi

echo
ok "${BOLD}Setup complete.${RESET}"
echo

# Open the Metro dev server in its own Terminal window so it runs alongside the
# native build — this is the two-terminal flow that builds reliably:
#   Terminal 1:  npx expo start            (Metro bundler / dev server)
#   Terminal 2:  npx expo run:ios          (native build + launch)
start_dev_server() {
  if osascript >/dev/null 2>&1 <<OSA
tell application "Terminal"
  activate
  do script "cd \"$ROOT_DIR\" && LANG=en_US.UTF-8 npx expo start"
end tell
OSA
  then
    ok "Dev server (expo start) launched in a new Terminal window"
    return 0
  fi
  return 1
}

# --- 6. Build + launch -------------------------------------------------------
if [[ "$RUN_AFTER" -eq 1 ]]; then
  step "Starting the Metro dev server (expo start)"
  if ! start_dev_server; then
    warn "Couldn't open a new Terminal window — starting the dev server in the"
    warn "background instead (logs: dev-server.log)."
    ( LANG=en_US.UTF-8 npx expo start >"$ROOT_DIR/dev-server.log" 2>&1 & )
    ok "Dev server started in the background"
  fi

  step "Building native dev client and launching the iOS Simulator"
  warn "First build compiles React Native from source — this can take 10–20+ minutes."
  echo "${DIM}    Running: LANG=en_US.UTF-8 npx expo run:ios${RESET}"
  echo
  LANG=en_US.UTF-8 npx expo run:ios
else
  echo "Skipping launch (--no-run). When ready, run these in TWO terminals:"
  echo "    1) ${BOLD}LANG=en_US.UTF-8 npx expo start${RESET}    # dev server"
  echo "    2) ${BOLD}LANG=en_US.UTF-8 npx expo run:ios${RESET}  # native build + launch"
fi
