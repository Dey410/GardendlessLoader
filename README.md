<div align="center">

<img src="tool/generated_icons/app_icon_readme.png" width="112" height="112" alt="GardendlessLoader 图标">

# GardendlessLoader

**把 PvZ2 Gardendless 带到手机与平板 —— 本地原生运行，零服务器开箱即玩**

Android · iOS / iPadOS · HarmonyOS

[![GitHub Release](https://img.shields.io/github/v/release/Dey410/GardendlessLoader?include_prereleases&sort=semver&style=flat-square&color=22c55e)](https://github.com/Dey410/GardendlessLoader/releases)
[![Build Artifacts](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml/badge.svg)](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/Dey410/GardendlessLoader?style=flat-square)](https://github.com/Dey410/GardendlessLoader/commits/main)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

[**立即下载**](https://github.com/Dey410/GardendlessLoader/releases) · [界面预览](#实机界面一览) · [三步上手](#三步上手) · [使用指南](#使用指南) · [常见问题](#常见问题) · [问题反馈](https://github.com/Dey410/GardendlessLoader/issues)

**简体中文** · [English](README.en.md)

<br>

<img src="docs/images/hero-zh.webp" width="100%" alt="GardendlessLoader 实机多设备展示：iPad Pro 游戏页与 iPhone 18 Pro 设置页、春节节日主题">

</div>

---

[PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web) 是完全基于 Web 技术（Cocos 引擎）重写的《植物大战僵尸 2》。**GardendlessLoader** 将它无缝带到移动端：只需导入一份游戏资源 ZIP，应用就会通过系统原生 WebView（Android WebView / Apple WKWebView / HarmonyOS ArkWeb）直接从本地运行游戏——无需启动本地 HTTP 服务器，也不用切去浏览器。

## 核心亮点

<table>
<tr>
<td width="50%" valign="top">

**⚡ 三端原生本地运行**<br>
Android、iOS/iPadOS、HarmonyOS 分别基于 WebView、WKWebView、ArkWeb 直接加载本地资源，全程无本地 HTTP 服务器。

</td>
<td width="50%" valign="top">

**🛡️ A/B 双槽 & 增量更新**<br>
新资源写入空闲槽并通过完整校验与自检才会原子切换，失败绝不影响当前版本；支持小体积**增量资源包**，更新快、省流量。

</td>
</tr>
<tr>
<td width="50%" valign="top">

**👆 原生触屏 & 🎮 手柄 + 震动**<br>
支持实验性单指**原生手势**（拖放种植物、抬手防遮挡、禅境捏合缩放），全面兼容**蓝牙手柄**（含节奏关、空袭关与启动器操控）与触感音效。

</td>
<td width="50%" valign="top">

**🧩 完整适配 GP-Next 模组生态**<br>
兼容标准构建与 GP-Next 构建（已适配 0.16.27），支持游戏内安装 Mod / 补丁 / 音乐包、JS Modding 及从 GP-Next 网站直达游戏打开链接。

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎛️ 画面与性能随心调校**<br>
自由调节 100% / 75% / 50% 渲染分辨率与画面比例，支持快速启动、自动收集阳光、切后台自动暂停及崩溃后一键降分辨率恢复。

</td>
<td width="50%" valign="top">

**🎨 节日日历 & 17 款可收集主题**<br>
直接读取游戏内活动日历，在春节、万圣节、圣诞等节日自动换肤；累计游玩时长与版本更新还可解锁 5 款成就主题与「版本年轮」。

</td>
</tr>
</table>

## 实机界面一览

<table>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-phone-zh.webp" width="100%" alt="手机横屏主界面实机效果">
<br>
<b>手机横屏主界面</b><br>
<sub>原生避让灵动岛与异形屏安全区，记录游玩时长，一键开玩</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-resources-zh.webp" width="100%" alt="A/B 双槽资源管理与版本年轮实机效果">
<br>
<b>资源管理与版本年轮</b><br>
<sub>A/B 槽位状态、GP-Next 兼容检测、导入历史年轮与 ZIP/增量更新</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-settings-zh.webp" width="100%" alt="游戏与启动器双栏设置实机效果">
<br>
<b>游戏与启动器双栏设置</b><br>
<sub>渲染分辨率、画面比例、原生手势、触感音效与启动辅助一目了然</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-themes-zh.webp" width="100%" alt="浅色模式与春节节日主题实机效果">
<br>
<b>深浅色与节日 / 成就主题</b><br>
<sub>支持深色 / 浅色切换、12 款游戏节日自动换肤与 5 款成就主题收集</sub>
</td>
</tr>
</table>

> [!NOTE]
> 以上实机效果图均基于 GardendlessLoader v0.9.1 真实编译渲染的界面画面合成展示，无界面拼贴或虚构控件。

## 三步上手

### 1. 安装加载器

从 [GitHub Releases](https://github.com/Dey410/GardendlessLoader/releases) 下载对应平台的安装包：

| 平台 | 安装包 | 系统要求 | 安装说明 |
| --- | :---: | --- | --- |
| **Android** | `.apk` | Android 7.0+（WebView 需 Chromium 100+） | 直接安装，可能需要开启“允许安装未知应用” |
| **iOS / iPadOS** | `.ipa` | iOS / iPadOS 15.0+ | 未签名包，需使用 AltStore / SideStore 等侧载工具或个人开发者证书签名安装 |
| **HarmonyOS** | `.hap` | HarmonyOS 5.0+ | 未签名包，需自行签名后安装 |

> 想抢先体验最新开发构建？在 [GitHub Actions](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml) 中打开任意一次成功的构建记录即可下载三端产物。

### 2. 获取游戏资源包

加载器本身不包含任何游戏资源，请从以下任一渠道获取 ZIP 资源包：

| 渠道 | 包含内容 | 获取方式 |
| --- | --- | --- |
| **夸克网盘**（推荐） | 移动端优化包 + 小体积增量更新包 | [打开网盘链接](https://pan.quark.cn/s/c3da839ca8b1?pwd=qLBU)，提取码 `qLBU` |
| **extract-pvzge-gpnext** | 自动打包的 GP-Next 移动端优化包（含增量包） | 在 [该仓库](https://github.com/Dey410/extract-pvzge-gpnext) 手动运行 GitHub Actions |
| **上游原版** | 官方原版 Web 资源 | 在 [PvZ2 Gardendless 仓库](https://github.com/Gzh0821/pvzge_web) 点击 `Code` → `Download ZIP` |

> [!NOTE]
> 夸克网盘中的资源由加载器作者上传，与 PvZ2 Gardendless 官方无关，更新可能略晚于上游；如果更新延迟，欢迎到 [B 站主页](https://space.bilibili.com/523667580)提醒。通过网盘链接下载时，作者可能获得少量推广收益，用于支持项目维护。

### 3. 导入并开始游戏

1. 打开 **GardendlessLoader**（首次启动会展示简短的新手引导），进入 **资源** 页并点击 **选择 ZIP 导入**。
2. 等待 **读取 → 解压 → 校验 → 自检** 四步自动完成（也可直接从文件管理器或聊天软件“用加载器打开 / 分享”ZIP）。
3. 切回 **游戏** 页，点击 **开始游戏**。🌻

> [!TIP]
> **后续版本更新更省流量**：如果你当前导入的是加载器优化包，下次升级到相邻版本时只需下载体积小得多的**增量更新包**（通常仅约完整包的 4%），像普通 ZIP 一样在 **资源** 页导入即可。

## 使用指南

### 游戏设置一览

在 **设置 → 游戏** 栏中按 **画面 / 操作 / 启动与辅助** 分组调整，修改后于下次进入游戏生效：

| 分组 | 选项 | 说明 |
| --- | --- | --- |
| **画面** | **渲染分辨率** | 以屏幕原生分辨率的 `100%` / `75%` / `50%` 渲染；越低越省显存和电量，画面略柔 |
| **画面** | **画面比例** | **均衡比例**（默认）微裁边缘减小黑边；**完整显示**不裁切；**强制拉伸**铺满屏幕 |
| **画面** | **游戏水印** | 控制是否在游戏画面角落显示加载器标识 |
| **操作** | **手势（实验）** | **模拟**（默认，映射鼠标）或 **原生**（单指拖放，像原生手游一样操作） |
| **操作** | **触感音效** | 爆炸、一大波僵尸、使用肥料、节奏命中等大时刻随音效震动；连手柄时切换为手柄震动 |
| **启动与辅助** | **快速启动** | 打开应用后跳过启动器直接进入游戏 |
| **启动与辅助** | **自动收集** | 游戏进行中约每 3 秒模拟按下 `A` 收集阳光；暂停、切后台或输入文字时自动暂停 |

<details>
<summary><b>👆 触屏手势详解（模拟模式 & 实验性原生模式）</b></summary>

<br>

**默认模式（模拟鼠标）**

| 手势 | 对应操作 |
| --- | --- |
| 单指轻点 / 拖动 | 鼠标左键点击 / 拖动 |
| 双指轻点 | 在两指中点执行鼠标右键点击 |
| 双指滑动 | 鼠标滚轮 |
| 三指及以上 | 取消当前触摸 |
| 实体键鼠 | 由系统 WebView 原生处理 |

**实验性「原生」模式**（在 **设置 → 游戏 → 手势（实验）** 中开启，一根手指即可畅玩）：

- **拖放即用**：将卡片、铲子、肥料、沙盒僵尸卡拖到草坪上松手即可使用，未落在有效位置自动放回；解码小游戏卡片、禅境花园手套与工具同样支持拖放。
- **防手指遮挡**：拖动到草坪时，手上的植物与目标格会浮在手指上方，松手即落在显示格中。
- **自然滚动与平移**：单指滚动列表和游戏内设置页，空手可平移禅境花园；拖动音量滑块不会误触列表滚动。
- **沙盒快捷手势**：沿卡槽、僵尸卡或护甲图标滑动可快速切换；沙盒设置页点按条目直接执行对应快捷键，点窗外即关闭。
- **长按进阶操作**：
  - 长按自定义卡组打开编辑器；解码小游戏长按已填格清空；沙盒空手长按植物将卡槽切至该植物。
  - 沙盒中长按卡片 / 铲子 / 肥料 / 僵尸卡等同 `Ctrl` 组合键（满草坪种植、全部铲除、全部施肥、消灭全部僵尸）。
  - 禅境花园空手长按任意植物或空地，一键满足本页所有植物需求（等同 `A` 键）；双指捏合可缩放禅境花园。
- **精细触感反馈**：放卡、长按生效与沙盒滑格均提供轻震提示，遵循系统触感设置。

</details>

<details>
<summary><b>🎮 蓝牙手柄按键映射（关卡 / 节奏关 / 空袭关 / 启动器）</b></summary>

<br>

连接蓝牙手柄后，按任意键或推动摇杆即出现光标，游戏提示条会自动列出按键；重新触摸屏幕或移动鼠标时光标自动隐藏。

| 按键 | 对应操作 |
| --- | --- |
| 左摇杆 / 十字键 | 移动光标（十字键用于微调） |
| `A` / `B` | 鼠标左键（按住可拖动） / 鼠标右键 |
| 右摇杆 | 鼠标滚轮 |
| `X` / `Y` | 关卡中拿起铲子 / 肥料 |
| `LB` / `RB` | 关卡中切换上一张 / 下一张可用卡片 |
| `Start` | 关卡中暂停 |

> `X`、`Y`、`LB`、`RB`、`Start` 遵循你在游戏内设置的快捷键。GP-Next 面板等网页界面请直接使用触屏操作。

- **节奏关**：五路从上到下分别对应 `LB / RB`、`十字键上 / Y`、`十字键左右 / X / B`、`十字键下 / A`、`LT / RT`，左右手均可操作；按住即持续按住该路，`Start` 仍为暂停。
- **空袭关**：摇杆与十字键直接控制飞机飞行，光标自动隐藏；按 `B` 可在光标驾驶与 `W/A/S/D` 按键驾驶间切换。
- **启动器操控**：十字键或左摇杆移动焦点高亮框，`A` 确认，`B` 关闭弹窗（HarmonyOS 左摇杆需 API 15 / 5.0.3 及以上，更早版本使用十字键）。

</details>

<details>
<summary><b>🧩 GP-Next 模组、网站直达链接与增量包说明</b></summary>

<br>

- **游戏内文件管理**：存档导入/导出、补丁、Mod 和音乐包均在游戏内通过系统文件选择器完成。
- **网站链接直达游戏（v0.9.1+）**：在 GP-Next 网站点击 Mod 一键安装（Nest）、每日关卡或 GitHub 关卡的 `pvzge://` 链接时，可直接唤起加载器并在游戏中打开。
- **Mod 与补丁规则**：ZIP Mod 请在 GP-Next 模组页安装；模组平台启用后，补丁目录仅接受 JSON/JSON5 单文件补丁。ZIP 补丁包的 `pack.json` 允许放在根目录或唯一一层外层目录中，加载器会自动剥离外层目录并忽略 `.DS_Store` 与 `__MACOSX`。
- **JS Modding 独立存储**：JS Modding 开关仅由游戏内 GP-Next 管理，升级加载器不会重置你的选择。
- **云存档提示**：GP-Next 云存档**暂不支持**，更新游戏资源或加载器前请先在游戏内手动导出存档备份。

> [!WARNING]
> JS Mod 会在游戏内执行脚本代码，请仅安装来源可信的 Mod。

</details>

<details>
<summary><b>💡 更多实用技巧（节日主题、快捷方式、切后台暂停）</b></summary>

<br>

- **更新前存档提醒**：更新资源时确认弹窗会自动显示你上次在加载器内导出存档的时间，并提供 **先进游戏导出** 快捷入口。
- **跨应用直接导入**：在文件管理器或聊天应用中用 GardendlessLoader 打开或分享 ZIP 即可导入；游戏运行中收到的 ZIP 会在返回启动器后提示处理。
- **桌面快捷方式**：长按应用图标可直接进入 **开始游戏** 或 **导入资源**。
- **返回启动器**：Android / HarmonyOS 使用系统返回手势，iOS 从屏幕左边缘右滑，或点击游戏内退出按钮。
- **切后台自动暂停**：关卡进行中切出应用、接听电话或锁屏时，自动唤出游戏暂停菜单，回来继续战斗。
- **节日与 17 款可收集主题**：启动器直接读取已导入资源中的游戏活动日历（春节按农历计算，无需联网），节日期间默认 **自动** 主题会自动换肤并永久解锁对应节日主题（共 12 款）；另有 5 款成就主题：累计游玩 10 / 50 / 100 小时、单次连续游玩 2 小时、导入 5 个不同游戏版本。点按 **设置 → 启动器 → 外观与语言 → 主题** 中锁住的图标即可查看进度。

</details>

## 常见问题

<details>
<summary><b>iOS / HarmonyOS 安装包为什么需要自己签名？</b></summary>

<br>

本仓库不包含任何签名证书或私钥，因此发布的 `.ipa` 与 `.hap` 均为未签名包。iOS 用户可使用 AltStore / SideStore 等侧载工具或个人 Apple 开发者证书签名安装（免费 Apple ID 需每 7 天续签）；打包与签名细节见 [部署说明](docs/deployment.md)。

</details>

<details>
<summary><b>更新资源会丢失存档或已安装的 Mod 吗？</b></summary>

<br>

不会。存档保存在游戏内，补丁与 Mod 独立存放在双槽之外，更新资源不会清除它们。但跨版本升级时新游戏可能改写存档格式，仍建议在更新前先于游戏内导出一份存档备份。

</details>

<details>
<summary><b>游戏卡顿、发热或闪退怎么办？</b></summary>

<br>

建议在 **设置 → 游戏 → 画面** 中将 **渲染分辨率** 调至 `75%` 或 `50%`，可显著降低显存占用。若游戏意外崩溃返回启动器，**游戏** 页会展示原因并提供一键降分辨率重开按钮；同时推荐使用移动端优化包（已优化贴图与音频体积）。

</details>

<details>
<summary><b>画面有黑边，或者边缘被裁切？</b></summary>

<br>

在 **设置 → 游戏 → 画面 → 画面比例** 中按需切换：**均衡比例**兼顾视野与黑边；**完整显示**保留 100% 画面；**强制拉伸**消除黑边但可能轻微变形。

</details>

<details>
<summary><b>部分 HarmonyOS 设备游戏内图片显示不出来？</b></summary>

<br>

部分 HarmonyOS / ArkWeb 版本不支持解码 AVIF 图片。请改用已将图片转换为兼容格式的**移动端优化包**。

</details>

<details>
<summary><b>支持哪些资源包和 GP-Next 版本？</b></summary>

<br>

支持符合 Gardendless Web 资源结构并通过校验的标准 Cocos 构建、GP-Next 构建、移动端优化包以及配套增量更新包。加载器通过检测入口脚本及 `gp-next-*.js` 模块特征判断 GP-Next 兼容性（而非硬编码版本号），目前已适配至 GP-Next `0.16.27` 的模组存储、音乐包与桌面桥接调用；如未来上游大幅修改通信协议，则需等待加载器跟进。

</details>

<details>
<summary><b>导入失败或中途取消会弄坏当前游戏吗？</b></summary>

<br>

不会。得益于 A/B 双槽事务机制，导入失败、取消或增量包基准不匹配都不会触碰当前激活槽中的资源。请根据界面错误提示排查，若仍无法解决请[提交反馈](#问题反馈)。

</details>

<details>
<summary><b>为什么加载器不直接内置游戏资源？</b></summary>

<br>

GardendlessLoader 仅作为本地加载与运行宿主，不代为分发游戏资源。游戏资源版权归上游项目所有，请按[获取游戏资源包](#2-获取游戏资源包)中的说明自行准备。

</details>

## 平台支持

| 能力 | Android | iOS / iPadOS | HarmonyOS / OpenHarmony |
| --- | :---: | :---: | :---: |
| 原生 GameHost（无本地 HTTP 服务） | ✅ WebView | ✅ WKWebView | ✅ ArkWeb |
| ZIP 完整包 / 增量包导入与 A/B 双槽切换 | ✅ | ✅ | ✅ |
| 触摸、原生手势（实验）、键鼠与蓝牙手柄 | ✅ | ✅ | ✅ |
| 触感音效震动与手柄震动 | ✅ | ✅ | ✅ |
| GP-Next 模组 / 补丁 / 音乐包 & 网站链接直达 | ✅ | ✅ | ✅ |
| CI 产物 | 已签名 APK | 未签名 IPA | 未签名 HAP |

**已知限制**

- Android 端要求系统 WebView 内核不低于 Chromium 100（启动器在进入游戏前会自动检测提示）。
- 不同系统 WebView 在媒体解码、音频与输入细节上可能存在细微差异。
- iOS 高刷新率支持依赖 WebKit 私有 SPI，仅面向侧载场景，可能随系统更新变化，且不保证通过 App Store 审核。
- HarmonyOS 构建与设备兼容性依赖 OpenHarmony Flutter SDK 与 DevEco 工具链。

## 问题反馈

遇到问题时请先检索已有的 [Issues](https://github.com/Dey410/GardendlessLoader/issues)，未找到再新建并附带：

- [ ] 设备型号与系统版本
- [ ] 加载器版本与游戏资源版本
- [ ] 复现步骤（界面问题可附截图或录屏）
- [ ] 日志：在应用 **日志** 页点击 **导出日志** 附加 `.txt` 文件；不方便上传文件时可点击 **复制摘要** 粘贴

> [!IMPORTANT]
> 请勿在 Issue 中上传或附带任何游戏资源包。更多介绍与视频教程可在作者的 [B 站主页](https://space.bilibili.com/523667580) 查看。

## 参与开发

GardendlessLoader 使用 Flutter 编写跨平台启动器界面，并为三大平台分别实现原生 GameHost 与共享 JS 桥接层（`assets/game_bridge/`）。欢迎提交 Issue 与 Pull Request！

<details>
<summary><b>🛠️ 构建环境与命令</b></summary>

<br>

**环境要求**

- Flutter `3.41.9`（与 CI 一致） · Dart `>=3.5.0 <4.0.0`
- Android：JDK 17
- iOS：macOS、Xcode 与 CocoaPods
- HarmonyOS：OpenHarmony 版 Flutter SDK（`oh-3.35.7-release`）、DevEco 命令行工具与 JDK 17

**克隆与静态检查**

```bash
git clone https://github.com/Dey410/GardendlessLoader.git
cd GardendlessLoader
flutter pub get
flutter analyze
```

**Android**

```bash
flutter build apk --release   # 需配置 android/key.properties；无密钥请改用 --debug
```

**iOS**

```bash
cd ios && pod install && cd ..
flutter build ios --release --no-codesign   # 未签名 IPA 打包见 docs/deployment.md
```

**HarmonyOS / OpenHarmony**

使用 OpenHarmony Flutter SDK（`https://gitcode.com/openharmony-tpc/flutter_flutter.git`，ref `oh-3.35.7-release`）：

```bash
cp pubspec_overrides.ohos.yaml pubspec_overrides.yaml
flutter doctor -v
flutter pub get
flutter build hap --release --no-codesign --target-platform ohos-arm64
```

</details>

<details>
<summary><b>📂 资源存储结构与 A/B 事务机制</b></summary>

<br>

应用在平台私有目录中维护如下结构：

```text
GardendlessLoader/
  slot-a/          # 资源槽 A
  slot-b/          # 资源槽 B
  gp-next/         # 由 GP-Next 首次启动自行创建（独立于双槽之外）
    configuration-state.json  # GP-Next 模组配置
    installed/     # 模组页安装的 Mod（按内容摘要存放）
    patches/       # JSON/JSON5 单文件补丁
    packs/         # 旧式 ZIP 补丁包（仅迁移前读取）
  manifest.json    # 激活槽、事务状态、资源统计与 packageId
  journal.json     # 游玩时长、版本年轮与已解锁主题
```

- **A/B 原子切换**：新资源解压到空闲槽并通过校验与自检后，`manifest.json` 才原子切换激活槽并清理旧槽。
- **增量包补全**：导入带 `delta.json` 的增量包时，会核对当前激活槽的 `packageId`，按 SHA-256 复用未变更文件后执行完整校验，最终产物与完整包逐字节一致。
- **安全边界**：贡献代码时请务必保持资源路径严格限定在激活槽内、A/B 槽原子切换以及 WebView 默认拦截白名单外请求。

</details>

**贡献规范**：基于 `main` 创建分支；Dart 采用两空格缩进与单引号，提交前运行 `dart format lib` 与 `flutter analyze`，构建受影响平台并完成真机验证（仓库无 Flutter 单元/组件测试套件，保留原生与 `tool/check_*.mjs` 桥接测试）。

## 致谢与许可证

- **项目作者**：加载器由 [**你好我是小朱** (Dey410)](https://github.com/Dey410)（[B 站](https://space.bilibili.com/523667580)）开发；上游游戏 **PvZ2 Gardendless** 由 [**南Garden** (Gzh0821)](https://github.com/Gzh0821)（[B 站](https://space.bilibili.com/355909245)）创作。
- **核心生态**：感谢 [PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web)、[Flutter](https://flutter.dev/)、Android WebView、Apple WebKit、HarmonyOS ArkWeb，以及每一位参与代码贡献、真机测试和问题反馈的朋友。

本项目基于 [GNU General Public License v3.0](LICENSE) 开源：

- 游戏资源、上游项目及第三方组件受各自许可证约束，本仓库的 GPL-3.0 许可证不对其授予额外权利。
- 《植物大战僵尸》（*Plants vs. Zombies*）是 Electronic Arts Inc. 的商标。GardendlessLoader 为非官方项目，与 Electronic Arts 及 PopCap Games 无任何关联。
- 本项目的部分界面、逻辑与平台适配借助 AI 工具辅助完成，并通过代码审查、自动化检查与真机验收持续改进。

<div align="center">

<br>

<sub>如果 GardendlessLoader 帮你在手机或平板上重拾花园乐趣，欢迎点一颗 ⭐ Star 支持！</sub>

</div>
