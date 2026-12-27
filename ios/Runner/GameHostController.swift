import Flutter
import Foundation
import GardendlessBridge
import GardendlessCore
import GardendlessGPNext
import GardendlessLogging
import GardendlessResource
import UIKit
import UniformTypeIdentifiers
import WebKit

enum GameViewportSize {
  static let minimumAspectRatio: CGFloat = 16.0 / 10.0
  static let maximumAspectRatio: CGFloat = 17.0 / 9.0

  /// Show all keeps the whole 17:9 picture; the other fits allow 16:10–17:9.
  static func fit(_ bounds: CGSize, _ screenFit: GameScreenFit) -> CGSize {
    guard bounds.width > 0, bounds.height > 0 else { return .zero }
    let minimumAspectRatio = screenFit == .showAll
      ? maximumAspectRatio
      : minimumAspectRatio
    let aspectRatio = bounds.width / bounds.height
    if aspectRatio > maximumAspectRatio {
      return CGSize(
        width: floor(bounds.height * maximumAspectRatio),
        height: bounds.height
      )
    }
    if aspectRatio < minimumAspectRatio {
      return CGSize(
        width: bounds.width,
        height: floor(bounds.width / minimumAspectRatio)
      )
    }
    return bounds
  }
}

private final class GameViewportView: UIView {
  let webView: WKWebView
  private let screenFit: GameScreenFit

  init(webView: WKWebView, screenFit: GameScreenFit) {
    self.webView = webView
    self.screenFit = screenFit
    super.init(frame: .zero)
    backgroundColor = .black
    addSubview(webView)
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is unavailable")
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let size = GameViewportSize.fit(bounds.size, screenFit)
    if screenFit == .stretch {
      // The page keeps the balanced viewport; the transform stretches it over
      // the whole screen.
      webView.bounds = CGRect(origin: .zero, size: size)
      webView.center = CGPoint(x: bounds.midX, y: bounds.midY)
      webView.transform = size.width > 0 && size.height > 0
        ? CGAffineTransform(
          scaleX: bounds.width / size.width,
          y: bounds.height / size.height
        )
        : .identity
      return
    }
    webView.frame = CGRect(
      x: floor((bounds.width - size.width) / 2),
      y: floor((bounds.height - size.height) / 2),
      width: size.width,
      height: size.height
    )
  }
}

final class GameHostController: UIViewController,
  ScriptBridgeDelegate,
  UIDocumentPickerDelegate {
  private let session: GameSession
  private let networkRuleList: WKContentRuleList
  private let onExit: () -> Void
  private let sandbox: PathSandbox
  private let schemeHandler: ResourceSchemeHandler
  private let fileTasks: FileTaskCoordinator
  private let gpNextSelectionStager: GpNextSelectionStager?
  private let nestDownloader: NestImportDownloader?
  private let logStore: LogStore
  private let selectionQueue = DispatchQueue(label: "io.github.dey410.gardendless.selection", qos: .userInitiated)

  private var webView: WKWebView!
  private var scriptBridge: ScriptMessageBridge!
  private var navigationPolicy: NavigationPolicy!
  private var pendingExport: (id: String, handle: String, file: URL, picker: UIDocumentPickerViewController)?
  private var activePicker: UIDocumentPickerViewController?
  private var pendingReplacementDecision: ((Bool) -> Void)?
  private var pendingGpNextImportId: String?
  private var pendingGpNextSelection: (id: String, directory: Bool)?
  private var exiting = false
  private var cleanedUp = false
  private var sceneActivityObservers: [NSObjectProtocol] = []
  private var playedTime: TimeInterval = 0
  private var activeSince: Date?
  /// Files the player exported, reported to the launcher in the exit result.
  private var exports: [[String: String]] = []
  private let impactFeedback = UIImpactFeedbackGenerator(style: .light)
  private let heavyFeedback = UIImpactFeedbackGenerator(style: .heavy)
  private let selectionFeedback = UISelectionFeedbackGenerator()

  init(
    session: GameSession,
    networkRuleList: WKContentRuleList,
    logStore: LogStore,
    onExit: @escaping () -> Void
  ) throws {
    self.session = session
    self.networkRuleList = networkRuleList
    self.logStore = logStore
    self.onExit = onExit
    sandbox = try PathSandbox(root: session.resourceRoot)
    schemeHandler = ResourceSchemeHandler(
      sandbox: sandbox
    ) { [session] code, path, status, details in
      var context: [String: Any] = ["status": status]
      if let path {
        context["path"] = path
      }
      details.forEach { context[$0.key] = $0.value }
      logStore.emit([
        "source": "ios",
        "level": status >= 500 ? "ERROR" : "WARN",
        "category": "resource.handler",
        "event": "resource_request_failed",
        "outcome": "failed",
        "code": code,
        "gameSessionId": session.sessionId,
        "context": context,
      ])
    }
    let router = session.hasGpNext && session.gpNextCompatible
      ? try GpNextCommandRouter(session: session)
      : nil
    fileTasks = try FileTaskCoordinator(session: session, gpNextRouter: router)
    gpNextSelectionStager = session.hasGpNext && session.gpNextCompatible
      ? GpNextSelectionStager(gpNextRoot: session.gpNextRoot)
      : nil
    nestDownloader = session.hasGpNext && session.gpNextCompatible
      ? NestImportDownloader(
        directory: FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
          .appendingPathComponent("GardendlessLoader/nest-import", isDirectory: true)
      )
      : nil
    super.init(nibName: nil, bundle: nil)
    fileTasks.onExportCancelled = { [weak self] file, code in
      guard let self, let export = self.pendingExport, export.file == file else { return }
      self.pendingExport = nil
      if self.activePicker === export.picker { self.activePicker = nil }
      export.picker.dismiss(animated: true)
      self.scriptBridge.fail(id: export.id, code: code, message: "Export was cancelled or expired")
    }
    modalPresentationStyle = .fullScreen
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) is unavailable")
  }

  override func loadView() {
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = .default()
    configuration.defaultWebpagePreferences.allowsContentJavaScript = true
    configuration.mediaTypesRequiringUserActionForPlayback = []
    configuration.setURLSchemeHandler(
      schemeHandler,
      forURLScheme: GameOrigin.scheme
    )
    let contentController = WKUserContentController()
    contentController.add(networkRuleList)
    contentController.addUserScript(
      WKUserScript(
        source: buildDocumentStartScript(),
        injectionTime: .atDocumentStart,
        forMainFrameOnly: true
      )
    )
    configuration.userContentController = contentController

    webView = WKWebView(frame: .zero, configuration: configuration)
    webView.isOpaque = true
    webView.backgroundColor = .black
    webView.scrollView.backgroundColor = .black
    webView.scrollView.bounces = false
    // The page must fill the web view; safe-area insets would leave a bar of
    // page background where the web view reaches the home indicator.
    webView.scrollView.contentInsetAdjustmentBehavior = .never
    webView.allowsBackForwardNavigationGestures = false
    webView.allowsLinkPreview = false

    scriptBridge = ScriptMessageBridge(webView: webView)
    scriptBridge.delegate = self
    contentController.addScriptMessageHandler(
      scriptBridge,
      contentWorld: .page,
      name: ScriptMessageBridge.name
    )

    navigationPolicy = NavigationPolicy(session: session)
    navigationPolicy.owner = self
    webView.navigationDelegate = navigationPolicy

    let viewport = GameViewportView(
      webView: webView,
      screenFit: session.screenFit
    )
    let edgeGesture = UIScreenEdgePanGestureRecognizer(
      target: self,
      action: #selector(returnToLauncher)
    )
    edgeGesture.edges = .left
    viewport.addGestureRecognizer(edgeGesture)
    view = viewport
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    logStore.emit([
      "source": "ios",
      "level": "INFO",
      "category": "game.host",
      "event": "game_host_created",
      "context": ["packageId": session.packageId as Any? ?? NSNull()],
      "outcome": "succeeded",
      "gameSessionId": session.sessionId,
    ])
    DeepLinkInbox.shared.listen(self) { [weak self] in self?.notifyDeepLinks() }
    webView.load(
      URLRequest(
        url: session.entryURL,
        cachePolicy: .useProtocolCachePolicy
      )
    )
    // The page suspends its audio while the scene is inactive and resumes it
    // only once the scene is active again (audio_lifecycle.js). Only time with
    // the scene active counts as play time. While inactive, a provisional exit
    // result tells the launcher that a system that ends the app ended it in
    // the background, not during play.
    activeSince = Date()
    for (name, active) in [
      (UIScene.willDeactivateNotification, false),
      (UIScene.didActivateNotification, true),
    ] {
      sceneActivityObservers.append(
        NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) {
          [weak self] notification in
          guard let self, (notification.object as? UIScene) === self.view.window?.windowScene
          else { return }
          if active {
            self.activeSince = self.activeSince ?? Date()
            try? FileManager.default.removeItem(at: self.exitResultURL)
          } else {
            if let since = self.activeSince {
              self.playedTime += Date().timeIntervalSince(since)
              self.activeSince = nil
            }
            self.writeExitResult(reason: "systemTerminated", message: nil)
          }
          self.webView.evaluateJavaScript(
            "window.__gardendlessSetSceneActive&&window.__gardendlessSetSceneActive(\(active))"
          )
        }
      )
    }
  }

  // WebKit makes the page first responder only from its tap gesture, and the
  // touch adapter cancels that gesture by preventing every game touch, so a
  // hardware keyboard would have no responder.
  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    webView.becomeFirstResponder()
  }

  override func didReceiveMemoryWarning() {
    super.didReceiveMemoryWarning()
    schemeHandler.discardCachedAudio()
    logStore.emit([
      "source": "ios",
      "level": "WARN",
      "category": "game.host",
      "event": "memory_pressure",
      "outcome": "observed",
      "gameSessionId": session.sessionId,
    ])
  }

  override var prefersStatusBarHidden: Bool { true }
  override var prefersHomeIndicatorAutoHidden: Bool { true }
  override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .all }
  override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
    .landscape
  }
  override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation {
    .landscapeRight
  }

  @objc private func returnToLauncher() {
    exit(reason: "userReturned", message: nil)
  }

  // MARK: ScriptBridgeDelegate

  func bridgeRequestedReturnHome() {
    exit(reason: "userReturned", message: nil)
  }

  func bridgeRequestedHaptic(kind: String?) {
    switch kind {
    case "selection":
      selectionFeedback.selectionChanged()
    case "heavy":
      heavyFeedback.impactOccurred()
    default:
      impactFeedback.impactOccurred()
    }
  }

  func bridgeRequestedLog(id: String, arguments: [String: Any]) {
    let javascriptEvents = [
      "javascript_uncaught_error",
      "javascript_unhandled_rejection",
      "javascript_console",
    ]
    let audioEvents = [
      "audio_decode_started",
      "audio_decode_succeeded",
      "audio_decode_failed",
      "audio_media_load_started",
      "audio_media_ready",
      "audio_media_play_requested",
      "audio_media_playing",
      "audio_media_ended",
      "audio_media_failed",
      "audio_summary",
    ]
    let requested = arguments["event"] as? String ?? "javascript_console"
    let isAudio = audioEvents.contains(requested)
    let isTouchTrace = requested == "touch_trace"
    // These events are observations, not script errors.
    let isObservation = isAudio || isTouchTrace || requested == "render_optimization"
    let event = isObservation || javascriptEvents.contains(requested)
      ? requested : "javascript_console"
    let context = isObservation
      ? arguments["context"] as? [String: Any] ?? [:]
      : [
        "page": arguments["page"] as? String ?? "",
        "line": arguments["line"] as? Int ?? 0,
        "column": arguments["column"] as? Int ?? 0,
      ]
    logStore.emit([
      "source": "javascript",
      "level": arguments["level"] as? String ?? "ERROR",
      "category": isAudio ? "game.audio" : isTouchTrace ? "game.touch" : "game.javascript",
      "event": event,
      "outcome": isObservation
        ? arguments["outcome"] as? String ?? "observed" : "failed",
      "code": event.contains("failed") ? event : NSNull(),
      "message": arguments["message"] as? String ?? "",
      "gameSessionId": session.sessionId,
      "context": context,
      "error": isObservation ? NSNull() : [
        "type": "JavaScriptError",
        "message": arguments["message"] as? String ?? "",
        "stackTrace": arguments["stack"] as? String ?? "",
      ],
    ])
    scriptBridge.complete(id: id, value: NSNull())
  }

  func bridgeRejectedMessage(reason: String, command: String?) {
    var context: [String: Any] = ["reason": reason]
    if let command {
      context["command"] = command
    }
    logStore.emit([
      "source": "ios",
      "level": "WARN",
      "category": "game.bridge",
      "event": "bridge_message_invalid",
      "outcome": "failed",
      "code": "bridge_message_invalid",
      "gameSessionId": session.sessionId,
      "context": context,
    ])
  }

  func bridgeRequestedExport(
    command: String,
    id: String,
    arguments: [String: Any]
  ) {
    if command == BridgeCommand.export.rawValue {
      guard let raw = arguments["url"] as? String,
            let url = URL(string: raw),
            isAllowedRemoteURL(url) else {
        scriptBridge.fail(
          id: id,
          code: "unsupported_export",
          message: "Export URL is not authorized"
        )
        return
      }
      UIApplication.shared.open(url) { [weak self] opened in
        opened
          ? self?.scriptBridge.complete(id: id, value: NSNull())
          : self?.scriptBridge.fail(
            id: id,
            code: "external_open_failed",
            message: "Unable to open URL"
          )
      }
      return
    }
  }

  func bridgeRequestedFile(command: String, id: String, arguments: [String: Any]) {
    fileTasks.submit(command: command, arguments: arguments) { [weak self] result in
      self?.completeFileAction(result, id: id)
    }
  }

  func bridgeRequestedGpNext(id: String, request: [String: Any]) {
    if request["command"] as? String == "download_nest_import" {
      downloadNestImport(id: id, arguments: request["args"] as? [String: Any] ?? [:])
      return
    }
    fileTasks.submitGpNext(request) { [weak self] result in
      self?.completeFileAction(result, id: id)
    }
  }

  /// Only GP-Next listens for website links; other pages leave them waiting.
  func bridgeRequestedDeepLinks(id: String) {
    let links = session.hasGpNext && session.gpNextCompatible ? DeepLinkInbox.shared.drain() : []
    scriptBridge.complete(id: id, value: links)
  }

  /// The page takes waiting website links once GP-Next listens for them.
  private func notifyDeepLinks() {
    guard !cleanedUp else { return }
    webView.evaluateJavaScript(
      "window.__gardendlessTransport && window.__gardendlessTransport.deepLinksAvailable && "
        + "window.__gardendlessTransport.deepLinksAvailable()"
    )
  }

  private func downloadNestImport(id: String, arguments: [String: Any]) {
    guard let nestDownloader else {
      scriptBridge.fail(id: id, code: "gp_next_unavailable", message: "GP-Next compatibility is unavailable")
      return
    }
    let versionId = arguments["versionId"] as? String ?? ""
    nestDownloader.download(versionId: versionId) { [weak self] result in
      DispatchQueue.main.async {
        guard let self, !self.cleanedUp else {
          if case .success(let file) = result { try? FileManager.default.removeItem(at: file) }
          return
        }
        switch result {
        case .success(let file):
          self.fileTasks.openDownloadedFile(file) { [weak self] opened in
            self?.completeFileAction(opened, id: id)
          }
        case .failure(let error):
          let reason = (error as? NestImportError)?.reason ?? "NEST_NETWORK"
          self.logStore.emit([
            "source": "ios",
            "level": "WARN",
            "category": "game.gpnext",
            "event": "nest_import_download_finished",
            "outcome": "failed",
            "code": "nest_import_failed",
            "message": reason,
            "gameSessionId": self.session.sessionId,
            "context": ["versionId": versionId],
          ])
          self.scriptBridge.fail(id: id, code: "nest_import_failed", message: reason)
        }
      }
    }
  }

  private func completeFileAction(_ result: Result<GpNextAction, Error>, id: String) {
    guard !cleanedUp else { return }
    do {
      switch try result.get() {
      case .value(let value):
        scriptBridge.complete(id: id, value: value)
      case .openURL(let url):
        UIApplication.shared.open(url) { [weak self] opened in
          opened
            ? self?.scriptBridge.complete(id: id, value: NSNull())
            : self?.scriptBridge.fail(id: id, code: "external_open_failed", message: "Unable to open URL")
        }
      case .exportFile(let file):
        guard let handle = fileTasks.exportHandle(for: file) else {
          scriptBridge.fail(id: id, code: "cancelled", message: "Export was cancelled or expired")
          return
        }
        guard pendingExport == nil, pendingGpNextImportId == nil,
              pendingGpNextSelection == nil else {
          fileTasks.finishExport(handle: handle, cancelled: true) { [weak self] _ in
            self?.scriptBridge.fail(id: id, code: "export_in_progress", message: "Another picker is active")
          }
          return
        }
        let picker = UIDocumentPickerViewController(forExporting: [file], asCopy: true)
        pendingExport = (id, handle, file, picker)
        activePicker = picker
        picker.delegate = self
        picker.modalPresentationStyle = .formSheet
        present(picker, animated: true)
      case .importPackages:
        beginGpNextImport(id: id)
      case .openSelection(let directory):
        beginGpNextSelection(id: id, directory: directory)
      }
    } catch {
      scriptBridge.fail(id: id, code: "file_error", message: error.localizedDescription)
    }
  }

  private func beginGpNextImport(id: String) {
    guard pendingGpNextImportId == nil,
          pendingGpNextSelection == nil,
          pendingExport == nil else {
      scriptBridge.fail(
        id: id,
        code: "gp_next_import_busy",
        message: "Another picker is active"
      )
      return
    }
    pendingGpNextImportId = id
    let picker = UIDocumentPickerViewController(
      forOpeningContentTypes: [.zip, .json, .plainText, .data],
      asCopy: true
    )
    activePicker = picker
    picker.delegate = self
    picker.allowsMultipleSelection = true
    picker.modalPresentationStyle = .formSheet
    present(picker, animated: true)
  }

  private func beginGpNextSelection(id: String, directory: Bool) {
    guard pendingGpNextImportId == nil,
          pendingGpNextSelection == nil,
          pendingExport == nil,
          gpNextSelectionStager != nil else {
      scriptBridge.fail(
        id: id,
        code: "gp_next_selection_busy",
        message: "Another picker is active"
      )
      return
    }
    pendingGpNextSelection = (id, directory)
    // UIKit asserts when a folder is opened as a copy. A folder is opened in
    // place and staged under its security scope in documentPicker(_:didPickDocumentsAt:).
    let picker = UIDocumentPickerViewController(
      forOpeningContentTypes: [directory ? .folder : .zip],
      asCopy: !directory
    )
    activePicker = picker
    picker.delegate = self
    picker.allowsMultipleSelection = false
    picker.modalPresentationStyle = .formSheet
    present(picker, animated: true)
  }

  private func importGpNextPackages(_ urls: [URL], id: String) {
    selectionQueue.async { [weak self] in
      guard let self else { return }
      do {
        let importer = GpNextPackageImporter(gpNextRoot: self.session.gpNextRoot)
        for url in urls {
          _ = try importer.importPackage(url, isCancelled: { !self.fileTasks.isActive }) { name in
            self.confirmReplacement(name)
          }
        }
        DispatchQueue.main.async {
          guard !self.cleanedUp else { return }
          self.pendingGpNextImportId = nil
          self.scriptBridge.complete(id: id, value: NSNull())
        }
      } catch {
        DispatchQueue.main.async {
          guard !self.cleanedUp else { return }
          self.pendingGpNextImportId = nil
          self.scriptBridge.fail(
            id: id,
            code: "gp_next_import_failed",
            message: error.localizedDescription
          )
        }
      }
    }
  }

  private func confirmReplacement(_ name: String) -> Bool {
    let semaphore = DispatchSemaphore(value: 0)
    var confirmed = false
    DispatchQueue.main.async { [self] in
      guard !self.cleanedUp else { semaphore.signal(); return }
      var answered = false
      let answer: (Bool) -> Void = { [weak self] value in
        guard !answered else { return }
        answered = true
        confirmed = value
        self?.pendingReplacementDecision = nil
        semaphore.signal()
      }
      self.pendingReplacementDecision = answer
      let alert = UIAlertController(
        title: "替换 GP-Next 文件",
        message: "\(name) 已存在，是否使用新文件替换？",
        preferredStyle: .alert
      )
      alert.addAction(
        UIAlertAction(title: "取消", style: .cancel) { _ in answer(false) }
      )
      alert.addAction(
        UIAlertAction(title: "替换", style: .destructive) { _ in answer(true) }
      )
      self.present(alert, animated: true)
    }
    return semaphore.wait(timeout: .now() + 300) == .success && confirmed
  }

  // MARK: UIDocumentPickerDelegate

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    guard activePicker === controller else { return }
    activePicker = nil
    if let selection = pendingGpNextSelection {
      pendingGpNextSelection = nil
      clearSelection()
      scriptBridge.complete(id: selection.id, value: NSNull())
      return
    }
    if let id = pendingGpNextImportId {
      pendingGpNextImportId = nil
      scriptBridge.fail(
        id: id,
        code: "import_cancelled",
        message: "Import was cancelled"
      )
      return
    }
    guard let export = pendingExport else { return }
    pendingExport = nil
    fileTasks.finishExport(handle: export.handle, cancelled: true) { [weak self] _ in
      self?.scriptBridge.fail(id: export.id, code: "export_cancelled", message: "Export was cancelled")
    }
  }

  func documentPicker(
    _ controller: UIDocumentPickerViewController,
    didPickDocumentsAt urls: [URL]
  ) {
    guard activePicker === controller else { return }
    activePicker = nil
    if let selection = pendingGpNextSelection {
      guard let url = urls.first, let gpNextSelectionStager else {
        pendingGpNextSelection = nil
        scriptBridge.complete(id: selection.id, value: NSNull())
        return
      }
      selectionQueue.async { [weak self] in
        guard let self else { return }
        let accessed = url.startAccessingSecurityScopedResource()
        defer {
          if accessed { url.stopAccessingSecurityScopedResource() }
        }
        do {
          let staged = try gpNextSelectionStager.stage(
            url,
            directory: selection.directory,
            isCancelled: { !self.fileTasks.isActive }
          )
          DispatchQueue.main.async {
            guard !self.cleanedUp else { return }
            self.pendingGpNextSelection = nil
            self.scriptBridge.complete(id: selection.id, value: staged.path)
          }
        } catch {
          try? gpNextSelectionStager.clear()
          DispatchQueue.main.async {
            guard !self.cleanedUp else { return }
            self.pendingGpNextSelection = nil
            self.scriptBridge.fail(
              id: selection.id,
              code: "gp_next_selection_failed",
              message: error.localizedDescription
            )
          }
        }
      }
      return
    }
    if let id = pendingGpNextImportId {
      importGpNextPackages(urls, id: id)
      return
    }
    guard let export = pendingExport else { return }
    pendingExport = nil
    fileTasks.finishExport(handle: export.handle, cancelled: false) { [weak self] result in
      switch result {
      case .success:
        self?.recordExport(name: export.file.lastPathComponent)
        self?.scriptBridge.complete(id: export.id, value: NSNull())
      case .failure(let error):
        self?.scriptBridge.fail(id: export.id, code: "export_failed", message: error.localizedDescription)
      }
    }
  }

  private func clearSelection() {
    let stager = gpNextSelectionStager
    selectionQueue.async { try? stager?.clear() }
  }

  // MARK: Navigation callbacks

  func rendererDidTerminate() {
    logStore.emit([
      "source": "ios",
      "level": "ERROR",
      "category": "game.webview",
      "event": "webview_render_process_gone",
      "outcome": "failed",
      "code": "webview_render_process_gone",
      "gameSessionId": session.sessionId,
    ])
    exit(reason: "rendererGone", message: "iOS WebContent process terminated")
  }

  func navigationDidFail(_ error: Error) {
    logStore.emit([
      "source": "ios",
      "level": "ERROR",
      "category": "game.webview",
      "event": "webview_page_load_finished",
      "outcome": "failed",
      "code": "webview_page_load_failed",
      "message": error.localizedDescription,
      "gameSessionId": session.sessionId,
      "error": [
        "type": String(describing: type(of: error)),
        "message": error.localizedDescription,
      ],
    ])
    guard webView.url == nil else { return }
    exit(reason: "launchFailed", message: error.localizedDescription)
  }

  func navigationDidStart() {
    logStore.emit([
      "source": "ios",
      "level": "INFO",
      "category": "game.webview",
      "event": "webview_page_load_started",
      "outcome": "started",
      "gameSessionId": session.sessionId,
    ])
  }

  func navigationDidFinish() {
    logStore.emit([
      "source": "ios",
      "level": "INFO",
      "category": "game.webview",
      "event": "webview_page_load_finished",
      "outcome": "succeeded",
      "gameSessionId": session.sessionId,
    ])
  }

  func navigationWasBlocked() {
    logStore.emit([
      "source": "ios",
      "level": "WARN",
      "category": "game.security",
      "event": "navigation_blocked",
      "outcome": "observed",
      "gameSessionId": session.sessionId,
    ])
  }

  // MARK: Lifecycle

  private func exit(reason: String, message: String?) {
    guard !exiting else { return }
    exiting = true
    logStore.emit([
      "source": "ios",
      "level": reason == "rendererGone" || reason == "launchFailed"
        ? "ERROR" : "INFO",
      "category": "game.host",
      "event": "game_host_finished",
      "outcome": reason == "rendererGone" || reason == "launchFailed"
        ? "failed" : "succeeded",
      "message": message ?? NSNull(),
      "gameSessionId": session.sessionId,
      "context": ["reason": reason, "packageId": session.packageId as Any? ?? NSNull()],
    ])
    _ = logStore.flush(timeout: 0.5)
    writeExitResult(reason: reason, message: message)
    cleanupWebView()
    onExit()
  }

  private func cleanupWebView() {
    guard !cleanedUp else { return }
    cleanedUp = true
    pendingReplacementDecision?(false)
    pendingGpNextImportId = nil
    pendingExport = nil
    activePicker = nil
    pendingGpNextSelection = nil
    clearSelection()
    DeepLinkInbox.shared.stopListening(self)
    nestDownloader?.cancel()
    fileTasks.destroy()
    sceneActivityObservers.forEach(NotificationCenter.default.removeObserver)
    sceneActivityObservers = []
    webView.configuration.userContentController.removeScriptMessageHandler(
      forName: ScriptMessageBridge.name,
      contentWorld: .page
    )
    scriptBridge.destroy()
    webView.stopLoading()
    webView.navigationDelegate = nil
    webView.removeFromSuperview()
  }

  private var exitResultURL: URL {
    session.appRoot.appendingPathComponent("game_exit_result.json")
  }

  private func recordExport(name: String) {
    exports = Array((exports + [["name": name, "at": Self.timestamp(Date())]]).suffix(16))
  }

  private static func timestamp(_ date: Date) -> String {
    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return formatter.string(from: date)
  }

  private func writeExitResult(reason: String, message: String?) {
    let json: [String: Any] = [
      "schemaVersion": 1,
      "sessionId": session.sessionId,
      "reason": reason,
      "packageId": session.packageId ?? NSNull(),
      "finishedAt": Self.timestamp(Date()),
      "message": message ?? NSNull(),
      "playedMs": Int((playedTime + (activeSince.map { Date().timeIntervalSince($0) } ?? 0)) * 1000),
      "exports": exports,
    ]
    if let data = try? JSONSerialization.data(
      withJSONObject: json,
      options: [.prettyPrinted]
    ) {
      try? data.write(to: exitResultURL, options: .atomic)
    }
  }

  private func buildDocumentStartScript() -> String {
    let config: [String: Any] = [
      "hostAbi": 1,
      "packageId": session.packageId ?? NSNull(),
      "platform": "ios",
      "touchWheelCssMultiplier": -4.5,
      "touchGestureMode": session.gestureMode.rawValue,
      "touchDiagnosticsEnabled": session.touchDiagnosticsEnabled,
      "origin": GameOrigin.value,
      "activationGeneration": session.activationGeneration,
      "hasGpNext": session.hasGpNext,
      "gpNextCompatible": session.gpNextCompatible,
      "gpNextVersion": session.gpNextVersion ?? NSNull(),
      "watermarkEnabled": session.watermarkEnabled,
      "autoCollectSunEnabled": session.autoCollectSunEnabled,
      "hapticEffectsEnabled": session.hapticEffectsEnabled,
      "detailedAudioDiagnosticsEnabled":
        session.detailedAudioDiagnosticsEnabled,
      "performanceOptimizationEnabled": session.performanceOptimizationEnabled,
      "renderScale": session.renderScale ?? NSNull(),
      "gestureHint": session.gestureHint ?? NSNull(),
      "gpNextBaseDirectory": session.gpNextRoot
        .deletingLastPathComponent().path,
    ]
    let configData = try! JSONSerialization.data(withJSONObject: config)
    var source = "window.__gardendlessHostConfig="
      + String(data: configData, encoding: .utf8)!
      + ";"
    var names = [
      "transport.js",
      "logging.js",
      "game_tip.js",
      "audio_lifecycle.js",
      "audio_diagnostic.js",
      "auto_sun.js",
      "touch_state_machine.js",
      "touch_input_adapter.js",
      "native_gestures.js",
      "gamepad.js",
      "pause_on_return.js",
      "haptic_effects.js",
      "render_scale.js",
      "performance_optimization.js",
      "export_download_patch.js",
      "gp_next_store.js",
      "electron_api.js",
      "github_levels.js",
      "music_pack_picker.js",
    ]
    names.append("watermark.js")
    names.append("gesture_hint.js")
    for name in names {
      guard let script = Self.loadFlutterAsset("assets/game_bridge/\(name)") else {
        preconditionFailure("Missing shared game bridge asset: \(name)")
      }
      source += "\n" + script
    }
    return source
  }

  private static func loadFlutterAsset(_ name: String) -> String? {
    let key = FlutterDartProject.lookupKey(forAsset: name)
    let bundles = [
      Bundle.main,
      Bundle.main.privateFrameworksURL
        .map { $0.appendingPathComponent("App.framework") }
        .flatMap(Bundle.init(url:)),
    ].compactMap { $0 }
    for bundle in bundles {
      if let url = bundle.url(forResource: key, withExtension: nil),
         let source = try? String(contentsOf: url, encoding: .utf8) {
        return source
      }
    }
    return nil
  }

  private func isAllowedRemoteURL(_ url: URL) -> Bool {
    guard url.scheme == "https",
          let host = url.host?.lowercased() else {
      return false
    }
    return session.allowedRemoteHosts.contains {
      host == $0 || host.hasSuffix(".\($0)")
    }
  }

  deinit {
    if webView != nil {
      cleanupWebView()
    }
  }
}

private final class NavigationPolicy: NSObject, WKNavigationDelegate {
  private let session: GameSession
  weak var owner: GameHostController?

  init(session: GameSession) {
    self.session = session
  }

  func webView(
    _ webView: WKWebView,
    decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    guard let url = navigationAction.request.url else {
      decisionHandler(.cancel)
      return
    }
    if url.scheme == GameOrigin.scheme, url.host == GameOrigin.host {
      decisionHandler(.allow)
      return
    }
    guard navigationAction.targetFrame?.isMainFrame != false,
          url.scheme == "https",
          isAllowedRemoteHost(url.host) else {
      owner?.navigationWasBlocked()
      decisionHandler(.cancel)
      return
    }
    UIApplication.shared.open(url)
    decisionHandler(.cancel)
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    owner?.rendererDidTerminate()
  }

  func webView(
    _ webView: WKWebView,
    didStartProvisionalNavigation navigation: WKNavigation!
  ) {
    owner?.navigationDidStart()
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    owner?.navigationDidFinish()
  }

  func webView(
    _ webView: WKWebView,
    didFailProvisionalNavigation navigation: WKNavigation!,
    withError error: Error
  ) {
    owner?.navigationDidFail(error)
  }

  private func isAllowedRemoteHost(_ host: String?) -> Bool {
    guard let host = host?.lowercased() else { return false }
    return session.allowedRemoteHosts.contains {
      host == $0 || host.hasSuffix(".\($0)")
    }
  }
}
