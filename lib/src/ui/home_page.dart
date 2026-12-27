import 'dart:async';
import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../app_controller.dart';
import '../constants.dart';
import '../l10n/app_strings.dart';
import '../logging/log_event_catalog.dart';
import '../models.dart';
import '../services/sensor_housing_service.dart';
import '../services/shortcut_service.dart';
import '../services/update_check_service.dart';
import 'launcher_actions.dart';
import 'pages/about_page.dart';
import 'pages/play_page.dart';
import 'pages/logs_page.dart';
import 'pages/onboarding_page.dart';
import 'pages/resources_page.dart';
import 'pages/settings_page.dart';
import 'theme/garden_theme.dart';
import 'widgets/announcement_dialog.dart';
import 'widgets/garden_widgets.dart';
import 'widgets/key_art_backdrop.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key, required this.controller, this.sensorHousing});

  final AppController controller;

  /// Overrides the platform sensor-housing tracker, mainly for tests.
  final SensorHousingService? sensorHousing;

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  LauncherDestination _destination = LauncherDestination.game;
  LauncherMessage? _lastMessage;
  bool _importDetailsExpanded = true;
  bool _announcementPopupScheduled = false;
  bool _onboardingScheduled = false;
  bool _incomingZipDialogScheduled = false;
  bool _shortcutScheduled = false;
  ImportPhase _lastImportPhase = ImportPhase.idle;
  int _iconTaps = 0;
  DateTime? _lastIconTap;

  /// Whether any of the home art is still on screen; the sidebar blurs only
  /// then, so scrolling the other pages never pays for the glass.
  bool _artVisible = true;

  AppController get _controller => widget.controller;

  late final SensorHousingService _sensorHousing =
      widget.sensorHousing ?? SensorHousingService();

  late final LauncherActions _actions = LauncherActions(
    navigate: _navigate,
    startGame: _startGame,
    importResources: _importResources,
    openUrl: _openExternalUrl,
    openRelease: (UpdateInfo update) => _openExternalUrl(update.releaseUrl),
    deferUpdate: _controller.deferUpdate,
    deferGameUpdate: _controller.deferGameUpdate,
    copyResourceRoot: _copyResourceRoot,
    exportLogs: _exportLogs,
    copySummary: _copySummary,
    copyLogEvent: _copyLogEvent,
    deleteLogHistory: _deleteLogHistory,
    toggleImportDetails: () =>
        setState(() => _importDetailsExpanded = !_importDetailsExpanded),
    openOnboarding: _openOnboarding,
  );

  @override
  void initState() {
    super.initState();
    _sensorHousing.addListener(_onSensorHousingChanged);
    if (widget.sensorHousing == null) unawaited(_sensorHousing.start());
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    SystemChrome.setPreferredOrientations([
      DeviceOrientation.landscapeLeft,
      DeviceOrientation.landscapeRight,
    ]);
    // Deferred so the first notification cannot land mid-build in the
    // theme AnimatedBuilder above this page.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_controller.checkForUpdates(silent: true));
    });
  }

  @override
  void dispose() {
    _sensorHousing.removeListener(_onSensorHousingChanged);
    if (widget.sensorHousing == null) _sensorHousing.dispose();
    super.dispose();
  }

  void _onSensorHousingChanged() => setState(() {});

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        _showMessageIfNeeded();
        _showOnboardingIfNeeded();
        _showNewAnnouncementIfNeeded();
        _showIncomingZipIfNeeded();
        _performShortcutIfNeeded();
        _syncImportDetails(_controller.importProgress.phase);
        return GardenMotionScope(
          reduceMotion: _controller.reduceMotion,
          child: Builder(builder: _buildScene),
        );
      },
    );
  }

  Widget _buildScene(BuildContext context) {
    final palette = context.garden;
    final loading = !_controller.initialized && _controller.busy;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: palette.isDark
          ? SystemUiOverlayStyle.light
          : SystemUiOverlayStyle.dark,
      child: Scaffold(
        backgroundColor: palette.background,
        body: loading
            ? const Center(child: ProgressRing(value: null, size: 28))
            : LayoutBuilder(
                builder: (context, constraints) {
                  final insets = _effectiveInsets(context);
                  final compact = _isCompact(
                    Size(
                      constraints.maxWidth,
                      constraints.maxHeight - insets.top,
                    ),
                  );
                  final camera = _leadingCornerCamera(
                    constraints.biggest,
                    insets.left,
                    compact,
                  );
                  return Stack(
                    children: [
                      // The art covers only the content area: the sidebar
                      // is opaque, so anything under it would be wasted.
                      // Full-bleed so the art continues under the frosted
                      // sidebar; it is framed for the area beside it.
                      Positioned.fill(
                        child: AnimatedOpacity(
                          opacity:
                              _destination == LauncherDestination.game ? 1 : 0,
                          duration: GardenMotionScope.reduced(context)
                              ? Duration.zero
                              : GardenMotion.panel,
                          curve: GardenMotion.easeOut,
                          onEnd: _onArtFaded,
                          child: KeyArtBackdrop(
                            key: const ValueKey('play-backdrop'),
                            contentLeft: _Sidebar.widthFor(
                              leftInset: insets.left,
                              compact: compact,
                              camera: camera,
                            ),
                          ),
                        ),
                      ),
                      SafeArea(
                        left: false,
                        right: false,
                        bottom: false,
                        child: LayoutBuilder(
                          builder: (context, constraints) =>
                              _buildWorkspace(context, constraints, camera),
                        ),
                      ),
                    ],
                  );
                },
              ),
      ),
    );
  }

  static bool _isCompact(Size size) => size.height < 470 || size.width < 760;

  // iOS reports the notch inset on both long edges; keep it only where the
  // sensor housing actually is.
  EdgeInsets _effectiveInsets(BuildContext context) => housingAwareInsets(
        MediaQuery.paddingOf(context),
        _sensorHousing.value,
      );

  /// A camera the display reserves in the top half of the leading edge, such
  /// as the iPhone Duo outer screen's corner camera. The rail then clears
  /// only that corner instead of giving up the whole safe-area width down
  /// the screen. A landscape notch or Dynamic Island crosses the middle of
  /// the edge and keeps the plain safe-area layout.
  Rect? _leadingCornerCamera(Size view, double leftInset, bool compact) {
    final rail = _Sidebar.railWidthFor(compact);
    Rect? camera;
    for (final region in _sensorHousing.reservedRegions) {
      if (region.left >= rail) continue;
      // Not a corner: an iPad also reports what the system draws over the
      // app, even a strip wider than the screen. Reaching past it would take
      // more width than the safe-area layout, which already clears it.
      if (region.right > leftInset + rail) continue;
      if (region.bottom >= view.height / 2) return null;
      camera = camera?.expandToInclude(region) ?? region;
    }
    return camera;
  }

  Widget _buildWorkspace(
    BuildContext context,
    BoxConstraints constraints,
    Rect? camera,
  ) {
    final compact = _isCompact(constraints.biggest);
    final padding = _effectiveInsets(context);
    final reduced = GardenMotionScope.reduced(context);
    final gutter = compact ? 20.0 : 32.0;
    // Pages scroll to the screen edge and end with this much space.
    final bottomInset = padding.bottom + (compact ? 12.0 : 20.0);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _Sidebar(
          controller: _controller,
          selected: _destination,
          compact: compact,
          leftInset: padding.left,
          camera: camera,
          topInset: padding.top,
          glass: _artVisible,
          onSelected: _navigate,
          onIconTap: _onIconTap,
        ),
        Expanded(
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              gutter,
              compact ? 14 : 24,
              padding.right + gutter,
              0,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _TopBar(
                  controller: _controller,
                  destination: _destination,
                  compact: compact,
                  onOpenAnnouncement: _openAnnouncement,
                ),
                SizedBox(height: compact ? 12 : 22),
                Expanded(
                  child: AnimatedSwitcher(
                    duration: reduced ? Duration.zero : GardenMotion.quick,
                    switchInCurve: GardenMotion.easeOut,
                    switchOutCurve: GardenMotion.easeOut,
                    layoutBuilder: (current, previous) => Stack(
                      fit: StackFit.expand,
                      children: [...previous, if (current != null) current],
                    ),
                    child: KeyedSubtree(
                      key: ValueKey(_destination),
                      child: _buildPage(compact, bottomInset),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildPage(bool compact, double bottomInset) {
    return switch (_destination) {
      LauncherDestination.game => Padding(
          padding: EdgeInsets.only(bottom: bottomInset),
          child: PlayPage(
            controller: _controller,
            actions: _actions,
            compact: compact,
          ),
        ),
      LauncherDestination.resources => ResourcesPage(
          controller: _controller,
          actions: _actions,
          compact: compact,
          bottomInset: bottomInset,
          detailsExpanded: _importDetailsExpanded,
        ),
      LauncherDestination.logs => Padding(
          padding: EdgeInsets.only(bottom: bottomInset),
          child: LogsPage(
            controller: _controller,
            actions: _actions,
            compact: compact,
          ),
        ),
      LauncherDestination.settings => SettingsPage(
          controller: _controller,
          actions: _actions,
          compact: compact,
          bottomInset: bottomInset,
        ),
      LauncherDestination.about => AboutPage(
          controller: _controller,
          actions: _actions,
          compact: compact,
          bottomInset: bottomInset,
        ),
    };
  }

  void _navigate(LauncherDestination destination) {
    if (destination == _destination) return;
    setState(() {
      _destination = destination;
      if (destination == LauncherDestination.game) _artVisible = true;
    });
    if (destination == LauncherDestination.logs) {
      _controller.markGameErrorsSeen();
      unawaited(_controller.refreshLogs());
    }
  }

  void _onArtFaded() {
    // With reduced motion the fade ends while this page is still building.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || _destination == LauncherDestination.game) return;
      setState(() => _artVisible = false);
    });
  }

  void _syncImportDetails(ImportPhase phase) {
    bool active(ImportPhase value) =>
        value != ImportPhase.idle &&
        value != ImportPhase.completed &&
        value != ImportPhase.failed;
    if (!active(_lastImportPhase) && active(phase)) {
      _importDetailsExpanded = true;
    }
    _lastImportPhase = phase;
  }

  /// Opens the welcome pages on the first launch without a game. A ZIP
  /// another app handed over or a home-screen shortcut goes first: that
  /// player already knows where they are going.
  void _showOnboardingIfNeeded() {
    if (_onboardingScheduled ||
        !_controller.shouldShowOnboarding ||
        _controller.busy ||
        _controller.isImporting ||
        _controller.incomingZipName != null ||
        _controller.pendingShortcut != null) {
      return;
    }
    _onboardingScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !(ModalRoute.of(context)?.isCurrent ?? true)) {
        _onboardingScheduled = false;
        return;
      }
      unawaited(_openOnboarding());
    });
  }

  Future<void> _openOnboarding() async {
    final exit = await showOnboarding(
      context,
      platform: _controller.gameHostPlatform,
      gestureMode: _controller.gestureMode,
      links: _controller.links,
      hasResource: _controller.hasCurrentResource,
      reduceMotion: _controller.reduceMotion,
      onOpenUrl: _openExternalUrl,
    );
    // Saved on close: a player the system ended mid-guide sees it again.
    await _controller.markOnboardingShown();
    if (!mounted) return;
    if (exit == OnboardingExit.finished && !_controller.hasCurrentResource) {
      _navigate(LauncherDestination.resources);
    }
  }

  /// Pops up an announcement the user has not seen yet, once per launch. A
  /// new player meets the welcome pages instead of release notes.
  void _showNewAnnouncementIfNeeded() {
    if (_announcementPopupScheduled ||
        _onboardingScheduled ||
        _controller.shouldShowOnboarding ||
        !_controller.initialized ||
        _controller.busy ||
        _controller.isImporting ||
        !_controller.hasUnseenAnnouncement) {
      return;
    }
    _announcementPopupScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !(ModalRoute.of(context)?.isCurrent ?? true)) {
        _announcementPopupScheduled = false;
        return;
      }
      unawaited(_openAnnouncement());
    });
  }

  /// Asks whether to import a ZIP another app opened or shared with the
  /// loader; an import or game launch already running waits for it.
  void _showIncomingZipIfNeeded() {
    if (_incomingZipDialogScheduled ||
        _controller.incomingZipName == null ||
        !_controller.initialized ||
        _controller.busy ||
        _controller.isImporting) {
      return;
    }
    _incomingZipDialogScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final name = _controller.incomingZipName;
      if (!mounted || name == null) {
        _incomingZipDialogScheduled = false;
        return;
      }
      final strings = context.strings;
      final hasResource = _controller.hasCurrentResource;
      final confirmed = await _confirm(
        title: hasResource
            ? strings.updateWithZipTitle(name)
            : strings.importZipTitle(name),
        message: hasResource
            ? '${strings.backUpSaveMessage}\n\n'
                '${strings.lastSaveExport(_controller.journal.lastSaveExportAt)}'
            : strings.importZipMessage,
        confirmLabel: strings.import,
      );
      _incomingZipDialogScheduled = false;
      if (!confirmed) {
        await _controller.discardIncomingZip();
        return;
      }
      _navigate(LauncherDestination.resources);
      await _controller.importIncomingZip(confirmDowngrade: _confirmDowngrade);
    });
  }

  void _performShortcutIfNeeded() {
    if (_shortcutScheduled ||
        _controller.pendingShortcut == null ||
        !_controller.initialized ||
        _controller.busy ||
        _controller.isImporting) {
      return;
    }
    _shortcutScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      _shortcutScheduled = false;
      final shortcut = _controller.takeShortcut();
      if (!mounted || shortcut == null) return;
      switch (shortcut) {
        case LauncherShortcut.startGame when _controller.canStartGame:
          _navigate(LauncherDestination.game);
          await _startGame();
        case LauncherShortcut.startGame:
          _navigate(LauncherDestination.resources);
        case LauncherShortcut.importResources:
          _navigate(LauncherDestination.resources);
          await _importResources();
      }
    });
  }

  Future<void> _importResources() async {
    if (_controller.hasCurrentResource) {
      final strings = context.strings;
      final choice = await showDialog<_UpdateChoice>(
        context: context,
        builder: (context) => AlertDialog(
          title: Text(strings.backUpSaveTitle),
          content: Text(
            '${strings.backUpSaveMessage}\n\n'
            '${strings.lastSaveExport(_controller.journal.lastSaveExportAt)}',
          ),
          actionsPadding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
          actions: [
            GardenButton(
              label: strings.cancel,
              compact: true,
              onPressed: () => Navigator.of(context).pop(),
            ),
            GardenButton(
              label: strings.exportSaveFirst,
              compact: true,
              icon: Icons.play_arrow_rounded,
              onPressed: () =>
                  Navigator.of(context).pop(_UpdateChoice.exportFirst),
            ),
            GardenButton(
              label: strings.continueImport,
              compact: true,
              tone: GardenButtonTone.primary,
              onPressed: () => Navigator.of(context).pop(_UpdateChoice.update),
            ),
          ],
        ),
      );
      switch (choice) {
        case null:
          return;
        case _UpdateChoice.exportFirst:
          await _startGame();
          return;
        case _UpdateChoice.update:
      }
    }
    await _controller.importResources(confirmDowngrade: _confirmDowngrade);
  }

  Future<bool> _confirmDowngrade(String current, String incoming) {
    final strings = context.strings;
    return _confirm(
      title: strings.downgradeTitle,
      message: strings.downgradeMessage(current, incoming),
      confirmLabel: strings.importAnyway,
      confirmTone: GardenButtonTone.danger,
    );
  }

  /// Seven quick taps on the launcher icon find or put away the tool shed;
  /// from the fourth tap a countdown shows how close it is.
  void _onIconTap() {
    final now = DateTime.now();
    final last = _lastIconTap;
    _lastIconTap = now;
    _iconTaps =
        last != null && now.difference(last) < const Duration(milliseconds: 800)
            ? _iconTaps + 1
            : 1;
    final strings = context.strings;
    if (_iconTaps >= 7) {
      _iconTaps = 0;
      final unlocked = !_controller.toolShedUnlocked;
      unawaited(_controller.setToolShedUnlocked(unlocked));
      _toast(unlocked ? strings.toolShedFound : strings.toolShedHidden);
      if (unlocked) _navigate(LauncherDestination.logs);
    } else if (_iconTaps >= 4) {
      _toast(strings.toolShedTapsLeft(7 - _iconTaps));
    }
  }

  Future<bool> _confirm({
    required String title,
    required String message,
    required String confirmLabel,
    GardenButtonTone confirmTone = GardenButtonTone.primary,
    IconData? confirmIcon,
  }) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(message),
        actionsPadding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        actions: [
          GardenButton(
            label: context.strings.cancel,
            compact: true,
            onPressed: () => Navigator.of(context).pop(false),
          ),
          GardenButton(
            label: confirmLabel,
            compact: true,
            tone: confirmTone,
            icon: confirmIcon,
            onPressed: () => Navigator.of(context).pop(true),
          ),
        ],
      ),
    );
    return confirmed == true;
  }

  Future<void> _openAnnouncement() async {
    unawaited(_controller.markAnnouncementSeen());
    await showAnnouncementDialog(
      context,
      announcement: _controller.announcement,
      launcherLinks: _controller.links,
      openUrl: _openExternalUrl,
    );
  }

  void _showMessageIfNeeded() {
    final message = _controller.message;
    if (message == null || message == _lastMessage) return;
    _lastMessage = message;
    final phase = _controller.importProgress.phase;
    if (phase == ImportPhase.completed || phase == ImportPhase.failed) return;
    WidgetsBinding.instance.addPostFrameCallback(
      (_) => _toast(message.text, code: message.code),
    );
  }

  /// Shows [message]; an error [code] adds that error's fix hint below it.
  void _toast(String message, {String? code}) {
    if (!mounted) return;
    final hint = userErrorCatalog[code]?.action.of(context.strings);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          duration: Duration(seconds: hint == null ? 4 : 8),
          content: hint == null
              ? Text(message)
              : Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(message),
                    const SizedBox(height: 4),
                    Text(
                      hint,
                      style: const TextStyle(
                        color: Colors.white70,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w400,
                      ),
                    ),
                  ],
                ),
        ),
      );
  }

  Future<void> _openExternalUrl(String url) async {
    await const MethodChannel(
      'io.github.dey410.gardendlessloader/external_browser',
    ).invokeMethod<void>('open', <String, Object?>{'url': url});
  }

  Future<void> _startGame() async {
    final strings = context.strings;
    try {
      await _controller.startGame();
    } on PlatformException catch (error) {
      final message = _controller.launchFailureMessage(error);
      _toast(message.text, code: message.code);
    } catch (error) {
      _toast(
        strings.cannotStartGame('$error'),
        code: 'game_host_launch_failed',
      );
    }
  }

  Future<void> _copyResourceRoot() async {
    final strings = context.strings;
    await Clipboard.setData(ClipboardData(text: _controller.userVisibleRoot));
    _toast(strings.resourceRootCopied);
  }

  Future<void> _exportLogs() async {
    final strings = context.strings;
    try {
      await _controller.exportLogs();
    } catch (error) {
      _toast(strings.cannotExportLogs('$error'));
    }
  }

  Future<void> _copySummary() async {
    final strings = context.strings;
    try {
      await Clipboard.setData(
        ClipboardData(text: await _controller.buildDiagnosticSummary()),
      );
      _toast(strings.summaryCopied);
    } catch (error) {
      _toast(strings.cannotCopySummary('$error'));
    }
  }

  Future<void> _copyLogEvent(Map<String, Object?> event) async {
    final strings = context.strings;
    await Clipboard.setData(
      ClipboardData(text: const JsonEncoder.withIndent('  ').convert(event)),
    );
    _toast(strings.logEventCopied);
  }

  Future<void> _deleteLogHistory() async {
    final strings = context.strings;
    final confirmed = await _confirm(
      title: strings.deleteLogHistoryTitle,
      message: strings.deleteLogHistoryMessage,
      confirmLabel: strings.delete,
      confirmTone: GardenButtonTone.danger,
      confirmIcon: Icons.delete_outline_rounded,
    );
    if (!confirmed) return;
    await _controller.deleteLogHistory();
  }
}

class _Sidebar extends StatelessWidget {
  const _Sidebar({
    required this.controller,
    required this.selected,
    required this.compact,
    required this.leftInset,
    required this.glass,
    required this.onSelected,
    required this.onIconTap,
    this.camera,
    this.topInset = 0,
  });

  final AppController controller;
  final LauncherDestination selected;
  final bool compact;
  final double leftInset;

  /// Blurs what lies underneath; off where that is only a plain colour.
  final bool glass;
  final ValueChanged<LauncherDestination> onSelected;
  final VoidCallback onIconTap;

  /// A corner camera on the leading edge, in view coordinates; the rail
  /// starts at the screen edge, reaches past the camera and begins below it.
  final Rect? camera;

  /// The top safe-area inset already above the rail.
  final double topInset;

  static double railWidthFor(bool compact) => compact ? 76 : 92;

  static double widthFor({
    required double leftInset,
    required bool compact,
    Rect? camera,
  }) {
    final rail = railWidthFor(compact);
    if (camera == null) return leftInset + rail;
    return math.max(rail, camera.right);
  }

  static const double _sidePadding = 8;
  static const double _itemSpacing = 4;
  static const double _minItemHeight = 44;
  static const double _tightGap = 8;

  /// The gap under the app icon and the tab height for the [height] below
  /// the icon. A short screen (a phone with its status bar showing, a split
  /// window) first shrinks the gap and every tab a little, so all of them
  /// stay visible; only below [_minItemHeight] does the list scroll.
  ({double gap, double itemHeight}) _fit(double height) {
    final gap = compact ? 16.0 : 28.0;
    final natural = compact ? 52.0 : 60.0;
    final count = LauncherDestination.values.length;
    if (!height.isFinite || height >= gap + count * (natural + _itemSpacing)) {
      return (gap: gap, itemHeight: natural);
    }
    final fitted = (height - _tightGap) / count - _itemSpacing;
    return (
      gap: _tightGap,
      itemHeight: fitted.clamp(_minItemHeight, natural).toDouble(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final palette = context.garden;
    final badge = controller.launcherTheme.badge;
    // Frosted glass: the home art flows underneath instead of stopping at a
    // hard edge; elsewhere it reads as a plain tinted panel.
    return ClipRect(
      key: const ValueKey('launcher-navigation-rail'),
      child: BackdropFilter(
        enabled: glass,
        filter: ui.ImageFilter.blur(sigmaX: 28, sigmaY: 28),
        child: Container(
          width:
              widthFor(leftInset: leftInset, compact: compact, camera: camera),
          padding: EdgeInsets.fromLTRB(
            (camera == null ? leftInset : 0) + _sidePadding,
            (compact ? 14 : 24) +
                (camera == null ? 0 : math.max(0.0, camera!.bottom - topInset)),
            _sidePadding,
            compact ? 12 : 20,
          ),
          decoration: BoxDecoration(
            color:
                palette.surface.withValues(alpha: palette.isDark ? 0.42 : 0.5),
            border: Border(
              right: BorderSide(color: palette.border.withValues(alpha: 0.25)),
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Pressable(
                  key: const ValueKey('launcher-icon'),
                  onTap: onIconTap,
                  scale: 0.9,
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(compact ? 9 : 11),
                        child: Image.asset(
                          appIconAsset,
                          width: compact ? 36 : 42,
                          height: compact ? 36 : 42,
                          cacheWidth: 128,
                          semanticLabel: 'GardendlessLoader',
                        ),
                      ),
                      if (badge != null)
                        Positioned(
                          key: const ValueKey('seasonal-badge'),
                          right: -7,
                          bottom: -7,
                          child: Text(
                            badge,
                            style: const TextStyle(fontSize: 16, height: 1),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
              Expanded(
                child: LayoutBuilder(
                  builder: (context, box) {
                    final fit = _fit(box.maxHeight);
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        SizedBox(height: fit.gap),
                        // Scrolls only when even the shortest tabs do not fit.
                        Expanded(
                          child: SingleChildScrollView(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                for (final destination
                                    in LauncherDestination.values)
                                  Padding(
                                    padding: const EdgeInsets.only(
                                      bottom: _itemSpacing,
                                    ),
                                    child: _SidebarItem(
                                      destination: destination,
                                      selected: destination == selected,
                                      compact: compact,
                                      height: fit.itemHeight,
                                      badge: _badgeFor(destination),
                                      onTap: () => onSelected(destination),
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget? _badgeFor(LauncherDestination destination) {
    switch (destination) {
      case LauncherDestination.resources:
        if (controller.isImporting) {
          return ProgressRing(
            key: const ValueKey('resource-nav-progress'),
            value: controller.importProgress.value,
            size: 12,
            stroke: 2,
          );
        }
        if (controller.availableGameUpdate != null) {
          return const _Dot(key: ValueKey('game-update-dot'));
        }
        return null;
      case LauncherDestination.settings:
        return controller.availableUpdate == null
            ? null
            : const _Dot(key: ValueKey('app-update-dot'));
      case LauncherDestination.logs:
        return controller.hasUnseenGameErrors
            ? const _Dot(key: ValueKey('game-errors-dot'))
            : null;
      case LauncherDestination.game:
      case LauncherDestination.about:
        return null;
    }
  }
}

class _SidebarItem extends StatelessWidget {
  const _SidebarItem({
    required this.destination,
    required this.selected,
    required this.compact,
    required this.height,
    required this.onTap,
    this.badge,
  });

  final LauncherDestination destination;
  final bool selected;
  final bool compact;
  final double height;
  final VoidCallback onTap;
  final Widget? badge;

  @override
  Widget build(BuildContext context) {
    final palette = context.garden;
    return Semantics(
      selected: selected,
      child: Pressable(
        key: ValueKey('nav-${destination.name}'),
        onTap: onTap,
        semanticLabel: destination.label(context.strings),
        scale: 0.95,
        child: Container(
          height: height,
          decoration: BoxDecoration(
            // Opaque, so it stays readable over the home art.
            color: selected
                ? Color.alphaBlend(
                    palette.accent.withValues(
                      alpha: palette.isDark ? 0.18 : 0.13,
                    ),
                    palette.surface,
                  )
                : Colors.transparent,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Stack(
            alignment: Alignment.center,
            children: [
              Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    selected ? destination.selectedIcon : destination.icon,
                    size: 21,
                    color: selected ? palette.accent : palette.inkMuted,
                  ),
                  const SizedBox(height: 4),
                  // One line, shrunk to fit: "Resources" is wider than the
                  // compact rail.
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: FittedBox(
                      fit: BoxFit.scaleDown,
                      child: Text(
                        destination.label(context.strings),
                        maxLines: 1,
                        style: TextStyle(
                          color: selected ? palette.ink : palette.inkMuted,
                          fontSize: compact ? 11 : 11.5,
                          fontWeight:
                              selected ? FontWeight.w600 : FontWeight.w500,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              if (badge != null)
                Positioned(top: 8, right: compact ? 7 : 14, child: badge!),
            ],
          ),
        ),
      ),
    );
  }
}

enum _UpdateChoice { exportFirst, update }

class _Dot extends StatelessWidget {
  const _Dot({super.key});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 8,
      height: 8,
      decoration: BoxDecoration(
        color: context.garden.accent,
        shape: BoxShape.circle,
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  const _TopBar({
    required this.controller,
    required this.destination,
    required this.compact,
    required this.onOpenAnnouncement,
  });

  final AppController controller;
  final LauncherDestination destination;
  final bool compact;
  final VoidCallback onOpenAnnouncement;

  @override
  Widget build(BuildContext context) {
    final palette = context.garden;
    final strings = context.strings;
    final checking = controller.updateCheckInProgress;
    // The home page names the game itself, over the art.
    final onArt = destination == LauncherDestination.game;
    return SizedBox(
      height: 40,
      child: LayoutBuilder(
        builder: (context, constraints) => Row(
          children: [
            Expanded(
              child: onArt
                  ? const SizedBox.shrink()
                  : Text(
                      destination.label(strings),
                      key: const ValueKey('page-title'),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: GardenType.title(
                        compact ? 24 : 28,
                        color: palette.ink,
                      ),
                    ),
            ),
            // The game version lives on the home and resources pages; the
            // top bar only carries the loader's own version, in the button
            // that checks for a newer one.
            _TopBarButton(
              key: const ValueKey('check-updates-button'),
              tooltip: checking ? strings.checking : strings.checkForUpdates,
              onTap: checking ? null : () => controller.checkForUpdates(),
              label: constraints.maxWidth >= 520
                  ? strings.loaderVersion(controller.currentAppVersion)
                  : null,
              icon: checking
                  ? const ProgressRing(value: null, size: 16, stroke: 2)
                  : Icon(
                      Icons.refresh_rounded,
                      size: 18,
                      color: palette.inkMuted,
                    ),
            ),
            const SizedBox(width: 8),
            Stack(
              clipBehavior: Clip.none,
              children: [
                _TopBarButton(
                  key: const ValueKey('announcement-button'),
                  tooltip: strings.announcement,
                  onTap: onOpenAnnouncement,
                  icon: Icon(
                    Icons.campaign_outlined,
                    size: 20,
                    color: palette.inkMuted,
                  ),
                ),
                if (controller.hasUnseenAnnouncement)
                  const Positioned(
                    top: 6,
                    right: 6,
                    child: _Dot(key: ValueKey('announcement-dot')),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// A top bar control on its own plate, so it reads the same over the home
/// art as on a plain page.
class _TopBarButton extends StatelessWidget {
  const _TopBarButton({
    super.key,
    required this.tooltip,
    required this.onTap,
    required this.icon,
    this.label,
  });

  final String tooltip;
  final VoidCallback? onTap;
  final Widget icon;
  final String? label;

  @override
  Widget build(BuildContext context) {
    final palette = context.garden;
    final label = this.label;
    return Pressable(
      onTap: onTap,
      tooltip: tooltip,
      semanticLabel: tooltip,
      scale: 0.95,
      child: Container(
        height: 40,
        constraints: const BoxConstraints(minWidth: 40),
        padding: EdgeInsets.symmetric(horizontal: label == null ? 0 : 12),
        decoration: BoxDecoration(
          color: palette.surface.withValues(alpha: 0.88),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: palette.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            if (label != null) ...[
              Text(
                label,
                key: const ValueKey('app-version-pill'),
                style: TextStyle(
                  color: palette.inkMuted,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(width: 8),
            ],
            icon,
          ],
        ),
      ),
    );
  }
}
