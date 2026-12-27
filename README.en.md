<div align="center">

<img src="tool/generated_icons/app_icon_readme.png" width="112" height="112" alt="GardendlessLoader icon">

# GardendlessLoader

**Play PvZ2 Gardendless locally on phones and tablets — import once and play, no server needed**

Android · iOS / iPadOS · HarmonyOS

[![GitHub Release](https://img.shields.io/github/v/release/Dey410/GardendlessLoader?include_prereleases&sort=semver&style=flat-square&color=22c55e)](https://github.com/Dey410/GardendlessLoader/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/Dey410/GardendlessLoader/build-mobile.yml?branch=main&style=flat-square&label=build)](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml?query=branch%3Amain)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/Dey410/GardendlessLoader?style=flat-square)](https://github.com/Dey410/GardendlessLoader/commits/main)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

[**Download**](https://github.com/Dey410/GardendlessLoader/releases) · [Screenshots](#screenshots) · [Quick Start](#quick-start) · [Guide](#guide) · [FAQ](#faq) · [Report an Issue](#reporting-issues)

[简体中文](README.md) · **English**

<br>

<img src="docs/images/hero-en.webp" width="100%" alt="GardendlessLoader on iPad and iPhone: Play page, Settings, and the Lunar New Year theme">

</div>

---

[PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web) is a rewrite of *Plants vs. Zombies 2* built with web technologies and the Cocos engine. GardendlessLoader runs it locally on mobile devices: import a resource ZIP and the game loads straight from local files inside the system WebView (Android WebView / WKWebView / ArkWeb), with no local HTTP server and no browser tab.

## Highlights

<table>
<tr>
<td width="50%" valign="top">

**⚡ Native on All Three Platforms**<br>
Android, iOS / iPadOS, and HarmonyOS load game files directly from local storage, without an HTTP server.

</td>
<td width="50%" valign="top">

**🛡️ Safe Updates**<br>
A/B slots: new resources switch in only after validation and a self-check, so a failure never touches the current version. Small delta packages supported.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**👆 Touch & Controllers**<br>
Experimental one-finger Native Gestures (drag to plant, pinch to zoom the Zen Garden), Bluetooth controllers, and haptics.

</td>
<td width="50%" valign="top">

**🧩 GP-Next Mods**<br>
Install Mods, patches, and music packs in the game, use JS Modding, and open GP-Next website links straight in the game.

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎛️ Tunable Display & Performance**<br>
Performance optimization is on by default. Choose from three render resolutions and three screen-fit modes, or relaunch at a lower resolution after a crash.

</td>
<td width="50%" valign="top">

**🎨 Festival & Milestone Themes**<br>
Follows the game's event calendar for automatic festival themes; 17 themes to collect (12 festival + 5 milestone).

</td>
</tr>
</table>

## Screenshots

<table>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-phone-en.webp" width="100%" alt="Play page on a phone in landscape">
<br>
<b>Phone in Landscape</b><br>
<sub>Clears the Dynamic Island and cutouts, shows play time</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-resources-en.webp" width="100%" alt="Resources page with A/B slot status and Version rings">
<br>
<b>Resources</b><br>
<sub>A/B slot status, GP-Next check, and Version rings</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-settings-en.webp" width="100%" alt="Two-column Game and Launcher settings">
<br>
<b>Two-Column Settings</b><br>
<sub>Game and launcher settings on one screen</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-themes-en.webp" width="100%" alt="Light-mode Settings and the Lunar New Year theme">
<br>
<b>Light/Dark & Themes</b><br>
<sub>Light mode and the Lunar New Year festival theme</sub>
</td>
</tr>
</table>

<p align="center"><sub>Screens from v0.9.1; device frames and sample data are for illustration.</sub></p>

## Quick Start

### 1. Install the Loader

Download the package for your platform from [GitHub Releases](https://github.com/Dey410/GardendlessLoader/releases):

| Platform | Package | Requirements | Notes |
| --- | :---: | --- | --- |
| **Android** | `.apk` | Android 7.0+, WebView Chromium 100+ | Install directly; you may need to allow unknown apps |
| **iOS / iPadOS** | `.ipa` | 15.0+ | Unsigned; sign with AltStore / SideStore or your own certificate |
| **HarmonyOS** | `.hap` | 5.0+ | Unsigned; sign with your own Huawei developer certificate |

> Want a development build? Successful [`main` builds](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml?query=branch%3Amain+is%3Asuccess) carry artifacts for all three platforms (GitHub sign-in required).

### 2. Get the Game Resources

The loader ships without game files; download a ZIP from one of these sources. A **mobile-optimized package** is recommended: its textures and audio are tuned for phones, it uses less memory, and later updates can use small delta packages.

| Source | Contents | Download |
| --- | --- | --- |
| **GitHub Releases** (recommended) | Mobile-optimized packages + deltas, built by [extract-pvzge-gpnext](https://github.com/Dey410/extract-pvzge-gpnext) | [Latest release](https://github.com/Dey410/extract-pvzge-gpnext/releases/latest) |
| **Quark Cloud Drive** | Mobile-optimized packages + deltas (mainly for users in China) | [Open link](https://pan.quark.cn/s/c3da839ca8b1?pwd=qLBU), code `qLBU` |
| **Upstream original** | Official web resources, not mobile-optimized | In the [PvZ2 Gardendless repo](https://github.com/Gzh0821/pvzge_web), select `Code` → `Download ZIP` |

> [!NOTE]
> The cloud drive copies are uploaded by the loader author, are unaffiliated with PvZ2 Gardendless, and may trail upstream slightly. Cloud drive downloads may earn the author a small referral reward that supports development.

### 3. Import and Play

1. On **Resources**, tap **Select ZIP to import**, or open / share a ZIP with GardendlessLoader from a file manager or chat app.
2. Wait for **Read → Extract → Validate → Self-check** to finish.
3. Go to **Play** and tap **Start Game**. 🌻

> [!TIP]
> **Update with delta packages**: a full package is about 600 MB, while a delta is usually 10–30 MB; import it on **Resources** like any ZIP. The version after `from-` in the delta's file name must match the current version shown on **Resources**. If you skipped releases, import the deltas in order or use a full package.

## Guide

### Game Settings

Adjust these in **Settings → Game**; changes apply the next time the game starts:

| Option | What It Does |
| --- | --- |
| **Performance optimization** | On by default. Reduces repeated rendering work, releases redundant image copies and loads some dialogue on demand. Visuals may change. Turn it off and restart the game to restore the original rendering and preloading |
| **Render resolution** | `100%` keeps the game's default. `75%` and `50%` scale the default canvas dimensions. Lower settings can save GPU memory but soften the picture |
| **Screen fit** | **Balanced** (default) trims a little for smaller bars; **Show all** keeps the whole picture; **Stretch** fills the screen and may distort |
| **Watermark** | Shows the loader name in a corner of the game |
| **Gestures (experimental)** | **Simulated** (default, mouse mapping) or **Native** (one-finger drag and drop, see below) |
| **Haptic effects** | Vibrates on explosions, huge waves, plant food, and more; uses the controller when one is connected |
| **Quick launch** | Opens the game on app start; tap the X at the bottom left of the game to return |
| **Auto Collect Sun** | Presses `A` about every 3 seconds in a level; skipped while paused, in the background, or typing |

<details>
<summary><b>👆 Touch Controls</b></summary>

<br>

**Simulated mode (default)**

| Gesture | Action |
| --- | --- |
| One-finger tap / drag | Left click / drag |
| Two-finger tap | Right click at the midpoint |
| Two-finger swipe | Mouse wheel |
| Three or more fingers | Cancels the current touch |

A physical keyboard and mouse work as usual.

**Native mode (experimental)**: choose **Native** under **Settings → Game → Gestures (experimental)** to play with one finger:

- **Drag & drop**: drop seed packets, the shovel, plant food, sandbox zombie cards, decoding cards, and Zen Garden tools where you want them; misplaced drags return automatically.
- **Nothing hidden under your finger**: while dragging onto the lawn, the plant and target tile float above your finger and land on the tile shown.
- **Scroll & zoom**: scroll lists and in-game settings with one finger; pan the Zen Garden empty-handed and pinch to zoom.
- **Long press**: edit a custom deck; clear a filled decoding slot; in the Zen Garden, fulfill every plant's needs on the page (like pressing `A`).
- **Sandbox**: swipe across the seed bank, zombie cards, or armor icon to cycle; long-press a plant empty-handed to select its card; long-press a seed packet, shovel, plant food, or zombie card for its `Ctrl` shortcut (fill the lawn, clear all plants, feed all plants, defeat all zombies); tap a row in sandbox settings to run its shortcut.
- Card drops, long presses, and sandbox swipes give light haptic feedback, following system settings.

</details>

<details>
<summary><b>🎮 Bluetooth Controllers</b></summary>

<br>

Press any button or move a stick to show the cursor and button hints; touching the screen or moving a mouse hides the cursor.

| Control | Action |
| --- | --- |
| Left stick / D-pad | Move cursor (D-pad for fine moves) |
| `A` / `B` | Left click (hold to drag) / Right click |
| Right stick | Mouse wheel |
| `X` / `Y` | Pick up shovel / plant food |
| `LB` / `RB` | Previous / next available seed packet |
| `Start` | Pause |

`X`, `Y`, `LB`, `RB`, and `Start` follow your in-game key bindings. Use touch for web panels such as GP-Next.

- **Rhythm levels**: the five lanes, top to bottom, map to `LB / RB`, `D-pad Up / Y`, `D-pad Left-Right / X / B`, `D-pad Down / A`, and `LT / RT`; holding a button holds that lane.
- **Air Raid**: sticks and D-pad steer the plane directly; press `B` to switch between pointer steering and `W/A/S/D` steering.
- **Launcher**: D-pad or left stick moves focus, `A` activates, `B` closes dialogs (the left stick on HarmonyOS needs API 15 / 5.0.3+).

</details>

<details>
<summary><b>🧩 GP-Next & Mods</b></summary>

<br>

- Save import/export, patches, Mods, and music packs all run inside the game through the system file picker.
- `pvzge://` links on the GP-Next website (Nest one-click Mod install, Daily Level, GitHub levels) open the loader and go straight into the game.
- Install ZIP Mods from GP-Next's Mods page; the patch folder accepts single-file JSON / JSON5 patches only.
- The JS Modding toggle is managed by GP-Next and survives loader upgrades.
- GP-Next cloud saves are not supported yet; export a save in the game before updating resources or the loader.

> ⚠️ **Warning**: JS Mods run code inside the game. Only install Mods from sources you trust.

</details>

<details>
<summary><b>💡 More Tips</b></summary>

<br>

- **Festival & milestone themes**: the launcher reads the game's event calendar offline (Lunar New Year follows the lunar calendar). With the theme set to **Auto** (default), it switches during festivals, and opening the launcher during a festival unlocks that theme for good. Milestone themes unlock at 10 / 50 / 100 total play hours, a 2-hour single session, and 5 different imported game versions; tap a locked swatch under **Settings → Launcher → Appearance & language → Theme** to see your progress.
- **Back up before updating**: the update confirmation shows when you last exported a save and offers **Export in the game first**.
- **Home-screen shortcuts**: long-press the app icon for **Start Game** or **Import Resources**.
- **Return to the launcher**: system Back on Android / HarmonyOS, swipe right from the left edge on iOS, or tap the X at the bottom left of the game.
- **Auto-pause**: leaving the app, taking a call, or locking the screen mid-level opens the pause menu.
- **ZIPs received mid-game**: you'll be asked to import them when you return to the launcher.

</details>

## FAQ

<details>
<summary><b>Why are the iOS and HarmonyOS packages unsigned?</b></summary>

<br>

This repository contains no signing certificates, so the published `.ipa` and `.hap` are unsigned. On iOS, sign with AltStore / SideStore or your own Apple developer certificate (free Apple IDs need re-signing every 7 days). On HarmonyOS, sign with your own Huawei developer certificate before installing.

</details>

<details>
<summary><b>Will updating resources or reinstalling the loader lose my save?</b></summary>

<br>

Updating resources won't: saves, patches, and Mods all live outside the resource slots. A newer game version may still change the save format, so export a save in the game before updating.

**Uninstalling the loader deletes all of its data, saves included.** On iOS, if switching signing tools or certificates changes the Bundle ID, the system treats it as a new app and your old save doesn't carry over. Export your save before uninstalling or re-signing.

</details>

<details>
<summary><b>The game stutters, runs hot, or crashes.</b></summary>

<br>

**Performance optimization** is on by default and needs no repacking or mods. On compatible builds, the Loader releases some source images after the GPU receives them. Opening lines and combat effects load as usual. Some later lines load just before the dialogue reaches them. Skipping ahead quickly can delay individual lines slightly.

The Loader skips incompatible optimizations. If a script mod is active, the game and mods control battle rendering. The resolution preset still applies. If you notice visual or audio issues, turn off **Performance optimization** under **Settings → Game** and restart the game to compare.

You can also lower **Render resolution** to `75%` or `50%`. After an unexpected exit, the **Play** page explains what happened and offers to relaunch at a lower resolution.

</details>

<details>
<summary><b>Images don't show on some HarmonyOS devices.</b></summary>

<br>

Some ArkWeb versions can't decode AVIF images. Use a mobile-optimized package, whose images are converted to compatible formats.

</details>

<details>
<summary><b>Which resource packages and GP-Next versions are supported?</b></summary>

<br>

Standard Cocos builds, GP-Next builds, mobile-optimized packages, and their deltas are supported as long as they pass validation. GP-Next compatibility is detected from the entry script and `gp-next-*.js` modules rather than hard-coded versions; it has been verified through GP-Next `0.16.27`. If a newer version misbehaves, please [report it](#reporting-issues).

</details>

<details>
<summary><b>Will a failed or cancelled import break my current game?</b></summary>

<br>

No. New resources only go to the idle slot, so a failure, a cancel, or a delta built for a different base leaves the current resources untouched. Follow the in-app hint, or [open an issue](#reporting-issues) if it persists.

</details>

<details>
<summary><b>Why doesn't the loader include the game?</b></summary>

<br>

The installer contains only the loader. The game's resources belong to the upstream project; download and import them separately as described in [Get the Game Resources](#2-get-the-game-resources).

</details>

## Platform Support

| Capability | Android | iOS / iPadOS | HarmonyOS |
| --- | :---: | :---: | :---: |
| Native GameHost (no local HTTP server) | WebView | WKWebView | ArkWeb |
| Full & delta imports with A/B slots | ✅ | ✅ | ✅ |
| Touch, Native Gestures, keyboard & mouse, controllers, haptics | ✅ | ✅ | ✅ |
| GP-Next Mods / patches / music packs & website links | ✅ | ✅ | ✅ |
| Release package | Signed APK | Unsigned IPA | Unsigned HAP |

**Known limitations**: media decoding, audio, and input details may differ slightly between system WebViews. High refresh rate on iOS relies on private WebKit SPI meant for sideloaded builds and may break with OS updates.

## Reporting Issues

Search existing [Issues](https://github.com/Dey410/GardendlessLoader/issues) first. If nothing matches, open a new one and include:

- [ ] Device model and OS version
- [ ] Loader version and game resource version
- [ ] Steps to reproduce (screenshots or recordings for UI issues)
- [ ] Logs: tap **Export logs** on the **Logs** tab and attach the `.txt` file, or tap **Copy summary** and paste it

> [!IMPORTANT]
> Please never upload game resource packages to an issue.

## Development

GardendlessLoader pairs a Flutter launcher UI with a native GameHost on each platform and a shared JS bridge in `assets/game_bridge/`. Issues and pull requests are welcome.

<details>
<summary><b>🛠️ Build & Check</b></summary>

<br>

**Requirements**

- Flutter `3.41.9` (matches CI) · Dart `>=3.5.0 <4.0.0`
- Android: JDK 17
- iOS: macOS, Xcode, and CocoaPods
- HarmonyOS: OpenHarmony Flutter SDK (`oh-3.35.7-release`), DevEco command-line tools, and JDK 17

**Clone & check**

```bash
git clone https://github.com/Dey410/GardendlessLoader.git
cd GardendlessLoader
flutter pub get
flutter analyze
node --test tool/check_*.mjs   # shared JS bridge tests
```

**Android**

```bash
flutter build apk --release   # needs signing in android/key.properties; use --debug without a key
```

**iOS**

```bash
cd ios && pod install && cd ..
flutter build ios --release --no-codesign   # see docs/deployment.md to package an unsigned IPA
```

**HarmonyOS**

Use the OpenHarmony Flutter SDK (`https://gitcode.com/openharmony-tpc/flutter_flutter.git`, ref `oh-3.35.7-release`):

```bash
cp pubspec_overrides.ohos.yaml pubspec_overrides.yaml
flutter pub get
flutter build hap --release --no-codesign --target-platform ohos-arm64
```

</details>

<details>
<summary><b>📂 Storage Layout & A/B Transactions</b></summary>

<br>

Inside its platform-private directory, the app keeps:

```text
GardendlessLoader/
  slot-a/          # resource slot A
  slot-b/          # resource slot B
  gp-next/         # created by GP-Next on first start, outside both slots
    configuration-state.json  # GP-Next Mod configuration
    installed/     # Mods installed from the Mods page (content-addressed)
    patches/       # single-file JSON/JSON5 patches
    packs/         # legacy ZIP packs (read only before migration)
  manifest.json    # active slot, transaction state, resource stats & packageId
  journal.json     # play time, Version rings & unlocked themes
```

- **Atomic A/B switching**: new resources extract to the idle slot; only after validation and the self-check pass does `manifest.json` switch the active slot atomically, then the old slot is cleaned up.
- **Delta reconstruction**: a package with `delta.json` checks the active slot's `packageId`, reuses unchanged files by SHA-256, and runs full validation, so the result is byte-identical to the full package.
- **Security boundaries**: resource paths stay confined to the active slot, A/B switching stays atomic, and the WebView blocks non-allowlisted requests by default.

</details>

**Contributing**: fork the repository and branch from `main`. Use 2-space indentation and single quotes in Dart; before submitting, run `dart format lib`, `flutter analyze`, and the bridge tests, build the affected platforms, and verify on real devices (there is no Flutter unit/widget test suite). Describe the change and how you verified it in the PR, with screenshots or recordings for UI changes.

## Credits & License

Loader by [**你好我是小朱** (Dey410)](https://github.com/Dey410) ([Bilibili](https://space.bilibili.com/523667580)); upstream game **PvZ2 Gardendless** by [**南Garden** (Gzh0821)](https://github.com/Gzh0821) ([Bilibili](https://space.bilibili.com/355909245)). Thanks to [Flutter](https://flutter.dev/), Android WebView, Apple WebKit, HarmonyOS ArkWeb, and everyone who contributes code, tests on devices, or reports issues.

Open source under the [GNU General Public License v3.0](LICENSE):

- Game resources, the upstream project, and third-party components remain under their own licenses; this repository's GPL-3.0 license grants no additional rights to them.
- *Plants vs. Zombies* is a trademark of Electronic Arts Inc. GardendlessLoader is an unofficial project and is not affiliated with Electronic Arts or PopCap Games.
- Parts of this project's UI, logic, and platform adaptation were created with AI assistance and are continually refined through code review, automated checks, and real-device testing.

<div align="center">

<br>

<sub>If GardendlessLoader helps you enjoy the lawn on your phone or tablet, a ⭐ Star is always appreciated!</sub>

</div>
