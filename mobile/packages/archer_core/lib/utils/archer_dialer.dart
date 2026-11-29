import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../widgets/archer_ux_components.dart';

class ArcherDialer {
  /// Launches the native phone dialer for [phone], showing an error toast if unavailable.
  static Future<void> call(BuildContext context, String? phone) async {
    final raw = (phone ?? '').trim();
    if (raw.isEmpty) {
      if (context.mounted) {
        ArcherToast.show(
          context,
          message: 'No phone number is available for this contact.',
          icon: Icons.phone_disabled_rounded,
          isError: true,
        );
      }
      return;
    }

    final sanitized = raw.replaceAll(RegExp(r'[^0-9+]'), '');
    final uri = Uri(scheme: 'tel', path: sanitized.isNotEmpty ? sanitized : raw);
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && context.mounted) {
        ArcherToast.show(
          context,
          message: 'Unable to open phone dialer for $raw.',
          icon: Icons.phone_disabled_rounded,
          isError: true,
        );
      }
    } catch (_) {
      if (context.mounted) {
        ArcherToast.show(
          context,
          message: 'Unable to open phone dialer for $raw.',
          icon: Icons.phone_disabled_rounded,
          isError: true,
        );
      }
    }
  }
}
