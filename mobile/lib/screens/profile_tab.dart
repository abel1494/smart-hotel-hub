import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/staff_session.dart';
import '../services/realtime_service.dart';
import '../state/app_state.dart';
import '../widgets/staff_app_bar.dart';

class ProfileTab extends StatelessWidget {
  const ProfileTab({super.key, required this.appState});

  final AppState appState;

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: appState,
      builder: (context, _) {
        final session = appState.session;
        if (session == null) return const SizedBox.shrink();
        final user = session.user;
        final onDuty = appState.onDuty;

        return Column(
          children: [
            StaffAppBar(status: appState.wsStatus),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _IdentityCard(user: user),
                    const SizedBox(height: 16),
                    _DutyCard(onDuty: onDuty, onChanged: appState.setOnDuty),
                    const SizedBox(height: 24),
                    const _SectionLabel('Access'),
                    const SizedBox(height: 8),
                    _InfoCard(
                      children: [
                        _InfoRow(
                          icon: Icons.assignment_outlined,
                          title: 'Task Inbox',
                          subtitle: _taskInboxDescription(user),
                          trailing: _taskInboxValue(user),
                        ),
                        const _CardDivider(),
                        _InfoRow(
                          icon: Icons.qr_code_scanner,
                          title: 'Facility QR Scanner',
                          subtitle: user.canVerifyQr
                              ? 'Verify guest facility passes at check-in.'
                              : 'Not assigned to your role.',
                          trailing: user.canVerifyQr
                              ? 'Enabled'
                              : 'Unavailable',
                          trailingColor: user.canVerifyQr
                              ? AppColors.success
                              : AppColors.onSurfaceVariant,
                        ),
                        const _CardDivider(),
                        _InfoRow(
                          icon: Icons.wifi_tethering,
                          title: 'Live Updates',
                          subtitle: _wsDescription(appState.wsStatus, onDuty),
                          trailing: _wsLabel(appState.wsStatus, onDuty),
                          trailingColor:
                              appState.wsStatus == RealtimeStatus.connected &&
                                  onDuty
                              ? AppColors.success
                              : AppColors.warning,
                        ),
                      ],
                    ),
                    const SizedBox(height: 24),
                    const _SectionLabel('Connection'),
                    const SizedBox(height: 8),
                    _InfoCard(
                      children: [
                        _InfoRow(
                          icon: Icons.dns_outlined,
                          title: 'Hotel Server',
                          subtitle: appState.config.apiBaseUrl,
                          monospaceSubtitle: true,
                        ),
                        const _CardDivider(),
                        _InfoRow(
                          icon: Icons.schedule_outlined,
                          title: 'Session',
                          subtitle: session.expiresAt == null
                              ? 'Active on this device'
                              : 'Valid until ${formatShortDateTime(session.expiresAt)}',
                        ),
                      ],
                    ),
                    const SizedBox(height: 28),
                    SizedBox(
                      height: 52,
                      child: OutlinedButton.icon(
                        key: const Key('signOutButton'),
                        onPressed: () => _confirmSignOut(context),
                        icon: const Icon(Icons.logout, size: 20),
                        label: Text(
                          'Sign Out',
                          style: AppTextStyles.label.copyWith(
                            color: AppColors.error,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppColors.error,
                          side: BorderSide(
                            color: AppColors.error.withValues(alpha: 0.45),
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Text(
                      'Caelum Urban Stay · Staff App 1.0.0',
                      textAlign: TextAlign.center,
                      style: AppTextStyles.labelSm.copyWith(
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: AppColors.surface,
        surfaceTintColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Text('Sign out of Caelum Staff?', style: AppTextStyles.headline),
        content: Text(
          'You will need your staff email and password to sign back in. Live task updates will stop until you return.',
          style: AppTextStyles.body.copyWith(color: AppColors.onSurfaceVariant),
        ),
        actions: [
          TextButton(
            key: const Key('cancelSignOutButton'),
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(
              'Cancel',
              style: AppTextStyles.label.copyWith(
                color: AppColors.onSurfaceVariant,
              ),
            ),
          ),
          TextButton(
            key: const Key('confirmSignOutButton'),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(
              'Sign Out',
              style: AppTextStyles.label.copyWith(
                color: AppColors.error,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await appState.logout();
    }
  }

  String _taskInboxDescription(StaffUser user) {
    if (user.isHousekeeping) {
      return 'Rooms ready for turnover and inspection.';
    }
    if (user.handlesOrders) {
      return 'Room service orders ready for delivery.';
    }
    return 'No mobile task inbox is assigned to this role.';
  }

  String _taskInboxValue(StaffUser user) {
    if (user.isHousekeeping) return 'Rooms';
    if (user.handlesOrders) return 'Orders';
    return 'Web Console';
  }

  String _wsLabel(RealtimeStatus status, bool onDuty) {
    if (!onDuty) return 'Paused';
    switch (status) {
      case RealtimeStatus.connected:
        return 'Connected';
      case RealtimeStatus.connecting:
        return 'Syncing';
      case RealtimeStatus.reconnecting:
        return 'Reconnecting';
      case RealtimeStatus.disconnected:
        return 'Offline';
    }
  }

  String _wsDescription(RealtimeStatus status, bool onDuty) {
    if (!onDuty) return 'Go on duty to resume live task updates.';
    switch (status) {
      case RealtimeStatus.connected:
        return 'Live task updates are being received.';
      case RealtimeStatus.connecting:
        return 'Connecting to the hotel live channel.';
      case RealtimeStatus.reconnecting:
        return 'Connection lost. Retrying automatically.';
      case RealtimeStatus.disconnected:
        return 'Live updates are currently offline.';
    }
  }
}

class _IdentityCard extends StatelessWidget {
  const _IdentityCard({required this.user});

  final StaffUser user;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppColors.primary, AppColors.secondary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        children: [
          Container(
            width: 64,
            height: 64,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AppColors.accent,
              shape: BoxShape.circle,
              border: Border.all(
                color: AppColors.onPrimary.withValues(alpha: 0.35),
                width: 2,
              ),
            ),
            child: Text(
              formatInitials(user.name),
              style: AppTextStyles.headlineMd.copyWith(
                color: AppColors.primary,
                letterSpacing: 0.5,
              ),
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  user.name.isEmpty ? 'Staff Member' : user.name,
                  style: AppTextStyles.headline.copyWith(
                    color: AppColors.onPrimary,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  formatRole(user.role),
                  style: AppTextStyles.label.copyWith(color: AppColors.accent),
                ),
                const SizedBox(height: 3),
                Text(
                  user.email,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.body.copyWith(
                    color: AppColors.onPrimary.withValues(alpha: 0.78),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _DutyCard extends StatelessWidget {
  const _DutyCard({required this.onDuty, required this.onChanged});

  final bool onDuty;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.outlineVariant),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: onDuty
                  ? AppColors.surfaceContainer
                  : AppColors.surfaceContainerHigh,
              shape: BoxShape.circle,
            ),
            child: Icon(
              onDuty
                  ? Icons.notifications_active
                  : Icons.notifications_paused_outlined,
              size: 22,
              color: AppColors.secondary,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('On Duty', style: AppTextStyles.title),
                const SizedBox(height: 2),
                Text(
                  onDuty
                      ? 'Receiving live task dispatches'
                      : 'Paused — off shift',
                  style: AppTextStyles.body.copyWith(
                    color: AppColors.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          Semantics(
            toggled: onDuty,
            label: 'On duty',
            child: GestureDetector(
              key: const Key('dutyToggle'),
              behavior: HitTestBehavior.opaque,
              onTap: () => onChanged(!onDuty),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                width: 56,
                height: 32,
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: onDuty ? AppColors.primary : AppColors.outlineVariant,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: AnimatedAlign(
                  duration: const Duration(milliseconds: 180),
                  curve: Curves.easeOut,
                  alignment: onDuty
                      ? Alignment.centerRight
                      : Alignment.centerLeft,
                  child: Container(
                    width: 24,
                    height: 24,
                    decoration: BoxDecoration(
                      color: onDuty
                          ? AppColors.accent
                          : AppColors.surfaceContainerLow,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.centerLeft,
      child: Text(
        label.toUpperCase(),
        style: AppTextStyles.labelSm.copyWith(
          color: AppColors.onSurfaceVariant,
          letterSpacing: 1.4,
        ),
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AppColors.surfaceContainerLow,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.outlineVariant),
      ),
      child: Column(children: children),
    );
  }
}

class _CardDivider extends StatelessWidget {
  const _CardDivider();

  @override
  Widget build(BuildContext context) {
    return const Divider(height: 1, thickness: 1, indent: 16, endIndent: 16);
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.title,
    required this.subtitle,
    this.trailing,
    this.trailingColor,
    this.monospaceSubtitle = false,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String? trailing;
  final Color? trailingColor;
  final bool monospaceSubtitle;

  @override
  Widget build(BuildContext context) {
    final value = trailing;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 22, color: AppColors.secondary),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: AppTextStyles.title),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  overflow: TextOverflow.ellipsis,
                  maxLines: 2,
                  style: monospaceSubtitle
                      ? AppTextStyles.mono.copyWith(
                          fontSize: 12,
                          color: AppColors.onSurfaceVariant,
                        )
                      : AppTextStyles.body.copyWith(
                          color: AppColors.onSurfaceVariant,
                        ),
                ),
              ],
            ),
          ),
          if (value != null) ...[
            const SizedBox(width: 12),
            Padding(
              padding: const EdgeInsets.only(top: 2),
              child: Text(
                value,
                style: AppTextStyles.labelSm.copyWith(
                  color: trailingColor ?? AppColors.onSurfaceVariant,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
