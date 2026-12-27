import 'package:flutter/material.dart';

import '../../l10n/app_strings.dart';
import '../../models.dart';
import '../launcher_actions.dart';
import 'garden_widgets.dart';

/// Announcement links plus the loader's cloud drive and social links,
/// without showing the same site twice (announcement URLs may carry tracking
/// queries).
List<AnnouncementLink> announcementLinks(
  Announcement? announcement,
  AppStrings strings,
  LauncherLinks launcherLinks,
) {
  final links = announcement?.links ?? const <AnnouncementLink>[];
  final drive = launcherLinks.loaderCloudDrive;
  return <AnnouncementLink>[
    ...links,
    for (final link in [
      AnnouncementLink(label: strings.cloudDriveDownload(drive), url: drive),
      ...socialLinks(strings, launcherLinks),
    ])
      if (!links.any(
        (item) => Uri.tryParse(item.url)?.host == Uri.parse(link.url).host,
      ))
        link,
  ];
}

Future<void> showAnnouncementDialog(
  BuildContext context, {
  required Announcement? announcement,
  required LauncherLinks launcherLinks,
  required Future<void> Function(String url) openUrl,
}) {
  final strings = context.strings;
  final links = announcementLinks(announcement, strings, launcherLinks);
  return showDialog<void>(
    context: context,
    builder: (context) => AlertDialog(
      key: const ValueKey('announcement-dialog'),
      title: Text(announcement?.title ?? strings.announcement),
      content: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 560),
        child: SingleChildScrollView(
          child: ExcludeFocusTraversal(
            child: SelectableText(
              announcement?.message ?? strings.noAnnouncement,
            ),
          ),
        ),
      ),
      // The first link's icon lines up with the text above it.
      actionsPadding: const EdgeInsets.fromLTRB(10, 0, 20, 20),
      actions: [
        // One row, so many links wrap beside Close instead of stacking up
        // and squeezing the message.
        Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: Wrap(
                children: [
                  for (final link in links)
                    GardenButton(
                      label: link.label,
                      leading: linkIcon(link),
                      compact: true,
                      tone: GardenButtonTone.ghost,
                      onPressed: () => openUrl(link.url),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            GardenButton(
              label: strings.close,
              compact: true,
              onPressed: () => Navigator.of(context).pop(),
            ),
          ],
        ),
      ],
    ),
  );
}
