import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';
import '../services/realtime_service.dart';
import 'caelum_logo.dart';

class StaffAppBar extends StatelessWidget {
  const StaffAppBar({super.key, required this.status, this.trailing});

  final RealtimeStatus status;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        color: AppColors.primary,
        border: Border(bottom: BorderSide(color: AppColors.secondary)),
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          child: Row(
            children: [
              const CaelumLogo(width: 28, letterColor: AppColors.onPrimary),
              const SizedBox(width: 8),
              Text(
                'CAELUM',
                style: AppTextStyles.headlineMd.copyWith(
                  fontFamily: 'Playfair',
                  color: AppColors.onPrimary,
                  letterSpacing: 3.6,
                ),
              ),
              const Spacer(),
              trailing ?? RealtimeStatusPill(status: status),
            ],
          ),
        ),
      ),
    );
  }
}

class RealtimeStatusPill extends StatelessWidget {
  const RealtimeStatusPill({super.key, required this.status});

  final RealtimeStatus status;

  @override
  Widget build(BuildContext context) {
    final Color dotColor;
    final String label;
    switch (status) {
      case RealtimeStatus.connected:
        dotColor = AppColors.accent;
        label = 'Live';
      case RealtimeStatus.connecting:
        dotColor = AppColors.surface;
        label = 'Syncing';
      case RealtimeStatus.reconnecting:
        dotColor = AppColors.accent;
        label = 'Reconnecting';
      case RealtimeStatus.disconnected:
        dotColor = AppColors.outlineVariant;
        label = 'Offline';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: AppColors.secondary,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            label,
            style: AppTextStyles.labelSm.copyWith(color: AppColors.onSecondary),
          ),
        ],
      ),
    );
  }
}
