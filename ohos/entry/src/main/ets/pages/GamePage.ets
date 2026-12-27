import common from '@ohos.app.ability.common';
import fs from '@ohos.file.fs';
import picker from '@ohos.file.picker';
import { util } from '@kit.ArkTS';
import { webview } from '@kit.ArkWeb';
import { ExportRecord, GameBridge } from '../game/GameBridge';
import { NativeGameResourceHandler } from '../game/NativeGameResourceHandler';
import { GameSession } from '../game/GameSession';
import { NestImportDownloader } from '../game/NestImportDownloader';
import { appLogStore, AppLogContext, AppLogEvent } from '../logging/AppLogStore';
import { withDocumentPickerOrientation } from '../picker/DocumentPickerOrientation';

let storage = LocalStorage.getShared();

@Entry(storage)
@Component
struct GamePage {
  @LocalStorageLink('gameSession') sessionJson: string = '';
  private readonly context: common.UIAbilityContext = getContext(this) as common.UIAbilityContext;
  private readonly controller: webview.WebviewController = new webview.WebviewController();
  private session: GameSession | null = null;
  private resourceHandler: NativeGameResourceHandler | null = null;
  private bridge: GameBridge | null = null;
  private documentStartScripts: Array<ScriptItem> = [];
  private exiting: boolean = false;
  // Foreground play time; shownAt is the clock while the page shows, else 0.
  private playedMs: number = 0;
  private shownAt: number = 0;
  // Exit result writes run in order: the provisional one written while the
  // page is hidden must never land after its removal or the final result.
  private exitRecord: Promise<void> = Promise.resolve();
  @State private viewportWidth: string = '100%';
  @State private viewportHeight: string = '100%';
  @State private viewportScaleX: number = 1;
  @State private viewportScaleY: number = 1;

  aboutToAppear(): void {
    try {
      this.session = new GameSession(this.sessionJson);
      const createdEvent: AppLogEvent = {
        source: 'ohos', level: 'INFO', category: 'game.host',
        event: 'game_host_created', outcome: 'succeeded',
        gameSessionId: this.session.sessionId,
      };
      appLogStore.emit(createdEvent);
      this.resourceHandler = new NativeGameResourceHandler(this.session);
      this.bridge = new GameBridge(this.controller, this.context, this.session, (): void => {
        this.returnToLauncher('userReturned', null);
      }, this.session.hasGpNext && this.session.gpNextCompatible
        ? new NestImportDownloader(`${this.context.cacheDir}/nest-import`) : null);
      this.documentStartScripts = [{
        script: this.buildDocumentStartScript(this.session),
        scriptRules: [GameSession.ORIGIN],
      }];
    } catch (error) {
      const launchError = error as Error;
      const failureContext: AppLogContext = { stage: 'game_page_about_to_appear' };
      const failureEvent: AppLogEvent = {
        source: 'ohos',
        level: 'ERROR',
        category: 'game.host',
        event: 'game_page_initialization_failed',
        outcome: 'failed',
        code: 'game_page_initialization_failed',
        message: launchError.message,
        context: failureContext,
      };
      appLogStore.emit(failureEvent);
      this.writeLaunchFailure(launchError.message);
    }
  }

  aboutToDisappear(): void {
    this.bridge?.destroy();
    this.resourceHandler?.destroy();
    try {
      this.controller.deleteJavaScriptRegister('gardendlessNative');
    } catch (_error) {
    }
  }

  build() {
    Stack() {
      Web({ src: '', controller: this.controller })
        .width(this.viewportWidth)
        .height(this.viewportHeight)
        .scale({ x: this.viewportScaleX, y: this.viewportScaleY })
        .backgroundColor(Color.Black)
        .javaScriptAccess(true)
        .domStorageAccess(true)
        .fileAccess(false)
        .runJavaScriptOnDocumentStart(this.documentStartScripts)
        .onControllerAttached((): void => {
          const session = this.session;
          const bridge = this.bridge;
          const resourceHandler = this.resourceHandler;
          if (session == null || bridge == null || resourceHandler == null) {
            this.returnToLauncher('launchFailed', 'Native GameHost session is unavailable');
            return;
          }
          try {
            resourceHandler.attach(this.controller);
            const permission =
              '{"javascriptProxyPermission":{"urlPermissionList":[{"scheme":"https",' +
              '"host":"gardendless.invalid","port":"","path":""}]}}';
            this.controller.registerJavaScriptProxy(
              bridge,
              'gardendlessNative',
              ['postMessage'],
              [],
              permission,
            );
            this.controller.loadUrl(session.entryUrl);
            const loadStartedEvent: AppLogEvent = {
              source: 'ohos', level: 'INFO', category: 'game.webview',
              event: 'webview_page_load_started', outcome: 'started',
              gameSessionId: session.sessionId,
            };
            appLogStore.emit(loadStartedEvent);
          } catch (error) {
            const loadFailedEvent: AppLogEvent = {
              source: 'ohos', level: 'ERROR', category: 'game.webview',
              event: 'webview_page_load_finished', outcome: 'failed',
              code: 'webview_page_load_failed', message: (error as Error).message,
              gameSessionId: session.sessionId,
            };
            appLogStore.emit(loadFailedEvent);
            this.returnToLauncher('launchFailed', (error as Error).message);
          }
        })
        .onOverrideUrlLoading((request: WebResourceRequest): boolean => {
          if (request == null) {
            return true;
          }
          const url = request.getRequestUrl();
          if (url === GameSession.ORIGIN || url.startsWith(`${GameSession.ORIGIN}/`)) {
            return false;
          }
          const external = request.isMainFrame() && this.session != null
            ? this.session.allowedRemoteUrl(url, ['https:'])
            : null;
          if (external != null) {
            this.context.startAbility({ action: 'ohos.want.action.viewData', uri: external })
              .catch((_error: Error): void => {});
          }
          if (this.session != null) {
            const navigationEvent: AppLogEvent = {
              source: 'ohos', level: 'WARN', category: 'game.security',
              event: 'navigation_blocked', outcome: 'observed',
              gameSessionId: this.session.sessionId,
            };
            appLogStore.emit(navigationEvent);
          }
          return true;
        })
        .onShowFileSelector((event): boolean => {
          if (event == null) {
            return true;
          }
          const options = new picker.DocumentSelectOptions();
          withDocumentPickerOrientation(
            this.context,
            (): Promise<string[]> => new picker.DocumentViewPicker().select(options),
          ).then((uris: string[]): void => {
            event.result.handleFileList(uris);
          }).catch((_error: Error): void => {
            event.result.handleFileList([]);
          });
          return true;
        })
        .onRenderExited((event): void => {
          const message = event == null
            ? 'ArkWeb renderer exited'
            : `ArkWeb renderer exited: ${event.renderExitReason}`;
          if (this.session != null) {
            const renderExitEvent: AppLogEvent = {
              source: 'ohos', level: 'ERROR', category: 'game.webview',
              event: 'webview_render_process_gone', outcome: 'failed',
              code: 'webview_render_process_gone', message: message,
              gameSessionId: this.session.sessionId,
            };
            appLogStore.emit(renderExitEvent);
          }
          this.returnToLauncher('rendererGone', message);
        });
    }
    .width('100%')
    .height('100%')
    .alignContent(Alignment.Center)
    .backgroundColor(Color.Black)
    .onAreaChange((_oldArea: Area, newArea: Area): void => {
      this.updateViewport(
        Number.parseFloat(newArea.width.toString()),
        Number.parseFloat(newArea.height.toString()),
      );
    });
  }

  // While hidden, a provisional exit result tells the launcher that a system
  // that ends the app ended it in the background, not during play.
  onPageShow(): void {
    this.shownAt = Date.now();
    const session = this.session;
    if (session != null && !this.exiting) {
      this.exitRecord = this.exitRecord.then((): Promise<void> =>
        fs.unlink(`${session.appRoot}/game_exit_result.json`).catch((_error: Error): void => {}));
    }
  }

  onPageHide(): void {
    if (this.shownAt !== 0) {
      this.playedMs += Date.now() - this.shownAt;
    }
    this.shownAt = 0;
    const session = this.session;
    if (session != null && !this.exiting) {
      const playedMs = this.playedMs;
      this.exitRecord = this.exitRecord.then((): Promise<void> => this.writeExitResult(
        session.appRoot, session.sessionId, 'systemTerminated', null, session.packageId, playedMs,
        this.bridge?.exports ?? []));
    }
  }

  onBackPress(): boolean {
    this.returnToLauncher('userReturned', null);
    return true;
  }

  private updateViewport(width: number, height: number): void {
    if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
      return;
    }
    const screenFit = this.session?.screenFit ?? 'balanced';
    // Show all keeps the whole 17:9 picture; the other fits allow 16:10–17:9.
    const maximumAspectRatio = 17 / 9;
    const minimumAspectRatio = screenFit === 'showAll' ? maximumAspectRatio : 16 / 10;
    const aspectRatio = width / height;
    let viewportWidth = width;
    let viewportHeight = height;
    if (aspectRatio > maximumAspectRatio) {
      viewportWidth = Math.floor(height * maximumAspectRatio);
    } else if (aspectRatio < minimumAspectRatio) {
      viewportHeight = Math.floor(width / minimumAspectRatio);
    }
    this.viewportWidth = `${viewportWidth}vp`;
    this.viewportHeight = `${viewportHeight}vp`;
    // The page keeps the balanced viewport; scaling around the centre
    // stretches it over the whole window.
    if (screenFit === 'stretch') {
      this.viewportScaleX = width / viewportWidth;
      this.viewportScaleY = height / viewportHeight;
    }
  }

  private buildDocumentStartScript(session: GameSession): string {
    const config = JSON.stringify({
      hostAbi: 1,
      packageId: session.packageId,
      platform: 'ohos',
      touchWheelCssMultiplier: -4.5,
      touchGestureMode: session.gestureMode,
      touchDiagnosticsEnabled: session.touchDiagnosticsEnabled,
      origin: GameSession.ORIGIN,
      activationGeneration: session.activationGeneration,
      hasGpNext: session.hasGpNext,
      gpNextCompatible: session.gpNextCompatible,
      gpNextVersion: session.gpNextVersion,
      watermarkEnabled: session.watermarkEnabled,
      autoCollectSunEnabled: session.autoCollectSunEnabled,
      hapticEffectsEnabled: session.hapticEffectsEnabled,
      detailedAudioDiagnosticsEnabled: session.detailedAudioDiagnosticsEnabled,
      performanceOptimizationEnabled: session.performanceOptimizationEnabled,
      renderScale: session.renderScale,
      gestureHint: session.gestureHint,
      gpNextBaseDirectory: this.gpNextBaseDirectory(session),
    });
    const names: string[] = [
      'transport.js',
      'logging.js',
      'game_tip.js',
      'audio_diagnostic.js',
      'auto_sun.js',
      'touch_state_machine.js',
      'touch_input_adapter.js',
      'native_gestures.js',
      'gamepad.js',
      'pause_on_return.js',
      'haptic_effects.js',
      'render_scale.js',
      'performance_optimization.js',
      'export_download_patch.js',
      'gp_next_store.js',
      'electron_api.js',
      'github_levels.js',
      'music_pack_picker.js',
    ];
    names.push('watermark.js');
    names.push('gesture_hint.js');
    let source = `window.__gardendlessHostConfig=${config};`;
    for (const name of names) {
      const bytes = this.context.resourceManager.getRawFileContentSync(
        `flutter_assets/assets/game_bridge/${name}`,
      );
      source += `\n${util.TextDecoder.create('utf-8').decodeToString(bytes)}`;
    }
    return source;
  }

  private gpNextBaseDirectory(session: GameSession): string {
    const separator = session.gpNextRoot.lastIndexOf('/');
    return separator > 0 ? session.gpNextRoot.substring(0, separator) : session.appRoot;
  }

  private writeLaunchFailure(message: string): void {
    let exitResult: Promise<void> = Promise.resolve();
    try {
      const raw = JSON.parse(this.sessionJson) as Record<string, Object>;
      const root = raw['resourceRoot'] as string;
      const sessionId = raw['sessionId'] as string;
      const slash = root.lastIndexOf('/');
      if (slash > 0) {
        exitResult = this.writeExitResult(root.substring(0, slash), sessionId, 'launchFailed', message);
      }
    } catch (_error) {
    }
    Promise.all([exitResult, appLogStore.flush()]).finally((): void => this.startLauncher());
  }

  private returnToLauncher(reason: string, message: string | null): void {
    if (this.exiting) {
      return;
    }
    this.exiting = true;
    let exitResult: Promise<void> = Promise.resolve();
    const session = this.session;
    if (session != null) {
      const context: AppLogContext = { reason: reason, packageId: session.packageId };
      const finishedEvent: AppLogEvent = {
        source: 'ohos',
        level: reason === 'rendererGone' || reason === 'launchFailed' ? 'ERROR' : 'INFO',
        category: 'game.host', event: 'game_host_finished',
        outcome: reason === 'rendererGone' || reason === 'launchFailed' ? 'failed' : 'succeeded',
        gameSessionId: session.sessionId,
        context: context,
      };
      if (message != null) finishedEvent.message = message;
      appLogStore.emit(finishedEvent);
      const playedMs = this.playedMs + (this.shownAt !== 0 ? Date.now() - this.shownAt : 0);
      const exports = this.bridge?.exports ?? [];
      exitResult = this.exitRecord.then((): Promise<void> => this.writeExitResult(
        session.appRoot, session.sessionId, reason, message, session.packageId, playedMs, exports));
    }
    this.bridge?.destroy();
    Promise.all([exitResult, appLogStore.flush()]).finally((): void => this.startLauncher());
  }

  private async writeExitResult(
    appRoot: string,
    sessionId: string,
    reason: string,
    message: string | null,
    packageId: string = 'unknown',
    playedMs: number = 0,
    exports: ExportRecord[] = [],
  ): Promise<void> {
    const output = `${appRoot}/game_exit_result.json`;
    const temporary = `${output}.tmp`;
    const value = JSON.stringify({
      schemaVersion: 1,
      packageId: packageId,
      sessionId: sessionId,
      reason: reason,
      finishedAt: new Date().toISOString(),
      message: message,
      playedMs: Math.round(playedMs),
      exports: exports,
    }, null, 2);
    try {
      await this.writeTextFile(temporary, `${value}\n`);
      await fs.rename(temporary, output);
    } catch (_error) {
    }
  }

  private async writeTextFile(path: string, value: string): Promise<void> {
    let file: fs.File | null = null;
    try {
      file = await fs.open(
        path,
        fs.OpenMode.CREATE | fs.OpenMode.READ_WRITE | fs.OpenMode.TRUNC | fs.OpenMode.NOFOLLOW,
      );
      const count = await fs.write(file.fd, value);
      if (count !== new util.TextEncoder().encodeInto(value).byteLength) throw new Error('Exit record write was incomplete');
      await fs.fsync(file.fd);
    } finally {
      if (file != null) {
        await fs.close(file.fd);
      }
    }
  }

  private startLauncher(): void {
    this.context.startAbility({
      bundleName: 'io.github.dey410.gardendlessloader',
      abilityName: 'EntryAbility',
    }).finally((): void => {
      this.context.terminateSelf();
    });
  }
}
