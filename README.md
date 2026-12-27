<div align="center">

<img src="tool/generated_icons/app_icon_readme.png" width="112" height="112" alt="GardendlessLoader 图标">

# GardendlessLoader

**在手机和平板上本地运行 PvZ2 Gardendless —— 导入资源即玩，无需服务器**

Android · iOS / iPadOS · HarmonyOS

[![GitHub Release](https://img.shields.io/github/v/release/Dey410/GardendlessLoader?include_prereleases&sort=semver&style=flat-square&color=22c55e)](https://github.com/Dey410/GardendlessLoader/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/Dey410/GardendlessLoader/build-mobile.yml?branch=main&style=flat-square&label=build)](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml?query=branch%3Amain)
[![Commit Activity](https://img.shields.io/github/commit-activity/m/Dey410/GardendlessLoader?style=flat-square)](https://github.com/Dey410/GardendlessLoader/commits/main)
[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg?style=flat-square)](LICENSE)

[**下载**](https://github.com/Dey410/GardendlessLoader/releases) · [界面预览](#界面预览) · [三步上手](#三步上手) · [使用指南](#使用指南) · [常见问题](#常见问题) · [问题反馈](#问题反馈)

**简体中文** · [English](README.en.md)

<br>

<img src="docs/images/hero-zh.webp" width="100%" alt="GardendlessLoader 在 iPad 和 iPhone 上的游戏页、设置页与春节主题">

</div>

---

[PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web) 是用 Web 技术（Cocos 引擎）重写的《植物大战僵尸 2》。GardendlessLoader 让它在移动设备上从本地运行：导入一份资源 ZIP，游戏就在系统原生 WebView（Android WebView / WKWebView / ArkWeb）中直接加载本地文件，不需要本地 HTTP 服务器，也不用开浏览器。

## 核心亮点

<table>
<tr>
<td width="50%" valign="top">

**⚡ 三端原生运行**<br>
Android、iOS / iPadOS、HarmonyOS 都直接从本地加载资源，不起 HTTP 服务器。

</td>
<td width="50%" valign="top">

**🛡️ 更新失败也不怕**<br>
A/B 双槽：新资源通过校验和自检才切换，失败或取消不影响当前版本；支持小体积增量包。

</td>
</tr>
<tr>
<td width="50%" valign="top">

**👆 触屏与手柄**<br>
实验性单指原生手势（拖放种植、禅境花园捏合缩放），支持蓝牙手柄与震动反馈。

</td>
<td width="50%" valign="top">

**🧩 GP-Next 模组**<br>
游戏内安装 Mod、补丁和音乐包，支持 JS Modding，GP-Next 网站链接可直达游戏。

</td>
</tr>
<tr>
<td width="50%" valign="top">

**🎛️ 画面与性能可调**<br>
性能优化默认开启。可选三档渲染分辨率和三种画面比例，闪退后可一键降分辨率重开。

</td>
<td width="50%" valign="top">

**🎨 节日与成就主题**<br>
读取游戏活动日历自动换节日皮肤，共 17 款主题可收集（12 款节日 + 5 款成就）。

</td>
</tr>
</table>

## 界面预览

<table>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-phone-zh.webp" width="100%" alt="手机横屏游戏页">
<br>
<b>手机横屏</b><br>
<sub>避让灵动岛与挖孔，显示游玩时长</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-resources-zh.webp" width="100%" alt="资源页：A/B 槽状态与版本年轮">
<br>
<b>资源管理</b><br>
<sub>A/B 槽状态、GP-Next 检测与版本年轮</sub>
</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-settings-zh.webp" width="100%" alt="游戏与启动器双栏设置">
<br>
<b>双栏设置</b><br>
<sub>游戏与启动器设置一屏看全</sub>
</td>
<td width="50%" align="center" valign="top">
<img src="docs/images/preview-themes-zh.webp" width="100%" alt="浅色模式设置页与春节主题游戏页">
<br>
<b>深浅色与主题</b><br>
<sub>浅色模式与春节节日主题</sub>
</td>
</tr>
</table>

<p align="center"><sub>界面来自 v0.9.1；设备外框与示例数据仅作展示。</sub></p>

## 三步上手

视频教程见作者的 [B 站主页](https://space.bilibili.com/523667580)。

### 1. 安装加载器

从 [GitHub Releases](https://github.com/Dey410/GardendlessLoader/releases) 下载对应平台的安装包：

| 平台 | 安装包 | 系统要求 | 说明 |
| --- | :---: | --- | --- |
| **Android** | `.apk` | Android 7.0+，WebView 内核 Chromium 100+ | 直接安装，可能需要允许“安装未知应用” |
| **iOS / iPadOS** | `.ipa` | 15.0+ | 未签名，用 AltStore / SideStore 或自己的证书签名后安装 |
| **HarmonyOS** | `.hap` | 5.0+ | 未签名，用自己的华为开发者证书签名后安装 |

> 想试开发版？在 `main` 分支的[成功构建](https://github.com/Dey410/GardendlessLoader/actions/workflows/build-mobile.yml?query=branch%3Amain+is%3Asuccess)中可下载三端产物（需登录 GitHub）。

### 2. 获取游戏资源

加载器不含游戏资源，请任选一个渠道下载 ZIP。推荐**移动端优化包**：贴图和音频针对手机优化过，更省内存，之后还能用增量包更新。

| 渠道 | 内容 | 下载 |
| --- | --- | --- |
| **夸克网盘**（推荐） | 移动端优化包 + 增量包 | [网盘链接](https://pan.quark.cn/s/c3da839ca8b1?pwd=qLBU)，提取码 `qLBU` |
| **GitHub Releases** | 移动端优化包 + 增量包，由 [extract-pvzge-gpnext](https://github.com/Dey410/extract-pvzge-gpnext) 自动打包 | [最新版本](https://github.com/Dey410/extract-pvzge-gpnext/releases/latest) |
| **上游原版** | 官方 Web 资源，未做移动端优化 | [PvZ2 Gardendless](https://github.com/Gzh0821/pvzge_web) 仓库 `Code` → `Download ZIP` |

> [!NOTE]
> 网盘资源由加载器作者上传，与 PvZ2 Gardendless 官方无关，可能略晚于上游（可到 [B 站](https://space.bilibili.com/523667580)提醒更新）。通过网盘下载时，作者可能获得少量推广收益，用于支持项目维护。

### 3. 导入并开始游戏

1. 在 **资源** 页点 **选择 ZIP 导入**，或在文件管理器、聊天应用里用 GardendlessLoader 打开 / 分享 ZIP。
2. 等待 **读取 → 解压 → 校验 → 自检** 完成。
3. 回到 **游戏** 页，点 **开始游戏**。🌻

> [!TIP]
> **用增量包更新更省流量**：完整包约 600 MB，增量包通常只有 10–30 MB，照常在 **资源** 页导入即可。增量包文件名中 `from-` 后的版本要与 **资源** 页显示的当前版本一致；跨了多个版本就按顺序依次导入，或直接导入完整包。

## 使用指南

### 游戏设置

在 **设置 → 游戏** 中调整，下次进入游戏时生效：

| 选项 | 说明 |
| --- | --- |
| **性能优化** | 默认开启。减少重复绘制、释放多余的图片副本，按需预读部分对白。可能改变画面效果，关闭后重启游戏可恢复原版绘制和预载 |
| **渲染分辨率** | `100%` 保留游戏默认画质。`75%` / `50%` 按游戏的默认画布尺寸缩小，可能减少显存占用，也会降低清晰度 |
| **画面比例** | **均衡比例**（默认）微裁边缘、黑边更小；**完整显示**不裁切；**强制拉伸**铺满屏幕，可能变形 |
| **游戏水印** | 在游戏画面角落显示加载器标识 |
| **手势（实验）** | **模拟**（默认，映射为鼠标）或 **原生**（单指拖放，见下文） |
| **触感音效** | 爆炸、一大波僵尸、使用肥料等时刻震动；连接手柄时改由手柄震动 |
| **快速启动** | 打开应用直接进入游戏，点游戏左下角的 X 返回启动器 |
| **自动收集** | 关卡中约每 3 秒模拟按 `A` 收集阳光；暂停、切后台或输入文字时不触发 |

<details>
<summary><b>👆 触屏手势</b></summary>

<br>

**模拟模式（默认）**

| 手势 | 操作 |
| --- | --- |
| 单指点按 / 拖动 | 鼠标左键点击 / 拖动 |
| 双指轻点 | 在两指中点右键 |
| 双指滑动 | 鼠标滚轮 |
| 三指及以上 | 取消当前触摸 |

实体键盘和鼠标照常可用。

**原生模式（实验）**：在 **设置 → 游戏 → 手势（实验）** 中选择 **原生**，一根手指就能玩：

- **拖放**：卡片、铲子、肥料、沙盒僵尸卡、解码卡和禅境花园工具拖到目标处松手即用，放错位置会自动退回。
- **不挡视线**：拖到草坪时，植物和目标格浮在手指上方，松手就落在显示的格子里。
- **滚动与缩放**：单指滚动列表和游戏内设置；空手拖动平移禅境花园，双指捏合缩放。
- **长按**：长按自定义卡组进入编辑；解码小游戏长按清空格子；禅境花园长按植物或空地，一次满足本页所有植物的需求（同 `A` 键）。
- **沙盒**：沿卡槽、僵尸卡或护甲图标滑动切换；空手长按植物选中它的卡片；长按卡片 / 铲子 / 肥料 / 僵尸卡等同 `Ctrl` 组合键（满草坪种植、全部铲除、全部施肥、消灭全部僵尸）；设置页点条目直接执行快捷键。
- 放卡、长按生效和沙盒滑动时有轻微震动，遵循系统触感设置。

</details>

<details>
<summary><b>🎮 蓝牙手柄</b></summary>

<br>

按任意键或推动摇杆即出现光标和按键提示；触摸屏幕或移动鼠标时光标自动隐藏。

| 按键 | 操作 |
| --- | --- |
| 左摇杆 / 十字键 | 移动光标（十字键微调） |
| `A` / `B` | 鼠标左键（按住拖动）/ 右键 |
| 右摇杆 | 鼠标滚轮 |
| `X` / `Y` | 拿起铲子 / 肥料 |
| `LB` / `RB` | 切换上一张 / 下一张可用卡片 |
| `Start` | 暂停 |

`X`、`Y`、`LB`、`RB`、`Start` 跟随游戏内的快捷键设置；GP-Next 面板等网页界面请用触屏操作。

- **节奏关**：五路从上到下对应 `LB / RB`、`十字键上 / Y`、`十字键左右 / X / B`、`十字键下 / A`、`LT / RT`，按住即按住该路。
- **空袭关**：摇杆和十字键直接控制飞机，按 `B` 在光标驾驶与 `W/A/S/D` 驾驶间切换。
- **启动器**：十字键或左摇杆移动焦点，`A` 确认，`B` 关闭弹窗（HarmonyOS 左摇杆需 API 15 / 5.0.3 及以上）。

</details>

<details>
<summary><b>🧩 GP-Next 与 Mod</b></summary>

<br>

- 存档导入导出、补丁、Mod 和音乐包都在游戏内通过系统文件选择器完成。
- GP-Next 网站上的 `pvzge://` 链接（Nest 一键安装 Mod、每日关卡、GitHub 关卡）会直接唤起加载器，在游戏中打开。
- ZIP Mod 请在 GP-Next 模组页安装；补丁目录只接受 JSON / JSON5 单文件补丁。
- JS Modding 开关由 GP-Next 管理，升级加载器不会重置。
- GP-Next 云存档暂不支持，更新资源或加载器前请先在游戏内导出存档。

> ⚠️ **注意**：JS Mod 会在游戏中执行代码，请只安装来源可信的 Mod。

</details>

<details>
<summary><b>💡 更多技巧</b></summary>

<br>

- **节日与成就主题**：启动器离线读取游戏的活动日历（春节按农历计算）。主题选 **自动**（默认）时，节日期间会自动换肤；节日期间打开启动器即可永久解锁该节日主题。成就主题的条件是累计游玩 10 / 50 / 100 小时、单次连续游玩 2 小时、导入 5 个不同游戏版本，在 **设置 → 启动器 → 外观与语言 → 主题** 中点锁住的图标可查看进度。
- **更新前备份**：更新资源时，确认框会显示你上次导出存档的时间，并提供 **先进游戏导出**。
- **桌面快捷方式**：长按应用图标可直接 **开始游戏** 或 **导入资源**。
- **返回启动器**：Android / HarmonyOS 用系统返回手势，iOS 从屏幕左边缘右滑，或点游戏左下角的 X。
- **切后台自动暂停**：关卡中切出应用、来电或锁屏时会自动打开暂停菜单。
- **游戏中收到 ZIP**：返回启动器后会提示导入。

</details>

## 常见问题

<details>
<summary><b>iOS / HarmonyOS 安装包为什么要自己签名？</b></summary>

<br>

仓库不含任何签名证书，所以发布的 `.ipa` 和 `.hap` 都未签名。iOS 可用 AltStore / SideStore 或自己的 Apple 开发者证书签名（免费 Apple ID 每 7 天需续签）；HarmonyOS 需用自己的华为开发者证书签名后安装。

</details>

<details>
<summary><b>更新资源或重装加载器会丢存档吗？</b></summary>

<br>

更新资源不会：存档、补丁和 Mod 都存放在资源槽之外。不过新版游戏可能改动存档格式，更新前仍建议在游戏内导出一份。

**卸载加载器会删除全部数据，包括存档。** iOS 更换签名工具或证书后，如果 Bundle ID 变了，系统会把它当成新应用，原来的存档也不会带过去。卸载或换签名前请先导出存档。

</details>

<details>
<summary><b>卡顿、发热或闪退怎么办？</b></summary>

<br>

**性能优化** 默认开启，无需重打包或安装模组。在兼容版本中，游戏把图片传到显卡后，加载器会释放部分不再使用的源图片。开场对白和战斗音效照常加载，部分后续对白会等剧情接近时再加载。连续快速跳过剧情时，个别台词可能稍晚响起。

加载器会跳过不兼容的优化。检测到脚本模组时会让出战斗绘制方法，分辨率设置仍然生效。若遇到画面或声音异常，请在 **设置 → 游戏** 关闭 **性能优化**，重启游戏对照。

还可以把 **渲染分辨率** 调到 `75%` 或 `50%`。游戏意外退出后，**游戏** 页会显示原因，并提供降低分辨率后重开的按钮。

</details>

<details>
<summary><b>部分 HarmonyOS 设备上游戏图片不显示？</b></summary>

<br>

部分 ArkWeb 版本无法解码 AVIF 图片，请改用移动端优化包（图片已转为兼容格式）。

</details>

<details>
<summary><b>支持哪些资源包和 GP-Next 版本？</b></summary>

<br>

能通过校验的标准 Cocos 构建、GP-Next 构建、移动端优化包及其增量包都支持。GP-Next 兼容性按入口脚本和 `gp-next-*.js` 模块的特征检测，不写死版本号；目前已验证到 GP-Next `0.16.27`，更新的版本如遇问题请[反馈](#问题反馈)。

</details>

<details>
<summary><b>导入失败或中途取消会影响现在的游戏吗？</b></summary>

<br>

不会。新资源只写入空闲槽，失败、取消或增量包基准不匹配都不会动到当前资源。按界面提示排查，仍无法解决请[反馈](#问题反馈)。

</details>

<details>
<summary><b>为什么不直接内置游戏资源？</b></summary>

<br>

安装包只包含加载器本身。游戏资源版权归上游项目所有，需要按[获取游戏资源](#2-获取游戏资源)单独下载并导入。

</details>

## 平台支持

| 能力 | Android | iOS / iPadOS | HarmonyOS |
| --- | :---: | :---: | :---: |
| 原生 GameHost（无本地 HTTP 服务） | WebView | WKWebView | ArkWeb |
| 完整包 / 增量包导入与 A/B 双槽 | ✅ | ✅ | ✅ |
| 触屏、原生手势、键鼠、蓝牙手柄与震动 | ✅ | ✅ | ✅ |
| GP-Next 模组 / 补丁 / 音乐包与网站链接 | ✅ | ✅ | ✅ |
| 发布产物 | 已签名 APK | 未签名 IPA | 未签名 HAP |

**已知限制**：各平台 WebView 在媒体解码、音频和输入细节上可能略有差异；iOS 高刷新率依赖 WebKit 私有 SPI，仅面向侧载，可能随系统更新失效。

## 问题反馈

先搜索已有的 [Issues](https://github.com/Dey410/GardendlessLoader/issues)，没有再新建，并附上：

- [ ] 设备型号与系统版本
- [ ] 加载器版本与游戏资源版本
- [ ] 复现步骤（界面问题请附截图或录屏）
- [ ] 日志：在 **日志** 页点 **导出日志** 附上 `.txt` 文件，或点 **复制摘要** 粘贴

> [!IMPORTANT]
> 请不要在 Issue 中上传游戏资源包。

## 参与开发

GardendlessLoader 用 Flutter 编写启动器界面，三端各自实现原生 GameHost，共用 `assets/game_bridge/` 中的 JS 桥接层。欢迎提交 Issue 和 Pull Request。

<details>
<summary><b>🛠️ 构建与检查</b></summary>

<br>

**环境要求**

- Flutter `3.41.9`（与 CI 一致）· Dart `>=3.5.0 <4.0.0`
- Android：JDK 17
- iOS：macOS、Xcode 与 CocoaPods
- HarmonyOS：OpenHarmony 版 Flutter SDK（`oh-3.35.7-release`）、DevEco 命令行工具与 JDK 17

**克隆与检查**

```bash
git clone https://github.com/Dey410/GardendlessLoader.git
cd GardendlessLoader
flutter pub get
flutter analyze
node --test tool/check_*.mjs   # 共享 JS 桥接测试
```

**Android**

```bash
flutter build apk --release   # 需在 android/key.properties 配置签名；没有密钥请用 --debug
```

**iOS**

```bash
cd ios && pod install && cd ..
flutter build ios --release --no-codesign   # 打包未签名 IPA 见 docs/deployment.md
```

**HarmonyOS**

使用 OpenHarmony Flutter SDK（`https://gitcode.com/openharmony-tpc/flutter_flutter.git`，ref `oh-3.35.7-release`）：

```bash
cp pubspec_overrides.ohos.yaml pubspec_overrides.yaml
flutter pub get
flutter build hap --release --no-codesign --target-platform ohos-arm64
```

</details>

<details>
<summary><b>📂 资源存储与 A/B 事务</b></summary>

<br>

应用在平台私有目录中维护如下结构：

```text
GardendlessLoader/
  slot-a/          # 资源槽 A
  slot-b/          # 资源槽 B
  gp-next/         # 由 GP-Next 首次启动时创建，独立于双槽
    configuration-state.json  # GP-Next 模组配置
    installed/     # 模组页安装的 Mod（按内容摘要存放）
    patches/       # JSON/JSON5 单文件补丁
    packs/         # 旧式 ZIP 补丁包（仅迁移前读取）
  manifest.json    # 激活槽、事务状态、资源统计与 packageId
  journal.json     # 游玩时长、版本年轮与已解锁主题
```

- **A/B 原子切换**：新资源解压到空闲槽，通过校验与自检后 `manifest.json` 才原子切换激活槽，随后清理旧槽。
- **增量包重建**：带 `delta.json` 的增量包会核对激活槽的 `packageId`，按 SHA-256 复用未变文件并完整校验，结果与完整包逐字节一致。
- **安全边界**：资源路径必须限定在激活槽内，A/B 切换必须保持原子性，WebView 默认拦截白名单之外的请求。

</details>

**贡献方式**：Fork 后基于 `main` 建分支。Dart 使用两空格缩进和单引号；提交前运行 `dart format lib`、`flutter analyze` 和桥接测试，构建受影响的平台并在真机上验证（仓库没有 Flutter 单元 / 组件测试）。PR 请说明改动和验证方式，界面改动附截图或录屏。

## 致谢与许可证

加载器由 [**你好我是小朱** (Dey410)](https://github.com/Dey410)（[B 站](https://space.bilibili.com/523667580)）开发；上游游戏 **PvZ2 Gardendless** 由 [**南Garden** (Gzh0821)](https://github.com/Gzh0821)（[B 站](https://space.bilibili.com/355909245)）创作。感谢 [Flutter](https://flutter.dev/)、Android WebView、Apple WebKit、HarmonyOS ArkWeb，以及每一位贡献代码、真机测试和反馈问题的朋友。

本项目基于 [GNU General Public License v3.0](LICENSE) 开源：

- 游戏资源、上游项目及第三方组件受各自许可证约束，本仓库的 GPL-3.0 许可证不对其授予额外权利。
- 《植物大战僵尸》（*Plants vs. Zombies*）是 Electronic Arts Inc. 的商标。GardendlessLoader 为非官方项目，与 Electronic Arts 及 PopCap Games 无任何关联。
- 本项目的部分界面、逻辑与平台适配借助 AI 工具完成，并通过代码审查、自动化检查与真机验收持续改进。

<div align="center">

<br>

<sub>如果 GardendlessLoader 帮你在手机或平板上重拾花园乐趣，欢迎点一颗 ⭐ Star 支持！</sub>

</div>
