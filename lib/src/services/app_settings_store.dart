import 'dart:convert';
import 'dart:io';

import '../game_host/game_host.dart';

enum ThemePreference {
  system,
  light,
  dark;

  static ThemePreference fromName(Object? value) {
    return ThemePreference.values.firstWhere(
      (preference) => preference.name == value,
      orElse: () => ThemePreference.system,
    );
  }
}

enum LanguagePreference {
  system,
  chinese,
  english;

  static LanguagePreference fromName(Object? value) {
    return LanguagePreference.values.firstWhere(
      (preference) => preference.name == value,
      orElse: () => LanguagePreference.system,
    );
  }
}

/// A lower scale can reduce GPU memory use at the cost of sharpness.
enum RenderResolution {
  full(null),
  medium(0.75),
  low(0.5);

  const RenderResolution(this.scale);

  /// The requested canvas scale. Null leaves the game's default unchanged.
  final double? scale;

  /// The next lower resolution; null at the lowest.
  RenderResolution? get lower =>
      index + 1 < values.length ? values[index + 1] : null;

  static RenderResolution fromName(Object? value) {
    return RenderResolution.values.firstWhere(
      (resolution) => resolution.name == value,
      orElse: () => RenderResolution.full,
    );
  }
}

class AppSettings {
  const AppSettings({
    this.watermarkEnabled = true,
    this.quickLaunchEnabled = false,
    this.performanceOptimizationEnabled = true,
    this.renderResolution = RenderResolution.full,
    this.screenFit = ScreenFit.balanced,
    this.gestureMode = GestureMode.simulated,
    this.hapticEffectsEnabled = true,
    this.detailedAudioDiagnosticsEnabled = false,
    this.themePreference = ThemePreference.system,
    this.launcherTheme,
    this.reduceMotion = false,
    this.languagePreference = LanguagePreference.system,
    this.seenAnnouncementId,
    this.toolShedUnlocked = false,
    this.touchDiagnosticsEnabled = false,
    this.gestureHintShown = false,
    this.onboardingShown = false,
  });

  factory AppSettings.fromJson(Map<String, dynamic> json) {
    return AppSettings(
      watermarkEnabled: json['watermarkEnabled'] as bool? ?? true,
      quickLaunchEnabled: json['quickLaunchEnabled'] as bool? ?? false,
      performanceOptimizationEnabled:
          !json.containsKey('performanceOptimizationEnabled') ||
              json['performanceOptimizationEnabled'] == true,
      renderResolution: RenderResolution.fromName(json['renderResolution']),
      screenFit: ScreenFit.fromName(json['screenFit']),
      gestureMode: GestureMode.fromName(json['gestureMode']),
      hapticEffectsEnabled: json['hapticEffectsEnabled'] as bool? ?? true,
      detailedAudioDiagnosticsEnabled:
          json['detailedAudioDiagnosticsEnabled'] as bool? ?? false,
      themePreference: ThemePreference.fromName(json['themePreference']),
      launcherTheme: json['launcherTheme'] as String?,
      reduceMotion: json['reduceMotion'] as bool? ?? false,
      languagePreference:
          LanguagePreference.fromName(json['languagePreference']),
      seenAnnouncementId: json['seenAnnouncementId'] as String?,
      toolShedUnlocked: json['toolShedUnlocked'] as bool? ?? false,
      touchDiagnosticsEnabled:
          json['touchDiagnosticsEnabled'] as bool? ?? false,
      gestureHintShown: json['gestureHintShown'] as bool? ?? false,
      onboardingShown: json['onboardingShown'] as bool? ?? false,
    );
  }

  final bool watermarkEnabled;

  /// Opens the game directly on a cold start instead of the launcher.
  final bool quickLaunchEnabled;

  /// Player preference, retained even for an incompatible game package.
  final bool performanceOptimizationEnabled;
  final RenderResolution renderResolution;
  final ScreenFit screenFit;

  /// The experimental gesture setting; simulated by default.
  final GestureMode gestureMode;

  /// The device or controller vibrates with the game's big sound effects.
  final bool hapticEffectsEnabled;
  final bool detailedAudioDiagnosticsEnabled;
  final ThemePreference themePreference;

  /// Id of the launcher theme the player picked; null follows the game's
  /// festivals.
  final String? launcherTheme;
  final bool reduceMotion;
  final LanguagePreference languagePreference;

  /// Id of the last announcement shown to the user, so a new one pops up
  /// once and an old one never again.
  final String? seenAnnouncementId;

  /// The tool shed found by tapping the launcher icon seven times.
  final bool toolShedUnlocked;

  /// Records the touch trace on the next launch; only while the tool shed is
  /// unlocked.
  final bool touchDiagnosticsEnabled;

  /// The gesture hint shows over the game once, on the first launch.
  final bool gestureHintShown;

  /// The welcome pages have been shown; they open by themselves only once.
  final bool onboardingShown;

  static const _unchanged = Object();

  /// [launcherTheme] takes a theme id or null, which follows the festivals.
  AppSettings copyWith({
    bool? watermarkEnabled,
    bool? quickLaunchEnabled,
    bool? performanceOptimizationEnabled,
    RenderResolution? renderResolution,
    ScreenFit? screenFit,
    GestureMode? gestureMode,
    bool? hapticEffectsEnabled,
    bool? detailedAudioDiagnosticsEnabled,
    ThemePreference? themePreference,
    Object? launcherTheme = _unchanged,
    bool? reduceMotion,
    LanguagePreference? languagePreference,
    String? seenAnnouncementId,
    bool? toolShedUnlocked,
    bool? touchDiagnosticsEnabled,
    bool? gestureHintShown,
    bool? onboardingShown,
  }) {
    return AppSettings(
      watermarkEnabled: watermarkEnabled ?? this.watermarkEnabled,
      quickLaunchEnabled: quickLaunchEnabled ?? this.quickLaunchEnabled,
      performanceOptimizationEnabled:
          performanceOptimizationEnabled ?? this.performanceOptimizationEnabled,
      renderResolution: renderResolution ?? this.renderResolution,
      screenFit: screenFit ?? this.screenFit,
      gestureMode: gestureMode ?? this.gestureMode,
      hapticEffectsEnabled: hapticEffectsEnabled ?? this.hapticEffectsEnabled,
      detailedAudioDiagnosticsEnabled: detailedAudioDiagnosticsEnabled ??
          this.detailedAudioDiagnosticsEnabled,
      themePreference: themePreference ?? this.themePreference,
      launcherTheme: identical(launcherTheme, _unchanged)
          ? this.launcherTheme
          : launcherTheme as String?,
      reduceMotion: reduceMotion ?? this.reduceMotion,
      languagePreference: languagePreference ?? this.languagePreference,
      seenAnnouncementId: seenAnnouncementId ?? this.seenAnnouncementId,
      toolShedUnlocked: toolShedUnlocked ?? this.toolShedUnlocked,
      touchDiagnosticsEnabled:
          touchDiagnosticsEnabled ?? this.touchDiagnosticsEnabled,
      gestureHintShown: gestureHintShown ?? this.gestureHintShown,
      onboardingShown: onboardingShown ?? this.onboardingShown,
    );
  }

  Map<String, Object?> toJson() => <String, Object?>{
        'watermarkEnabled': watermarkEnabled,
        'quickLaunchEnabled': quickLaunchEnabled,
        'performanceOptimizationEnabled': performanceOptimizationEnabled,
        'renderResolution': renderResolution.name,
        'screenFit': screenFit.name,
        'gestureMode': gestureMode.name,
        'hapticEffectsEnabled': hapticEffectsEnabled,
        'detailedAudioDiagnosticsEnabled': detailedAudioDiagnosticsEnabled,
        'themePreference': themePreference.name,
        'launcherTheme': launcherTheme,
        'reduceMotion': reduceMotion,
        'languagePreference': languagePreference.name,
        'seenAnnouncementId': seenAnnouncementId,
        'toolShedUnlocked': toolShedUnlocked,
        'touchDiagnosticsEnabled': touchDiagnosticsEnabled,
        'gestureHintShown': gestureHintShown,
        'onboardingShown': onboardingShown,
      };
}

class AppSettingsStore {
  AppSettingsStore(this._file);

  final File _file;

  File get _temporaryFile => File('${_file.path}.tmp');

  Future<AppSettings> read() async {
    if (!await _file.exists()) {
      return const AppSettings();
    }

    try {
      final json = jsonDecode(await _file.readAsString());
      if (json is Map<String, dynamic>) {
        return AppSettings.fromJson(json);
      }
    } catch (_) {
      // Invalid or outdated settings fall back to the safe default.
    }
    return const AppSettings();
  }

  Future<void> write(AppSettings settings) async {
    await _file.parent.create(recursive: true);
    const encoder = JsonEncoder.withIndent('  ');
    await _temporaryFile.writeAsString(
      '${encoder.convert(settings.toJson())}\n',
      flush: true,
    );
    await _temporaryFile.rename(_file.path);
  }
}
