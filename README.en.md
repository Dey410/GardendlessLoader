<div align="center">

<img src="tool/generated_icons/app_icon_readme.png" width="112" height="112" alt="GardendlessLoader icon">

# GardendlessLoader

**Play PvZ2 Gardendless on phones and tablets — natively from local files, no server needed**

Android · iOS / iPadOS · HarmonyOS

[![GitHub Release](https://img.shields.io/github/v/release/Dey410/GardendlessLoader?include_prereleases&sort=semver&style=flat-square&color=22c55e)](https://github.com/Dey410/GardendlessLoader/releases)
[![Build Artifacts](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml/badge.svg)](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/Dey410/GardendlessLoader?style=flat-square)](https://github.com/Dey410/GardendlessLoader/commits/main)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

[**Download**](https://github.com/Dey410/GardendlessLoader/releases) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [Guide](#guide) · [FAQ](#faq) · [Report an Issue](https://github.com/Dey410/GardendlessLoader/issues)

[简体中文](README.md) · **English**

<br>

<img src="docs/images/hero-en.webp" width="100%" alt="GardendlessLoader multi-device showcase: iPad Pro Play screen alongside iPhone 18 Pro Settings and Lunar New Year festival theme">

</div>

---

[PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web) is a rewrite of *Plants vs. Zombies 2* built entirely with web technologies and the Cocos engine. **GardendlessLoader** brings it seamlessly to mobile devices: import a game resource ZIP and run the game straight from local files inside each platform's native WebView (Android WebView / Apple WKWebView / HarmonyOS ArkWeb) — with no local HTTP server to run and no browser tab to keep open.

## Highlights

<table>
<tr>
<td width="50%" valign="top">

**⚡ Runs Natively on All 3 Platforms**<br>
Uses Android WebView, Apple WKWebView, and HarmonyOS ArkWeb to load local game resources directly with zero local HTTP server overhead.

</td>
<td width="50%" valign="top">

**🛡️ A/B Slots & Delta Updates**<br>
New packages stage into an idle slot and swap atomically only after full validation and self-checks. Supports tiny **delta resource packages** for fast, low-data updates.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**👆 Native Touch & 🎮 Controllers + Haptics**<br>
Features experimental one-finger **Native Gestures** (drag-to-plant, finger-clear lift, Zen Garden pinch-zoom), full **Bluetooth controller** support (including Rhythm, Air Raid & launcher UI), and haptic effects.

</td>
<td width="50%" valign="top">

**🧩 Full GP-Next Mod Ecosystem**<br>
Supports standard and GP-Next builds (adapted through 0.16.27), in-game Mod / patch / music pack installation, JS Modding, and `pvzge://` deep links from the GP-Next website.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎛️ Tunable Display & Performance**<br>
Adjust `100%` / `75%` / `50%` render resolution and screen fit, plus Quick Launch, Auto Collect Sun, auto-pause on app switch, and one-tap lower-resolution crash recovery.

</td>
<td width="50%" valign="top">

**🎨 Festival Calendar & 17 Collectible Themes**<br>
Reads the imported game's own event calendar for automatic festival theming (Lunar New Year, Halloween, Feastivus & more), plus 5 unlockable milestone themes and Version Rings.

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-phone-en.webp" width="100%" alt="Landscape phone Play screen on iPhone 18 Pro">
<br>
<b>Landscape Phone Launcher</b><br>
<sub>Dynamic Island & cutout-aware sidebar, play time journal, and one-tap launch</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-resources-en.webp" width="100%" alt="Resources page with A/B slot status and Version Rings on iPad Pro">
<br>
<b>Resources & Version Rings</b><br>
<sub>A/B slot inspection, GP-Next verification, import history rings, and full/delta ZIP updates</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-settings-en.webp" width="100%" alt="Two-column Game and Launcher Settings on iPad Pro">
<br>
<b>Two-Column Game & Launcher Settings</b><br>
<sub>Render resolution, screen fit, experimental native gestures, haptics, and launch assists</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-themes-en.webp" width="100%" alt="Light mode Settings on iPad Pro and Lunar New Year festival theme on iPhone 18 Pro">
<br>
<b>Light/Dark & Festival / Milestone Themes</b><br>
<sub>Switch brightness modes, wear 12 automatic festival themes, and unlock 5 achievement themes</sub>
</td>
</tr>
</table>

> [!NOTE]
> All device showcase images are composited directly from real rendered screens of GardendlessLoader v0.9.1 with no fabricated UI controls.

## Quick Start

### 1. Install the Loader

Download the package for your platform from [GitHub Releases](https://github.com/Dey410/GardendlessLoader/releases):

| Platform | Package | Requirements | Installation |
| --- | :---: | --- | --- |
| **Android** | `.apk` | Android 7.0+ (WebView Chromium 100+) | Install directly; you may need to allow installing unknown apps |
| **iOS / iPadOS** | `.ipa` | iOS / iPadOS 15.0+ | Unsigned; sign with a sideloading tool such as AltStore / SideStore or your own Apple developer certificate |
| **HarmonyOS** | `.hap` | HarmonyOS 5.0+ | Unsigned; sign it yourself before installing |

> Want to test unreleased builds? Open any successful run in [GitHub Actions](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml) to download the latest artifacts for all three platforms.

### 2. Get the Game Resources

The loader ships without any game files. Grab a resource ZIP from one of these sources:

| Source | Contents | How to Get It |
| --- | --- | --- |
| **Quark Cloud Drive** (recommended) | Mobile-optimized full packages + small delta update packages | [Open link](https://pan.quark.cn/s/c3da839ca8b1?pwd=qLBU), code `qLBU` |
| **extract-pvzge-gpnext** | Automated GP-Next mobile-optimized builds (including deltas) | Run GitHub Actions in [that repository](https://github.com/Dey410/extract-pvzge-gpnext) |
| **Upstream Original** | Official web resources | In the [PvZ2 Gardendless repo](https://github.com/Gzh0821/pvzge_web), select `Code` → `Download ZIP` |

> [!NOTE]
> The cloud drive copies are uploaded by the loader author, are unaffiliated with PvZ2 Gardendless, and may trail upstream slightly. Feel free to remind the author on [Bilibili](https://space.bilibili.com/523667580) if an update is overdue. Cloud drive downloads may earn the author a small referral reward that helps support ongoing development.

### 3. Import and Play

1. Open **GardendlessLoader** (a brief welcome guide appears on first launch), go to **Resources**, and tap **Select ZIP to import**.
2. Wait for the four steps — **Read → Extract → Validate → Self-check** — to finish (you can also open or share a ZIP straight from a file manager or chat app).
3. Switch to **Play** and tap **Start Game**. 🌻

> [!TIP]
> **Save bandwidth on updates**: When you are already on an indexed mobile-optimized package, updating to the next release only requires downloading a tiny **delta package** (~4% of a full package) and importing it through the same ZIP button.

## Guide

### Game Settings Overview

Configure these in **Settings → Game** (grouped under **Display**, **Controls**, and **Launch & assists**); changes take effect on the next launch:

| Group | Option | What It Does |
| --- | --- | --- |
| **Display** | **Render resolution** | Renders at `100%` / `75%` / `50%` of native resolution; lower saves GPU memory and battery at the cost of sharpness |
| **Display** | **Screen fit** | **Balanced** (default) slightly crops to shrink bars; **Show all** keeps 100% of the frame; **Stretch** fills the screen |
| **Display** | **Watermark** | Toggles the loader label in a corner of the game |
| **Controls** | **Gestures (experimental)** | **Simulated** (default mouse mapping) or **Native** (one-finger mobile drag-and-drop) |
| **Controls** | **Haptic effects** | Vibrates the device (or controller when connected) on explosions, huge waves, plant food, rhythm hits, and more |
| **Launch & assists** | **Quick launch** | Skips the launcher and opens the game directly on app start |
| **Launch & assists** | **Auto Collect Sun** | Presses `A` roughly every 3 seconds during play; skipped while paused, backgrounded, or typing |

<details>
<summary><b>👆 Touch Controls (Simulated & Experimental Native Mode)</b></summary>

<br>

**Default Mode (Simulated Mouse)**

| Gesture | Action |
| --- | --- |
| One-finger tap / drag | Left click / drag |
| Two-finger tap | Right click at the midpoint between your fingers |
| Two-finger swipe | Mouse wheel |
| Three or more fingers | Cancels the current touch |
| Physical keyboard & mouse | Handled natively by the system WebView |

**Experimental "Native" Mode** (enable in **Settings → Game → Gestures (experimental)** for one-finger mobile play):

- **Drag & drop**: Drop seed packets, shovel, plant food, sandbox zombie cards, decoding cards, and Zen Garden gloves/tools directly onto tiles; unused drags return automatically.
- **Finger-clear lift**: While dragging onto the lawn, the plant in hand and target tile ride above your finger so nothing is hidden, landing exactly on the previewed tile.
- **Natural scrolling & panning**: Scroll lists and in-game settings with one finger, or pan the Zen Garden empty-handed; dragging volume sliders never scrolls the list underneath.
- **Sandbox gestures**: Swipe across the seed bank, zombie cards, or armor icon to cycle; tap a row in sandbox settings to run its shortcut, and tap outside to close.
- **Long-press shortcuts**:
  - Long-press a custom deck to edit it; long-press a filled decoding slot to clear it; in sandbox, long-press a plant empty-handed to select it in the seed bank.
  - In sandbox, long-press a seed packet, shovel, plant food, or zombie card for its `Ctrl` shortcut (fill the lawn, clear all plants, feed all plants, or defeat all zombies).
  - In the Zen Garden, long-press any plant or empty ground to fulfill all plant needs on the page (like pressing `A`); pinch with two fingers to zoom.
- **Tactile feedback**: Subtle taps on card drops, active long-presses, and sandbox swipe ticks, respecting system haptics settings.

</details>

<details>
<summary><b>🎮 Bluetooth Game Controllers (Levels / Rhythm / Air Raid / Launcher)</b></summary>

<br>

Connect a Bluetooth controller and press any button or move a stick to bring up the cursor and on-screen button hint bar; touching the screen or using a mouse hides the cursor automatically.

| Control | Action |
| --- | --- |
| Left stick / D-pad | Move cursor (D-pad for fine adjustment) |
| `A` / `B` | Left click (hold to drag) / Right click |
| Right stick | Mouse wheel |
| `X` / `Y` | Pick up shovel / plant food in a level |
| `LB` / `RB` | Cycle to previous / next available seed packet |
| `Start` | Pause in a level |

> `X`, `Y`, `LB`, `RB`, and `Start` follow your in-game key bindings. Use touch for web panels such as GP-Next.

- **Rhythm levels**: The five lanes top-to-bottom map to `LB / RB`, `D-pad Up / Y`, `D-pad Left-Right / X / B`, `D-pad Down / A`, and `LT / RT`, playable with either hand; holding holds that lane and `Start` still pauses.
- **Air Raid**: Stick and D-pad steer the plane directly with the cursor hidden; press `B` to toggle between pointer steering and `W/A/S/D` key steering.
- **Launcher UI**: D-pad or left stick moves focus between buttons, `A` activates, and `B` closes dialogs (left stick on HarmonyOS requires API 15 / 5.0.3+; earlier versions use the D-pad).

</details>

<details>
<summary><b>🧩 GP-Next Mods, Website Deep Links & Delta Packages</b></summary>

<br>

- **In-game file operations**: Save import/export, patches, Mods, and music packs all run inside the game via the native system file picker.
- **GP-Next website links (v0.9.1+)**: Clicking `pvzge://` links on the GP-Next website (Nest one-click Mod install, Daily Level, or GitHub levels) opens them directly inside the game.
- **Mods & patches**: Install ZIP Mods from GP-Next's Mods page. Once the Mod platform is enabled, the patch folder accepts single-file JSON/JSON5 patches. Wrapped ZIP patch packs with `pack.json` inside a single outer folder are unwrapped automatically, ignoring `.DS_Store` and `__MACOSX`.
- **Independent JS Modding toggle**: Managed solely inside GP-Next and preserved across loader upgrades.
- **Cloud saves note**: GP-Next cloud saves are **not yet supported**; export a manual save backup inside the game before updating resources or the loader.

> [!WARNING]
> JS Mods execute code inside the game. Only install Mods from sources you trust.

</details>

<details>
<summary><b>💡 Extra Tips (Festival Themes, Shortcuts, Auto-Pause)</b></summary>

<br>

- **Save backup reminder**: Before replacing resources, the confirmation dialog shows when you last exported a save inside the loader and offers **Export in the game first**.
- **Open from another app**: Open or share a ZIP with GardendlessLoader from a file manager or messenger; ZIPs received mid-game queue cleanly until you return to the launcher.
- **Home-screen shortcuts**: Long-press the app icon to jump straight to **Start Game** or **Import Resources**.
- **Return to launcher**: System Back on Android/HarmonyOS, swipe right from the left edge on iOS, or tap the in-game quit button.
- **Auto-pause on leave**: Switching apps, answering a call, or locking the screen opens the game's pause menu so zombies wait for you.
- **Festivals & 17 collectible themes**: The launcher reads the imported game's event calendar offline (including Lunar New Year on the lunar calendar). Opening the app during an event unlocks its festival theme permanently (12 total), alongside 5 milestone themes (10 / 50 / 100 total play hours, a 2-hour single session, and importing 5 distinct game versions). Tap any locked swatch under **Settings → Launcher → Appearance & language → Theme** to inspect unlock progress.

</details>

## FAQ

<details>
<summary><b>Why are the iOS and HarmonyOS packages unsigned?</b></summary>

<br>

This repository contains no signing certificates or private keys, so published `.ipa` and `.hap` releases are unsigned. On iOS, sign with AltStore / SideStore or your own Apple developer certificate (free Apple IDs require re-signing every 7 days). See the [deployment guide](docs/deployment.md) for signing and packaging steps.

</details>

<details>
<summary><b>Will updating resources wipe my save or Mods?</b></summary>

<br>

No. Saves live inside the game, and patches/Mods live outside the A/B slots, so resource updates never delete them. Because a newer game version could alter save formats, exporting a save backup in-game before updating is still strongly recommended.

</details>

<details>
<summary><b>The game stutters, runs hot, or crashes. What should I do?</b></summary>

<br>

Lower **Render resolution** to `75%` or `50%` under **Settings → Game → Display** to significantly cut GPU memory use. After a crash, the **Play** page explains what happened and offers a one-tap button to lower resolution and relaunch. Using a mobile-optimized package (with lighter textures and audio) also helps substantially.

</details>

<details>
<summary><b>There are black bars or cropped edges.</b></summary>

<br>

Switch **Settings → Game → Display → Screen fit**: **Balanced** trims slightly for smaller bars, **Show all** keeps 100% of the picture, and **Stretch** fills the display with possible distortion.

</details>

<details>
<summary><b>Images don't render on some HarmonyOS devices.</b></summary>

<br>

Certain HarmonyOS / ArkWeb versions cannot decode AVIF images. Switch to a **mobile-optimized package** whose assets are converted to compatible formats.

</details>

<details>
<summary><b>Which resource packages and GP-Next versions are supported?</b></summary>

<br>

Standard Cocos builds, GP-Next builds, mobile-optimized packages, and matching delta packages are supported as long as they pass validation. GP-Next compatibility is fingerprinted from the entry bundle and `gp-next-*.js` modules rather than hard-coded versions; bridge calls are adapted through GP-Next `0.16.27` (mod store, music packs, and desktop APIs), though future upstream protocol changes may require a loader update.

</details>

<details>
<summary><b>Will a failed or cancelled import break my current game?</b></summary>

<br>

Never. Because of A/B slot transactions, any failure, cancellation, or mismatched delta base leaves the active slot completely untouched. Follow the in-app error hint, or [open an issue](#reporting-issues) if it persists.

</details>

<details>
<summary><b>Why doesn't the loader bundle the game?</b></summary>

<br>

GardendlessLoader is strictly a local runtime host and does not redistribute upstream game files. Please obtain resources from one of the sources in [Get the Game Resources](#2-get-the-game-resources).

</details>

## Platform Support

| Capability | Android | iOS / iPadOS | HarmonyOS / OpenHarmony |
| --- | :---: | :---: | :---: |
| Native GameHost (no local HTTP server) | ✅ WebView | ✅ WKWebView | ✅ ArkWeb |
| Full & delta ZIP import with A/B slots | ✅ | ✅ | ✅ |
| Touch, experimental Native Gestures, KB/M & controllers | ✅ | ✅ | ✅ |
| Haptic effects & controller rumble | ✅ | ✅ | ✅ |
| GP-Next Mods / patches / music packs & `pvzge://` links | ✅ | ✅ | ✅ |
| CI Artifacts | Signed APK | Unsigned IPA | Unsigned HAP |

**Known limitations**

- Android requires system WebView Chromium 100+ (checked automatically before launch).
- Media, audio, and input nuances can vary slightly across system WebView engines.
- High-refresh-rate support on iOS relies on private WebKit SPI meant for sideloaded builds; it may change across OS updates and is not guaranteed for App Store review.
- HarmonyOS builds and device compatibility depend on the OpenHarmony Flutter SDK and DevEco toolchain.

## Reporting Issues

Search existing [Issues](https://github.com/Dey410/GardendlessLoader/issues) first. If nothing matches, open a new issue and include:

- [ ] Device model and OS version
- [ ] Loader version and game resource version
- [ ] Steps to reproduce (plus screenshots/recordings for UI issues)
- [ ] Logs: tap **Export logs** on the **Logs** tab and attach the `.txt` file, or tap **Copy summary** and paste it

> [!IMPORTANT]
> Please never upload or attach game resource packages. Video introductions and guides are available on the author's [Bilibili profile](https://space.bilibili.com/523667580).

## Development

GardendlessLoader pairs a Flutter launcher UI with platform-native GameHosts and a shared JS bridge (`assets/game_bridge/`). Issues and Pull Requests are welcome!

<details>
<summary><b>🛠️ Build Requirements & Commands</b></summary>

<br>

**Requirements**

- Flutter `3.41.9` (matches CI) · Dart `>=3.5.0 <4.0.0`
- Android: JDK 17
- iOS: macOS, Xcode, and CocoaPods
- HarmonyOS: OpenHarmony Flutter SDK (`oh-3.35.7-release`), DevEco CLI tools, and JDK 17

**Clone & analyze**

```bash
git clone https://github.com/Dey410/GardendlessLoader.git
cd GardendlessLoader
flutter pub get
flutter analyze
```

**Android**

```bash
flutter build apk --release   # requires android/key.properties; use --debug without a key
```

**iOS**

```bash
cd ios && pod install && cd ..
flutter build ios --release --no-codesign   # see docs/deployment.md for unsigned IPA packaging
```

**HarmonyOS / OpenHarmony**

Use the OpenHarmony Flutter SDK (`https://gitcode.com/openharmony-tpc/flutter_flutter.git`, ref `oh-3.35.7-release`):

```bash
cp pubspec_overrides.ohos.yaml pubspec_overrides.yaml
flutter doctor -v
flutter pub get
flutter build hap --release --no-codesign --target-platform ohos-arm64
```

</details>

<details>
<summary><b>📂 Storage Layout & A/B Slot Transactions</b></summary>

<br>

Inside its platform-private directory, the app maintains:

```text
GardendlessLoader/
  slot-a/          # resource slot A
  slot-b/          # resource slot B
  gp-next/         # created by GP-Next on first start (lives outside both slots)
    configuration-state.json  # GP-Next Mod configuration
    installed/     # Mods installed via Mods page (content-addressed)
    patches/       # single-file JSON/JSON5 patches
    packs/         # legacy ZIP packs (read only before migration)
  manifest.json    # active slot, transaction state, resource stats & packageId
  journal.json     # play time, Version Rings & unlocked themes
```

- **Atomic A/B switching**: Updates extract to the idle slot and switch `manifest.json` atomically only after validation and self-checks pass, then clean the old slot.
- **Delta reconstruction**: Packages carrying `delta.json` verify the active slot's `packageId`, copy unchanged files by SHA-256, and run full validation so the result is byte-identical to a full package.
- **Security boundaries**: Keep all resource paths strictly confined to the active slot, preserve atomic A/B switching, and keep non-allowlisted WebView requests blocked by default.

</details>

**Contributing**: Branch from `main`, use 2-space indentation and single quotes in Dart, run `dart format lib` and `flutter analyze`, build affected platforms, and verify on real hardware (there is no Flutter unit/widget test suite; native and `tool/check_*.mjs` bridge tests remain active).

## Credits & License

- **Authors**: Loader by [**你好我是小朱** (Dey410)](https://github.com/Dey410) ([Bilibili](https://space.bilibili.com/523667580)); upstream game **PvZ2 Gardendless** by [**南Garden** (Gzh0821)](https://github.com/Gzh0821) ([Bilibili](https://space.bilibili.com/355909245)).
- **Ecosystem**: Thanks to [PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web), [Flutter](https://flutter.dev/), Android WebView, Apple WebKit, HarmonyOS ArkWeb, and everyone who contributes code, tests on devices, or reports issues.

Open source under the [GNU General Public License v3.0](LICENSE):

- Game resources, the upstream project, and third-party components remain under their own licenses; this repository's GPL-3.0 license grants no additional rights to them.
- *Plants vs. Zombies* is a trademark of Electronic Arts Inc. GardendlessLoader is an unofficial project and is not affiliated with Electronic Arts or PopCap Games.
- Parts of this project's UI, logic, and platform adaptation were created with AI assistance and are continually refined through code review, automated checks, and real-device testing.

<div align="center">

<br>

<sub>If GardendlessLoader helps you enjoy the lawn on your phone or tablet, a ⭐ Star is always appreciated!</sub>

</div>
