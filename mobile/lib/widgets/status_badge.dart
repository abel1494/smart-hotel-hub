import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';

enum StatusBadgeTone { dark, outline, accent, success, error, warning }

class StatusBadge extends StatelessWidget {
  const StatusBadge({
    super.key,
    required this.label,
    this.tone = StatusBadgeTone.dark,
    this.icon,
  });

  final String label;
  final StatusBadgeTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    late final Color background;
    late final Color foreground;
    Color? border;

    switch (tone) {
      case StatusBadgeTone.dark:
        background = AppColors.secondary;
        foreground = AppColors.onSecondary;
      case StatusBadgeTone.outline:
        background = AppColors.surfaceContainerLow;
        foreground = AppColors.secondary;
        border = AppColors.secondary;
      case StatusBadgeTone.accent:
        background = AppColors.accent;
        foreground = AppColors.onSurface;
      case StatusBadgeTone.success:
        background = AppColors.successContainer;
        foreground = AppColors.onSuccessContainer;
      case StatusBadgeTone.error:
        background = AppColors.errorContainer;
        foreground = AppColors.onErrorContainer;
      case StatusBadgeTone.warning:
        background = AppColors.warningContainer;
        foreground = AppColors.onWarningContainer;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(999),
        border: border == null ? null : Border.all(color: border),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 14, color: foreground),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              label,
              overflow: TextOverflow.ellipsis,
              style: AppTextStyles.labelSm.copyWith(color: foreground),
            ),
          ),
        ],
      ),
    );
  }
}
