# GardendlessLoader MVP Acceptance Checklist

## Happy path

- First launch creates empty `GardendlessLoader/slot-a/` and `slot-b/` directories.
- Selecting a ZIP extracts its valid `docs` directly into the inactive slot.
- Import shows progress and succeeds.
- Import self-check validates required files directly without opening a port.
- After the first import, manifest activates `slot-a` and `slot-b` remains empty.
- After an update, manifest activates the candidate slot and clears the old slot.
- Launch page shows resource imported and detected title.
- Start game destroys the Flutter launcher and opens a landscape native GameHost.
- Android loads from `https://appassets.androidplatform.net`, iOS from `gardendless-game://localhost`, and HarmonyOS from `https://gardendless.invalid`.
- Android inlines the shared bridge scripts as the first `<head>` script of every HTML document it serves, so a System WebView without `DOCUMENT_START_SCRIPT` still starts the game; a GameHost launch failure logs the WebView package and version.
- The entry URL includes `?generation=<activationGeneration>` while the platform origin remains stable.
- The in-game export button opens a save-location picker and writes a `.json` save file.
- The exported `.json` save file can be imported back by the game.
- A GP-Next ZIP with root `pack.json` is stored unchanged, while a ZIP whose complete meaningful payload is inside one wrapper directory is stored with that directory removed.
- Wrapped GP-Next normalization ignores `.DS_Store` and `__MACOSX`, never changes the selected source file, and leaves an existing installed pack unchanged when validation fails or replacement is declined.
- A GP-Next ZIP with multiple wrapper candidates, meaningful files outside the wrapper, deeper nesting, unsafe paths, symbolic links, or normalized path collisions is rejected.
- iPad/iOS export uses the document picker instead of a share sheet.
- Android and HarmonyOS export use a document save picker instead of silently doing nothing.
- Web export uses the browser download flow.
- Background/foreground preserves the native WebView session unless the renderer exits.
- Renderer exit returns an explicit failure result and recreates the Flutter launcher.
- Android back, HarmonyOS back, and the iOS left-edge gesture destroy the native WebView and return directly to the Flutter launcher.
- Relaunch validates the slot selected by `manifest.activeSlot`.
- Reimport keeps the same per-platform origin and does not clear WebView localStorage/IndexedDB.
- HarmonyOS CI exports unsigned arm64 and x64 HAP artifacts under `build/ohos/unsigned/` when the OpenHarmony Flutter and DevEco command-line toolchain is configured.

## Performance optimization

- Settings → Game → Performance optimization defaults to on. Turning it off and restarting the game restores the original rendering, source-image retention and dialogue loading.
- On a phone with a 3x screen, 100%, 75%, and 50% render resolution each give a different canvas size, with the optimization on or off.
- On a physical phone, a heavy battle (Mega Gatling 10 or a dense wave on Modern 16) shows no wrong colors, seams, or stacking.
- Enter a level, return to the menu and enter again. Check portraits, UI text, both kinds of pea, hit effects and the level background. Compare the same build, resolution and sequence with the switch off. Record WebView memory separately from host memory.
- Play dialogue in Chinese and English. Check the first line, normal progression, rapid skips, replay, music and overlapping effects. A skipped line must not play over the next one. Repeat after backgrounding the app.
- Enable a script mod, apply and restart, then disable it and restart. Check that the mod can use the original audio and rendering paths. Repeat with an unrecognized build.
- On iOS, issue a memory warning with audio playing. Check uninterrupted playback, subsequent short effects and seeking in a long track.

## Touch input

- Android, iOS, and OpenHarmony all execute game touch commands through the shared JavaScript adapter; Android does not inject native mouse `MotionEvent`s or fall back to that path.
- Each one-finger gesture positions the Cocos pointer and crosses two animation-frame boundaries before JavaScript `MOUSE_DOWN`, allowing `Square.update` to publish the intended `mouseInLnC` first.
- Two-tap planting works as two independent JavaScript clicks: the first tap selects the plant card and the second tap plants on the chosen lawn tile immediately.
- Drag planting that moves more than 20 physical pixels starts with JavaScript `MOUSE_DOWN` on the plant card, emits every current-point `MOUSE_MOVE(buttons=1)`, ends the original drag, then emits one delayed `MOUSE_DOWN → MOUSE_UP` pair at the release tile because PvZGE 0.13.0 does not plant from lawn `MOUSE_UP`; sub-threshold finger jitter remains one click.
- The release-tile pair waits for at least two animation-frame boundaries and 50 ms after the original `MOUSE_UP`; the executable model covers a 60 Hz WebView with a 30 Hz Cocos loop, while higher refresh-rate ratios require device acceptance.
- A fast drag whose WebView reports only the distant `touchend` coordinate, with no intermediate `touchmove`, still plants at that release tile without another tap.
- A slow drag, long hold, and fast flick each plant exactly once at the current release tile; the delayed release-tile pair is cancelled rather than replayed if a new gesture, cancellation, or second-finger transition takes ownership.
- Every game mouse event targets `GameCanvas`, even if the touch starts on the canvas's container or ends over another DOM element. A touch that starts on DOM UI outside the canvas (GP-Next, JS Mod windows, game and Loader dialogs, form controls) stays native and never reaches the game.
- Adding a second finger stops the left drag without synthesizing `MOUSE_UP`, and returning to one finger does not restart the gesture before every finger is lifted.
- `ACTION_CANCEL`/`touchcancel` does not synthesize `MOUSE_UP`; it clears internal candidates, consumes residual game touches, and requires a fresh gesture.
- Two-finger center movement of at most 20 physical pixels vertically remains a right-click candidate, regardless of horizontal movement.
- A two-finger gesture whose center exceeds 20 physical pixels vertically scrolls and does not emit a right click; calibrate each platform for the same in-game direction and distance rather than the same raw constant.
- A stationary two-finger gesture emits one right click to `GameCanvas` after both fingers are lifted, even when held longer than 250 ms.
- Text inputs, selects, editable content, GP-Next controls, and UI added by JS Mods retain native touch behavior on every platform.
- Real mouse and trackpad input remain native and are never mapped a second time; stylus input follows the one-finger path. The iOS GameHost makes the web view first responder when it appears, because the adapter's prevented touches cancel WebKit's tap gesture, the only gesture that would.
- Removing `GameCanvas` or withholding the state-machine asset consumes game touches, emits no mouse events, records the failure, and never guesses another target.
- With touch diagnostics enabled, the bounded trace contains input coordinates, owners, transitions, and command names, but no DOM text, form value, storage, or game data.
- On Android Chromium WebView, iOS WKWebView, and OpenHarmony ArkWeb, confirm a fast first tap selects a plant card, the second tap plants on the chosen lawn tile, and a card-to-lawn drag plants on release without another tap.
- Repeat the complete touch-input matrix on all three WebView engines before release; every adapter must let the game publish the positioning/final move before consuming the placement down/up pair.
- Settings → Gestures (experimental) defaults to Simulated; the choice applies on the next launch and the items above describe Simulated.
- Native: a one-finger drag emits exactly one `MOUSE_DOWN`, current-point `MOUSE_MOVE(buttons=1)` events and, in the `touchend` task, a final move and the original `MOUSE_UP`; no click is added at the release point.
- Native: dragging a seed packet, the shovel, or plant food onto a lawn tile applies it there once; a refused drop or a drop off the lawn puts it back; a tap keeps it in hand; tap planting still plants once.
- Native: one-finger drags in the almanac, seed chooser, store, and player list scroll with inertia and do not select the item under the finger.
- Native: in the Zen Garden an empty-handed drag pans and stops on release; holding a shovel, glove, or cart does not pan; a pinch zooms.
- Native: dragging a sandbox zombie card onto the lawn spawns one zombie; dragging from a sniper plant to a tile fires there, and tapping the sniper still starts aiming.
- Native: in the decoding minigame, dragging a source card or a filled slot onto another slot places, merges, or swaps it like a second tap; an unused drag releases the card; tapping still picks it.
- Native: in the Zen Garden, dragging a plant with the glove onto another slot moves it; dragging the shovel, glove, or cart from its button onto a slot applies it; unused drags drop the plant or put the tool back.
- Native: one finger scrolls the in-game settings window with inertia; dragging a volume or speed slider still moves only the slider.
- Native: in sandbox, swiping along the seed bank, the zombie cards, or the zombie armor icon steps it once per swipe step and leaves no card in hand; dragging a card toward the lawn still plants.
- Native: in the sandbox settings window, tapping a shortcut row (Switch Eighties Effects, Push/Spawn Tide, Pull Tide, Switch Music, Time Freeze, Spawn Random Zombies, Switch The Lawn) closes the window and runs it once, honouring rebound keys; tapping outside the window closes it; tapping the toolbar button closes it once; the four toggles still switch; scrolling the list does not run a row.
- Native: a 500 ms long press opens the editor of a custom card deck (built-in decks do nothing), sets the sandbox seed bank from a lawn plant when nothing is in hand, and clears a filled decoding slot; a moving finger or a shorter press does nothing extra.
- Native: no action needs two fingers except the cheat sun counter's −1000 and the cosmetic sandbox costume roll; two-finger swipes and pinches still send whole wheel notches, a sideways two-finger slide neither scrolls nor right-clicks, and a still two-finger tap right-clicks.
- Native: if `native_gestures.js` cannot find a rule's game interface, it logs `原生手势（rule）已停用` once, that rule stays off, and tap planting still works.
- Native: dragging a seed packet, the shovel or plant food from the bank shows the plant in hand about a fingertip above the finger once the finger has moved; the lawn highlight follows it, and the release plants on that highlighted tile, not the one under the finger. The bottom lawn row stays reachable. A tap, a drag with a mouse or trackpad, a controller drag and a sandbox swipe keep the pointer under the input.
- Native: in a started sandbox level, a 500 ms long press on a seed packet fills every free tile with that plant, on the shovel removes every plant, on plant food feeds every plant, and on a zombie card defeats every zombie; each puts the picked item back, runs once, taps the device, and names the action in the game's tip bar. Outside sandbox, on the conveyor slot, or with a moving finger nothing extra happens, and the next shovel or card key works normally (Ctrl is not left down).
- Native: in the Zen Garden, a 500 ms long press on a plant or on open ground with nothing in hand meets every plant's need on the page (the same as the `A` key), and the tip bar says how many plants were cared for, counting the one pressed, or that none needed care. Holding a tool, pressing an empty or locked pot, or having the shovel or medal window open does nothing extra.

## Game controllers

- Launcher: the first D-pad press or stick push rings a control in the accent colour; the D-pad and left stick move the ring to the nearest control that way, holding keeps it moving after a short pause, and lists scroll to keep it in view. A presses the ringed control (sidebar page, button, switch row, segment); B closes the open dialog and does nothing on the home screen, never leaving the app. A touch hides the ring and the next controller input brings it back.
- Launcher: the ring never lands on announcement, About or log text, or on the switch of a switch row. On iOS, while the file picker or share sheet is open the controller leaves the launcher alone; starting the game hands the controller to the game and returning brings launcher navigation back.
- Launcher, HarmonyOS: the D-pad, A and B work. On API 15 and later the left stick moves the ring as on the other platforms; on API 12–14 the launcher still opens and the stick does nothing.
- On each platform, pressing any button or moving a stick on a connected controller shows the cursor, a frosted grey dot that stays readable on day lawns and night levels, at the centre of the game; holding A or B shrinks the dot a little and letting go springs it back. A touch or a real mouse move hides it, and the next controller input shows it again where it was.
- The left stick moves the cursor across the whole canvas, slowly for a small tilt and quickly at full tilt; the D-pad nudges it; the cursor never leaves the canvas.
- A clicks, and holding A while moving drags; B right-clicks (puts back the plant in hand); the right stick scrolls lists and steps sandbox strips.
- In a level, X takes the shovel, Y the plant food and Start pauses, following rebound keys; LB and RB step through the seed packets, skipping recharging or unaffordable ones without the refusal sound. Outside a level these buttons do nothing.
- Native gesture mode: a controller drag from a seed packet to the lawn plants on release and is not lifted.
- With the GP-Next panel open, the controller does nothing and the cursor hides.
- Android and HarmonyOS: pressing B never returns to the launcher. Switching apps or disconnecting the controller while A is held releases the button.
- If `gamepad.js` cannot find the level interfaces, it logs `手柄快捷键已停用` once; the cursor, A, B and the wheel keep working.
- The first controller input of a session lists the buttons once in the game's tip bar, in the game's language, and the line fits the bar.
- Rhythm level (Neon Mixtape): while it plays, LB/RB, D-pad up/Y, D-pad left or right/X/B, D-pad down/A and LT/RT each hold one lane from the top, honouring rebound lane keys; a zombie at a Phat Beet when its lane is pressed is bitten; holding keeps the lane active; two rows at once hold both lanes. The cursor hides, A and B do not click, X and Y take no tools, and Start pauses. Paused, won or lost, the controller is the cursor again and every lane is let go. The first rhythm level of a session lists the lanes in the tip bar.
- Air Raid: on the team screen the controller is a cursor; once flying, the stick and the D-pad (full speed) fly the plane through a hidden cursor. B switches the plane to keys: the cursor shows, the stick past half tilt and the D-pad hold W/A/S/D and move the plane at the game's key speed, and the cursor stays put; B switches back. Pausing, switching apps or disconnecting the controller lets go of every held key.

## In-game feedback

- Loader messages (controller buttons, sandbox shortcuts, Zen Garden care) appear in the game's own tip bar, in the language set in the game, after any tip the game is already showing; switching the game language switches them.
- Switching to another app, opening Control Center or the app switcher, taking a call, or locking the screen during a level opens the game's pause menu; returning shows it open and the zombies have not moved. The same in the seed chooser, the world map, a won or lost level, or a paused level changes nothing. A tutorial step is not skipped.
- Rhythm levels: after returning, the pause menu is open and the music resumes with the game.
- iOS: the game plays music and sound effects with 0.15 and 0.16 packages, also in a loader built with the iOS 27 SDK, since `audio_lifecycle.js` asks for a playback audio session. Music already playing in another app pauses when the game starts, Silent Mode does not mute the game, and the sound comes back after switching apps.
- Settings → Haptic effects is on by default and applies on the next launch. With it on, the device ticks for rhythm hits and for "Ready" and "Set", gives a heavy hit for "Plant!", sandstorm warnings and explosions (cherry bomb, potato mine, gargantuar, pirate ship), taps for plant food and "Let's rock", gives two heavy hits for the first zombies, huge waves, the final wave and Zomboss, and a pattern for a level task done or failed. Many explosions at once feel like one. With it off, or with system haptics off, nothing vibrates; native-mode drop and long-press taps are unchanged.
- With a controller that has rumble motors connected and used, the controller rumbles instead of the device.
- If `haptic_effects.js` cannot find a sound, it logs `触感音效找不到这些游戏音效` with the names once and the others still vibrate; every sound still plays.

## Automatic sun collection

- With any valid resource, launch controls start collapsed and neither `自动收集` nor `JS Modding` is present in the widget or semantics tree.
- The separate 56-by-72 arrow region on the right of `开始游戏` expands or collapses the controls without starting the game; its tooltip and icon reflect the current state.
- Expanding a standard resource shows only `自动收集`; the gray panel is attached directly above `开始游戏`, with only the panel's top corners and the button's bottom corners rounded.
- The whole panel and its switch toggle the setting; the enabled switch uses the launcher's blue accent.
- With no valid resource, the panel is absent, the arrow is disabled, and the start button keeps all four rounded corners.
- During an import over an existing standard resource, an already expanded panel remains visible at reduced opacity and cannot be changed.
- Collapsing hides every setting row, and re-entering the Loader home page always restores the collapsed presentation without changing persisted setting values.
- The choice only changes when the player toggles it: restarting the Loader, a successful, failed or cancelled import, and a legacy resource migration all preserve it.
- When enabled, continuously valid gameplay waits three seconds before sending `A` keydown, sends keyup after 50 ms, then repeats every three seconds.
- Leaving gameplay, pausing, entering an air-raid/special stage, focusing a native input/select/editable element, backgrounding, or losing window focus cancels the pending cycle.
- Returning to valid foreground gameplay starts a fresh three-second wait with no catch-up presses.
- A GP-Next session starts Loader automatic collection when the manifest value is enabled, independently of GP-Next's own auto-collect control.
- Automatic collection only reads game modules Cocos has already executed (`System.get`) and never imports them; with it enabled, turning on JS Modding and letting the game restart does not fail project startup (`v.createLineLenDir`).
- Failure to import the game-state modules disables automatic collection and logs the failure once without affecting gameplay.
- The removed legacy in-game menu and its former 1.5-second unscoped collector are absent from Android, iOS, HarmonyOS, and shared assets.

## GP-Next 0.15 and JS Modding ownership

- A 0.15 resource whose entry bundle explicitly references a local `gp-next-*.js` bundle is detected as GP-Next when the required patcher and file-loader fingerprints are in that referenced bundle.
- A missing JS Mod loader fingerprint does not make the resource incompatible; a missing patcher or file-loader fingerprint still does.
- Expanding Loader launch controls never shows `JS Modding`, including for a compatible GP-Next resource.
- Legacy Manifest and prepared-session JSON containing `jsModdingEnabled` is accepted, but the field is ignored and omitted from the next persisted value.
- Android, iOS, and HarmonyOS do not pass a JS Modding field through `GameSession`, do not load `js_modding.js`, and never read or write `gp-next-settings`.
- An existing game-owned enabled or disabled state remains unchanged. The user manages all later changes with the in-game switch.
- Android, iOS, and HarmonyOS expose the same 0.15 command set: `plugin:dialog|open`, `plugin:fs|lstat`, `plugin:fs|stat`, `plugin:fs|rename`, and `plugin:fs|write_file`. `lstat`/`stat` report `mtime` in milliseconds.
- Neither the launcher nor a GameHost creates `gp-next` before GP-Next starts. On a fresh install GP-Next creates `gp-next/configuration-state.json` itself and its Mods page offers installation, not "更新模组管理".
- With an existing legacy `gp-next`, "更新模组管理" → 保存配置 → restart succeeds, and later Mod enable/disable/order changes persist across restarts.
- After `configuration-state.json` exists, the patch-folder import (`plugin:opener|open_path`) rejects ZIP packs with a message pointing to the GP-Next Mods page; JSON/JSON5 patches are still accepted.
- `plugin:dialog|open` supports one ZIP or one folder. Native code copies it into the GP-Next sandbox and returns a path ending in `selection.zip` or `selection` respectively.
- The previous selection is removed before the next picker opens. Cancellation, staging failure, and GameHost exit also remove selection staging; cancellation resolves to `null`.
- Selected content rejects symbolic links, invalid names, more than 10,000 entries, or more than 512 MiB before the game installs it.
- File operations remain confined to AppData base directory 14 and the `gp-next` root; traversal, foreign base directories, and root moves/removals are rejected consistently. Like Tauri's `std::fs::rename`, `plugin:fs|rename` atomically replaces an existing destination file.
- Android, iOS, and HarmonyOS resolve `AppData/gp-next/...` directly from the session's explicit `gpNextRoot`; resolution does not depend on the resource slot's parent path matching that root.
- Large binary writes are split into 96 KiB bridge requests, committed only after every byte arrives, and abandoned transfers are cleaned on failure or GameHost exit.
- On a real device for each maintained platform, install the same trusted test Mod once from ZIP and once from a folder, restart the game, and verify GP-Next can load the installed content from `gp-next/installed`.
- Imported JS Mods are executable game content and are not evaluated by the Loader itself; device acceptance uses only trusted test packages.

## Garden extras

- Seven quick taps on the sidebar icon (under 0.8 s apart) find the tool shed: taps four to six count down, the seventh opens the Logs page with a 工具棚 section. Seven more taps, or 收起工具棚, put it away. The choice survives a restart.
- With 触摸轨迹记录 on and the tool shed found, the next game writes `game.touch` / `touch_trace` INFO events about every 2 s while touching; each message is a JSON array within 1,900 characters and no entry repeats. With either off, no `touch_trace` events appear.
- 本地数据 in the tool shed shows `manifest.json`, `app_settings.json` and `journal.json` as the launcher holds them.
- After returning from a game, the Play page shows 上次游玩 (today/yesterday/date and time), that session's length and the total. Time with the app in the background does not count; a launch failure records nothing.
- The Resources page shows 版本年轮 once a resource exists: an existing install starts with its current version, each successful import adds a ring at the right, and at most 30 are kept.
- Importing a newer game version keeps the completed panel open with a growing sprout, `old → new`, and 更新说明 opening `github.com/Gzh0821/pvzg_site/releases/tag/<version>` for public x.y.z releases; dismissing it closes the panel. Same-version and first imports finish as before.
- Importing an older game version asks before replacing the active one after validation. 取消 keeps the current game and slot, shows 已取消导入, and records no error; 仍然导入 activates it.
- Each import shows one tip under its progress steps, unchanged until the import ends.
- A `theme` in the remote `announcements.json` changes nothing; the festivals come only from the game.
- On 主题 自动 (the default) the launcher follows the game's own event calendar (`json/Features/EventList` in the active package), offline and in the game's order: on 10.22–10.26 Halloween turns it orange with 🎃, Lunar New Year and its Eve (lunar 12.26–1.5, from the game's lunar library) red with 🧧, Feastivus (12.18–1.2) teal with 🎄, Valentine's pink with 💘, PvZ's birthday (5.11–5.24) violet with 🎂, and so on. A festival theme also tints the background, cards and borders toward its colour; 花园 keeps the neutral surfaces. The Play page shows the game's own title and description for the event in the launcher's language, in the accent colour. On a day without an event, before any import, or when the package has no readable calendar (logged once as `game_event_calendar_unreadable`), the launcher stays green and shows no event line. Importing another version reads its calendar. Leaving the launcher in the background over the last day of an event and returning the next day drops the festival look.
- Settings → 外观与语言 → 主题 shows 自动 and 18 swatches: 花园, the 12 festivals through the year, then 向日葵 (10 h in total), 寒冰射手 (50 h), 疯狂戴夫 (100 h), 咖啡豆 (one session of 2 h) and 闪电芦苇 (5 different game versions imported). Locked swatches are faded with a lock; tapping one keeps the current theme and shows its condition below: a festival with its next date from the calendar (no date before an import), a journal goal with the progress so far. Tapping 自动 or an unlocked swatch wears it at once and survives a restart; a picked theme stays through festivals.
- Opening the launcher, or returning to it, on an event day unlocks that festival's theme for good, with a 解锁了新主题 toast; a journal goal unlocks the same way when a session or import reaches it, including on the first start of an install that already passed it. Unlocks are kept in `journal.json` (`unlockedThemes`).
- `urls` in the remote `announcements.json` replaces the launcher's links: `loaderGithub` and `bilibili` (About panel and announcement dialog), `gameGithub` (About panel and the resources page GitHub download), `gamePackages` (the welcome guide's GitHub 优化包), `loaderCloudDrive` (夸克网盘下载 in the announcement dialog and in the loader update prompts on Settings and About), `gameCloudDrive` (夸克网盘下载 on the resources page, About and the welcome guide; a drive other than Quark reads 网盘下载) and `gameReleaseNotes` (the upgrade's 更新说明, which must contain `{version}`). A fetched link replaces the built-in one for good: a later file that leaves the entry out or makes it non-https keeps the last fetched link, and only a newer valid entry replaces it.
- After a successful fetch the feed is saved as `announcements.json` in the app root with every link fetched so far, so an offline start keeps those links and the last announcement; before the first successful fetch the built-in links apply. When `raw.githubusercontent.com` fails the loader reads the same file from jsDelivr, which can lag behind GitHub; purge it at `https://purge.jsdelivr.net/gh/Dey410/GardendlessLoader@main/announcements.json` after an urgent change.
- The first game launch after install shows the gesture hint at the bottom of the game: three touch mappings and the platform's way back. The first touch or click fades it; later launches never show it.

## Crash recovery, diagnostics and saves

- On iPad with a hardware keyboard, keys reach the game as soon as it opens, before any tap: `A` collects sun and the sandbox shortcuts work. Returning from a document picker (export, Mod install) keeps the keyboard working.
- Native gestures: a drop onto the lawn, a Zen Garden or decoding drop, and a long press each give one light tap; every sandbox swipe step gives one tick; a plain tap gives none. Turning off system haptics silences them. Simulated gestures give none.
- While the game is in the background, `game_exit_result.json` holds a provisional `systemTerminated` result; it is gone again once the game is back in the foreground.
- Killing the app from the app switcher (or recents) during a game, then reopening it, starts like a cold start: quick launch still opens the game and no recovery card appears.
- Ending the app while the game is in the foreground (a crash, or stopping it from Xcode/adb) leaves no exit result; the next start skips quick launch and the Play page shows 上次游戏意外结束 with 可能是内存不足。
- A renderer exit shows 上次游戏的渲染进程退出了 on the Play page instead of a toast. Memory warnings that the session logged appear as 结束前系统发出了 N 次内存警告。
- The recovery card offers 降到 75% 并开始 from 100% and 降到 50% 并开始 from 75%; the button saves the lower resolution and starts the game. At 50% the card shows no button and suggests closing other apps.
- iOS memory warnings, Android `onTrimMemory` (except `TRIM_MEMORY_UI_HIDDEN`) and HarmonyOS `onMemoryLevel` log `game.host` / `memory_pressure` WARN with the game session id.
- A failed launch never leaves a prepared session behind, so the next start shows no recovery card.
- After a game that logged errors but did not crash, the Play page shows 上一局记录到 N 个错误 with 查看日志, and the Logs destination shows a dot until the Logs page is opened.
- The Logs page status card reads 本次运行一切正常, 本次运行有 N 个警告 or 本次运行有 N 个错误 (FATAL counts as an error), then 日志已保存在本机 · <size>, or a yellow memory-only line when the log file can't be written; 写入失败 and 丢弃 appear only when non-zero.
- 最近错误 shows the latest error's catalog title and fix hint; tapping it switches the timeline to 错误 and opens that event at the top.
- The level filter 调试 / 信息 / 警告 / 错误 shows each level's count and lists the events at that level or above, newest first, in local time. Labels split the timeline into 启动器 and 游戏 · HH:mm–HH:mm runs.
- Event titles read in the app language: an error code shows its catalog title, a known event its readable name, a script console event its message, and an unknown event its raw name. Tapping an event shows its fix hint, message, fields and stack with 复制 JSON and 只看此操作; the 操作 <id> chip clears that filter.
- 导出日志 opens the system share sheet with `gardendless-logs-<appSessionId>.txt`: `Generated at:` with the UTC offset, the diagnostics, the log store's `persisting`, `writeFailures`, `dropped` and `retainedBytes`, then every retained run's events oldest first, including the run that ended in a crash or a system kill.
- 复制摘要 copies the same header and the newest errors, then the newest warnings, from every retained run, at most about 60,000 characters so it pastes into a GitHub issue; its events line reads `Warnings and errors: N of M`.
- The header of both includes `Device:` (model), `Memory:` (bytes; unavailable on HarmonyOS) and `WebView engine version:` (iOS WebKit build and iOS version, Android WebView package and version, HarmonyOS ArkWeb with the OS build).
- Exporting a save in the game (`<player>(v<version>).json`) records the time; exporting key bindings or other files does not. 选择 ZIP 更新 then shows 上次导出存档：<time>, or 还没有在加载器里导出过存档 before the first export.
- The update dialog's 先进游戏导出 starts the game without importing; 继续选择 ZIP imports as before; 取消 does nothing. A ZIP opened from another app shows the same last-export line but no 先进游戏导出.
- Technical details on the Resources page shows `packageId`; a package without `__gardendless/package` shows 这不是加载器优化包.
- With `<base>` active, importing `GardendlessResources-<new>-from-<base>.zip` shows 正在复用当前资源中的 N 个文件, finishes with 导入成功，复用了 N 个文件, and leaves the same `packageId` and file count as importing `GardendlessResources-<new>.zip`; the game then starts.

## Failure paths

- A ZIP without a valid `docs/index.html` rejects import and leaves the active slot unchanged; a delta ZIP is recognized by its `__gardendless/package/resource-manifest.json` instead.
- A delta whose base is not the active `packageId`, or a delta over a package without an index, fails with `delta_base_mismatch` and its fix hint, and leaves the active slot unchanged.
- Before delta reuse, reject oversized metadata, malformed or unsorted indexes, traversal paths, and symbolic links in either slot. The active slot survives a rejected import.
- While importing, changing automatic sun collection or starting the game is disabled. An earlier settings write finishes before the import begins; automatic launch still works on a normal cold start.
- Fingerprint mismatch rejects import.
- Candidate self-check failure clears the candidate slot and leaves the active slot unchanged.
- A required-file self-check failure rejects the candidate without changing the active slot.
- Encoded traversal, double encoding, symbolic links, and paths outside the active slot are rejected by every native resource handler.
- GET, HEAD, Range/206/416, ETag/304, MIME, Unicode names, concurrent reads, and cancellation work in every native resource handler.
- An interruption before `readyToActivate` keeps the old active slot and clears the candidate.
- An interruption at `readyToActivate` completes activation on the next launch.
- Old-slot cleanup failure keeps the new slot active and retries cleanup on the next launch.
- A corrupt manifest is rebuilt from valid slot metadata using the greatest activation generation.
- Upgrade migration prefers valid legacy `current`, otherwise valid `previous`, and removes all legacy resource directories after success.
- Cancelling game save export shows a cancellation notice instead of an export failure.
- Every Loader error, in the SnackBar, the failed import panel, the resource card's 最近错误 and GP-Next rows, and the logs page, shows the fix hint that `userErrorCatalog` gives its error code.
- ZIP import failures report their cause to Flutter on every platform: `zip_docs_missing`, `zip_invalid`, `zip_encrypted`, `zip_unsupported`, `zip_path_unsafe` or `zip_write_failed`, with `zip_import_failed` for anything else. Each cause shows its own hint.
- An Android System WebView without `WEB_MESSAGE_LISTENER` writes exit-result code `webview_unsupported`, and the launcher tells the user to update the WebView.
- On an Android WebView older than Chromium 100, 开始游戏 stays in the launcher and shows 系统 WebView 版本过旧 with the current version and the update hint.
- HarmonyOS CI emits a skip notice instead of failing when `OHOS_COMMANDLINE_TOOLS_URL` is not configured.

## Security review follow-up (2026-11-03)

- Android: verify that a resource requested from an allowed host and redirected to a non-allowlisted host is blocked by CSP, including fetches from local Workers. On a device, also exercise Cocos/WASM, GP-Next modules, images, audio/video, inline scripts and blob URLs with the response policy enabled.
- iOS: URLs such as `https://github.com:password@blocked.example/` must not match the network allowlist. Actual allowed hosts, subdomains and numeric ports still work; installed clients must compile the updated content rules rather than reuse the old cache.
- Audio: when the game explicitly pauses media or suspends a context while backgrounded, returning to the foreground must not restart it. A subsequent explicit play/resume request should still work.
- Recheck journal updates during import and game-event replay: concurrent saves must retain the latest snapshot without competing for the same temporary file; a failed write must not block later saves.
- Pending device coverage: exercise HarmonyOS ZIP extraction with traversal, symbolic-link and malformed archive fixtures. Its system decompressor's protections are not established by the file-protocol checks alone.
- Pending supply-chain hardening: pin the two Git dependencies in `pubspec_overrides.ohos.yaml` to reviewed revisions, and verify the downloaded OHOS command-line tools against a trusted digest before execution. This review did not authenticate third-party binaries or user-imported game resources.
