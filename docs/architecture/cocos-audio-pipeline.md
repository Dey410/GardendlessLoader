# iOS Cocos 原生音频管线

## 决策

iOS 游戏宿主使用资源包自带的播放后端。解码、播放、音量、静音、循环、变速和结束事件仍由游戏处理。Loader 不改写导入的 Cocos 文件。

通用宿主负责以下三件事。

1. 通过 `gardendless-game://localhost` 正确提供音频资源。
2. 以不改变音频行为的浏览器 API 观察器记录错误、汇总和可选的详细事件。
3. 按场景活跃状态挂起和恢复页面音频，使切换应用后能重新发声（见“切换应用”）。

这些能力适用于通过资源校验的通用 Web 包。额外的对白预读由三端共享的「性能优化」开关控制，只有通过下列兼容性检查时才生效。

## 兼容包的对白预读

[`performance_optimization.js`](../../assets/game_bridge/performance_optimization.js) 在启动场景检查 Cocos 3.8.4 的下载器、音频组件、剧情方法和 GP-Next 启动记录。仅对已核对的 NPC 依赖表、原生路径、加载模式和中英语言生效。脚本模组已启用、启动记录不完整或接口有变化时，沿用原加载方式。

在已验证的 0.16.31 中，启动时 292 条 Cocos 音频里有 55 条只供后续对白使用。对这批资源，加载器先提供原 URL、类型和时长，保留游戏原有的 AudioClip。其余音频照常加载，包括可能立刻播放的首句、动作音效和战斗声音。独立的 `audioEngine` 不在此路径中。

进入菜单后撤下临时下载器。剧情或语言变化时只读后续最多 12 个动作，以原下载器预读最多两组候选语音，同时最多解码两条。游戏仍自行选择具体台词。来不及预读时，原版 AudioSource 按 URL 加载，可能增加首次起声延迟。预读超过 5 秒就让出队列位置，失效对象的迟到结果不再回填。准备变更模组时尝试补齐剩余语音。关闭开关并重启即可完整恢复原有预载流程。

## iOS 数据流

```text
Cocos AudioSource / playOneShot
  -> Cocos 自带 WebAudio 或 HTMLMediaElement 路由
  -> gardendless-game://localhost/<relative-path>
  -> WKURLSchemeHandler
  -> MIME / Range / ETag / 有界小音频缓存
  -> 激活资源槽中的原始文件
```

关键实现：

- [`GameHostController.swift`](../../ios/Runner/GameHostController.swift) 创建 WKWebView，保留 `mediaTypesRequiringUserActionForPlayback = []`，但不注册音频专用消息处理器。
- [`ResourceSchemeHandler.swift`](../../ios/GardendlessKit/Sources/GardendlessResource/ResourceSchemeHandler.swift) 提供 GET/HEAD、Range、ETag、取消、流式读取和有界小音频缓存。
- [`ResourceMIME.swift`](../../ios/GardendlessKit/Sources/GardendlessResource/ResourceMIME.swift) 映射 MP3、M4A、Ogg、WAV，并对扩展名为 `.mp3`、内容实际为 M4A/MP4 容器的文件进行头部嗅探。
- [`import_service.dart`](../../lib/src/services/import_service.dart) 校验并激活资源，但不改写 Cocos JavaScript。

缓存命中的完整响应直接使用已有的 `Data`。冷缓存下的 HEAD、304、416 只处理元数据和必要的文件头。系统发出内存警告时清空宿主的小音频缓存，正在发送的响应继续使用原数据，警告前开始的读取不能重新填入缓存。这项回收独立于游戏设置，也不销毁 WebView 已解码的音频。

## 切换应用

iPad（iPadOS 27）实测：App 进入后台时，iOS 中断 WKWebView 的音频会话，回到前台后 WebKit 不会重新激活它；
页面若在场景重新激活之前调用 `AudioContext.resume()` 或媒体 `play()`，激活被拒绝，而 WebKit 网页进程已把会话
记为激活，此后不再重试。结果是页面的 WebAudio 和 `<audio>` 都无法再发声（`resume()` 报
`Failed to start the audio device`，或状态为 running 但时钟停止）。旧资源包同样受影响。

[`GameHostController.swift`](../../ios/Runner/GameHostController.swift) 在场景 `willDeactivate` /
`didActivate` 时调用页面的 `__gardendlessSetSceneActive`。[`audio_lifecycle.js`](../../assets/game_bridge/audio_lifecycle.js)
在场景失活时挂起正在运行的 AudioContext、暂停正在播放的媒体元素（此时 App 仍在前台，WebKit 会正常停用会话），
失活期间推迟 `resume()` 与 `play()`，场景激活后再恢复，WebKit 随之重新激活会话。只在 iOS 注入。

宿主只强引用正在播放或被宿主暂停的媒体。游戏主动暂停、自然结束和播放失败都会解除跟踪。旧播放请求迟到的失败事件不能取消同一元素的新一轮播放。游戏在后台主动暂停时，回到前台不得擅自重播。

## 与 Android 当前实现的区别

| 项目 | iOS | Android |
| --- | --- | --- |
| 游戏 Origin | `gardendless-game://localhost` | `https://appassets.androidplatform.net` |
| 本地资源入口 | `WKURLSchemeHandler` | `WebViewClient.shouldInterceptRequest` |
| 音频播放归属 | Cocos WebAudio / HTMLMediaElement | Cocos WebAudio / HTMLMediaElement |
| Range / ETag | 支持 | 支持 |
| 小音频内存缓存 | iOS 资源处理器内有界 LRU | 无同等专用缓存 |
| MIME | MP3/M4A/Ogg/WAV，MP3 路径会嗅探 M4A 容器 | [同样识别 M4A 和伪装成 MP3 的容器](../../android/app/src/main/kotlin/io/github/dey410/gardendlessloader/game/GameResourceResolver.kt) |
| 详细音频诊断 | document-start 被动观察器 | 同一份被动观察器 |

## 被动诊断

[`audio_diagnostic.js`](../../assets/game_bridge/audio_diagnostic.js) 在 document-start 安装观察器：

- 包装 `AudioContext.decodeAudioData`，保持原返回值、Promise 身份、回调参数和抛出的异常不变。
- 观察 HTMLMediaElement 的加载、就绪、播放、结束和错误事件。
- 包装 `HTMLMediaElement.play` 只为观察调用与 Promise 拒绝；返回原始 Promise。
- 所有带路径的事件只记录相对路径，不记录资源根目录或完整 URL。
- 错误和 `audio_summary` 始终记录；逐事件详情仅在“详细音频诊断”开启时记录。
- 事件通过现有 `host:log` 进入统一 Session JSONL，不创建独立音频诊断文件。

开关位于启动器“日志”页，默认关闭，保存在 `app_settings.json` 的 `detailedAudioDiagnosticsEnabled` 字段。该值随 `GameSession` 传入 iOS 宿主；旧的已准备会话缺少字段时按 `false` 处理。

## 导入与旧资源

新导入的资源在校验后保持 Cocos 文件字节不变。Loader 不再检测、提示或应用音频补丁，也不迁移已经导入且曾被旧版本修改过的槽位。需要恢复原始 Cocos 文件时，应重新导入原始 ZIP。

## 0.13.0 参考包

本次只读审计的参考包为 `pvzge-lite-0.13.0.zip`：

- Cocos Creator `3.8.4`，目标平台 `web-mobile`。
- 包含 `docs/cocos-js/_virtual_cc-23be142f.js` 与 `docs/cocos-js/cc.js`。
- 包含 3,487 个 `.m4a` 和 627 个 `.mp3` 音频文件。
- ZIP 完整性检查通过，共 8,276 个文件，解压后约 455.6 MB。

参考包仅用于结构与格式覆盖确认，不进入仓库，也不是实现中的版本判断条件。

## 自动化门禁

- 导入测试验证 Cocos 音频 bundle 在激活前后字节完全相同。
- 静态契约验证 iOS 不注入 facade/proxy、不注册 `gardendlessAudio`，Swift Package 和 Xcode 工程不链接原生音频模块。
- Swift 资源测试覆盖 MIME、伪装 M4A 头部嗅探、Range/416、ETag、取消、并发流式读取和小音频缓存。
- Node 行为测试验证诊断包装器不改变 decode/play 的返回、回调和异常语义。
- `node tool/check_performance_optimization.mjs` 检查对白兼容性、并发上限、超时、切换模组和撤销。测试使用模拟引擎，实包需另测。
- `node tool/check_audio_lifecycle.mjs` 检查结束、重播、失败和后台暂停恢复。

## 验证边界

自动化和无签名构建只能证明静态契约、资源响应和可编译性。桌面和模拟器的数据见[图片内存与音频加载对照](../research/asset_memory_2026-12-27.md)。实际 iPhone 和 iPad 的编解码、自动播放、切后台恢复、并发音效与长时间稳定性仍需真机验收。
