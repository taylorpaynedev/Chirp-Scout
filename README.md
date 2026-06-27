# BirdApp

A bird classification app that runs on-device ML inference. Point the camera at a
bird (or import from your library), and a TFLite model running locally on the
device returns the most likely species. You can capture **one photo for a quick
result** or **several photos of the same bird** — the app averages the model's
output across shots to improve accuracy.

**Stack:** Expo SDK 56 · React Native 0.85 · React 19 · TypeScript 6 ·
[`react-native-fast-tflite`](https://github.com/mrousavy/react-native-fast-tflite)

---

## ⚠️ Important: Expo Go will not work

This app uses `react-native-nitro-modules` (a TurboModule, required by
`react-native-fast-tflite`). That needs a **native build** — Expo Go's sandbox
cannot load it. You **must** run a dev build on a Simulator or device.

---

## Prerequisites

| Requirement | Notes |
| --- | --- |
| **macOS** | Required for iOS Simulator / Xcode builds. |
| **Xcode 26.x** | Required. SDK 56 uses Swift 6.2 features (`weak let`, `NonisolatedNonsendingByDefault`) that Xcode 16.x (Swift 6.1) cannot compile. See [Xcode version](#xcode-version) below. |
| **iOS 18.6 Simulator runtime** | Needed by Xcode 26.x. Install with `xcodebuild -downloadPlatform iOS`. |
| **Node.js** (LTS) + npm | For installing JS dependencies. |
| **CocoaPods** | Installed automatically by `expo run:ios`; pods live in `ios/`. |
| **`LANG=en_US.UTF-8`** | Always prefix build commands with this (or export it in `~/.zshrc`) to avoid CocoaPods UTF-8 errors. |

### Model files

The app loads its model from `assets/model/`:

- `bird_model.tflite` — the classifier
- `labels.txt` — one species label per line

If `bird_model.tflite` is missing the camera screen shows
*"Model not available — train and add bird_model.tflite"* and capture is disabled.

---

## One-click setup (recommended)

The fastest way to go from a fresh clone to a running app:

- **In Finder:** double-click **`setup.command`** in the project root. It opens
  Terminal, checks your tooling, installs everything, opens the **Metro dev
  server in a new Terminal window**, then builds and launches the app on the iOS
  Simulator.
  > First time only: if macOS blocks it, **right-click → Open**, or run
  > `chmod +x setup.command` once. macOS may also ask to let Terminal control
  > Terminal (to open the dev-server window) — click **OK**.

- **From the terminal** (equivalent):

  ```bash
  npm run setup
  # or: bash scripts/setup.sh
  ```

The script verifies macOS, Node/npm, and Xcode (warning if it isn't 26.x), runs
`npm install` and `pod install`, checks for the model files, then launches the
app using the **two-process flow** (Metro dev server + native build) that builds
reliably. It's safe to re-run. To set up **without** building/launching:

```bash
bash scripts/setup.sh --no-run
```

---

## Quick start (manual)

Use **two terminals** — start the Metro dev server first, then run the native
build. This is the most reliable flow (the build connects to the already-running
dev server):

```bash
# 1. Install JS dependencies (once)
npm install
```

```bash
# Terminal 1 — Metro dev server (leave it running)
`LANG=en_US.UTF-8 npx expo start`
```

```bash
# Terminal 2 — native build + launch on the iOS Simulator
#   First build is slow (React Native compiles from source) — grab a coffee.
LANG=en_US.UTF-8 npx expo run:ios
```

`expo run:ios` runs `pod install`, compiles the native app, boots the Simulator,
and installs the dev build; it connects to the dev server from Terminal 1.

### After the first native build

Once the dev build is installed on the Simulator/device, you don't need to
rebuild for JS-only changes. Just start the dev server and the app will reload:

```bash
LANG=en_US.UTF-8 npx expo start
```

Press `i` in the Metro terminal to open it on the iOS Simulator, or launch the
**BirdApp** dev-client app directly and it will connect to Metro.

> **Rebuild the native app** (`expo run:ios`) only when you change native code,
> add/upgrade a native dependency, or edit `app.json` plugins / native config.

---

## Running on a physical iPhone

The camera and on-device inference work best on a real device.

```bash
# Plug in your iPhone (trust the Mac), then:
LANG=en_US.UTF-8 npx expo run:ios --device
```

Select your device when prompted. You'll need to sign the app with your Apple
developer account in Xcode (see below) the first time.

---

## Building / running from Xcode directly

Prefer the Xcode UI? After at least one `expo run:ios` (so pods are installed):

```bash
LANG=en_US.UTF-8 open ios/BirdApp.xcworkspace
```

Always open the **`.xcworkspace`**, not the `.xcodeproj` (CocoaPods requires it).

In Xcode:

1. Select the **BirdApp** scheme.
2. Pick a target: an **iOS 18.6 Simulator** or your connected device.
3. For a device, set your **Team** under *Signing & Capabilities*.
4. Press **▶ Run** (`Cmd + R`).

Keep the Metro dev server running (`LANG=en_US.UTF-8 npx expo start`) so the app
can load the JS bundle.

---

## Testing the app

This is a manual / on-device app — there is no automated test suite. To verify it
works end to end:

1. **Camera permission** — on first launch, grant camera access when prompted.
2. **Single photo** — tap the shutter once, then **Identify (1)**. You should land
   on the Result screen with the top-5 species and confidence scores.
3. **Multiple photos** — tap the shutter several times (up to **8**). Each shot
   appears in the thumbnail strip; tap a thumbnail's **×** to remove a bad one.
   Tap **Identify (N)** — the Result screen shows *"Averaged across N photos for
   accuracy"* above the predictions.
4. **Library import** — tap **Library**, pick a bird photo, and confirm it
   classifies (single-image path).
5. **Species detail / save** — tap a prediction to open its detail screen and
   save the sighting; check it appears in the **Log** tab.

### Type-checking

```bash
npx tsc --noEmit
```

---

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `package 'apple' is using Swift tools version 6.2.0 but the installed version is 6.1.0` | You're on Xcode 16.x. Switch to Xcode 26.x — see [below](#xcode-version). |
| Build errors right after switching Xcode versions | Clear DerivedData: `rm -rf ~/Library/Developer/Xcode/DerivedData/BirdApp*` |
| CocoaPods crashes with a UTF-8 / encoding error | Prefix the command with `LANG=en_US.UTF-8` (or export it in `~/.zshrc`). |
| "Model not available" on the camera screen | Add `assets/model/bird_model.tflite` (and `labels.txt`). |
| App won't load JS / stuck on splash | Make sure Metro is running: `LANG=en_US.UTF-8 npx expo start`. |
| Pods out of date after a dependency change | `LANG=en_US.UTF-8 sh -c 'cd ios && pod install'` |
| "Expo Go" can't open the project | Expected — use a dev build (`expo run:ios`), not Expo Go. |

### Xcode version

SDK 56 requires **Xcode 26.x**. Manage multiple versions with
[`xcodes`](https://github.com/XcodesOrg/xcodes):

```bash
xcodes list                 # see installed/available versions
xcodes install 26.2.0       # install if missing

# Point the command-line tools at Xcode 26.x:
sudo xcode-select -s /Applications/Xcode-26.2.0.app/Contents/Developer
```

If the iOS 18.6 Simulator runtime is missing:

```bash
xcodebuild -downloadPlatform iOS
```

---

## Project layout

```text
BirdApp/
├── App.tsx            # Root component (navigation + theme)
├── index.ts           # Entry point
├── src/
│   ├── screens/       # Camera, Result, Log, SpeciesDetail
│   ├── services/      # tflite.ts (inference), db.ts, class-ids.ts
│   ├── components/    # PredictionRow, ThumbnailGallery, …
│   └── navigation/    # Navigator setup
├── assets/model/      # bird_model.tflite + labels.txt
├── ios/               # Native iOS workspace (do not hand-edit)
└── app.json           # Expo config (plugins, bundle ID)
```
