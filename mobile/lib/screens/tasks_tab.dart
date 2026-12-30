import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../core/network/api_client.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../models/order.dart';
import '../models/room.dart';
import '../services/realtime_service.dart';
import '../state/app_state.dart';
import '../widgets/app_button.dart';
import '../widgets/empty_state.dart';
import '../widgets/staff_app_bar.dart';
import '../widgets/status_badge.dart';

class TasksTab extends StatefulWidget {
  const TasksTab({super.key, required this.appState});

  final AppState appState;

  @override
  State<TasksTab> createState() => _TasksTabState();
}

class _TasksTabState extends State<TasksTab> {
  bool _loading = true;
  String? _error;
  List<OrderModel> _orders = const [];
  List<RoomModel> _rooms = const [];
  String _filter = 'ALL';
  final Set<String> _updatingIds = {};
  Timer? _ticker;
  Timer? _refreshDebounce;
  StreamSubscription<RealtimeEvent>? _eventSub;

  String get _role => widget.appState.session?.user.role ?? '';
  bool get _isHousekeeping => _role == 'housekeeping';
  bool get _handlesOrders => _role == 'runner' || _role == 'admin';
  bool get _hasTaskInbox => _isHousekeeping || _handlesOrders;

  @override
  void initState() {
    super.initState();
    _eventSub = widget.appState.realtime.events.listen(_onRealtimeEvent);
    if (_handlesOrders) {
      _ticker = Timer.periodic(const Duration(seconds: 1), (_) {
        if (mounted) setState(() {});
      });
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_load());
    });
  }

  @override
  void dispose() {
    _ticker?.cancel();
    _refreshDebounce?.cancel();
    _eventSub?.cancel();
    super.dispose();
  }

  void _onRealtimeEvent(RealtimeEvent event) {
    final relevant = _isHousekeeping
        ? event.type == 'room.status_updated'
        : event.type == 'order.status_updated' || event.type == 'order.created';
    if (!relevant) return;
    _refreshDebounce?.cancel();
    _refreshDebounce = Timer(const Duration(milliseconds: 250), () {
      if (mounted) unawaited(_load(silent: true));
    });
  }

  Future<void> _load({bool silent = false}) async {
    if (!_hasTaskInbox) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = null;
        });
      }
      return;
    }
    if (!silent && mounted) {
      setState(() {
        _loading = true;
        _error = null;
      });
    }

    try {
      if (_isHousekeeping) {
        final rooms = await widget.appState.api.fetchRooms();
        final cleaning = rooms.where((room) => room.needsCleaning).toList()
          ..sort((a, b) {
            final byFloor = a.floor.compareTo(b.floor);
            return byFloor != 0
                ? byFloor
                : a.roomNumber.compareTo(b.roomNumber);
          });
        if (!mounted) return;
        setState(() {
          _rooms = cleaning;
          _error = null;
          _loading = false;
        });
      } else {
        final orders = await widget.appState.api.fetchOrders();
        final active = orders.where((order) => order.isRunnerActive).toList()
          ..sort((a, b) {
            final aTime = a.createdAt ?? DateTime.now();
            final bTime = b.createdAt ?? DateTime.now();
            final byTime = aTime.compareTo(bTime);
            return byTime != 0 ? byTime : a.roomNumber.compareTo(b.roomNumber);
          });
        if (!mounted) return;
        setState(() {
          _orders = active;
          _error = null;
          _loading = false;
        });
      }
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _error = error.message;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'Unable to load tasks. Pull down to retry.';
        _loading = false;
      });
    }
  }

  Future<void> _refresh() => _load(silent: true);

  Future<void> _advanceOrder(OrderModel order) async {
    final nextStatus = order.nextRunnerStatus;
    if (nextStatus == null || _updatingIds.contains(order.id)) return;
    setState(() => _updatingIds.add(order.id));

    try {
      final updated = await widget.appState.api.updateOrderStatus(
        order.id,
        nextStatus,
      );
      if (!mounted) return;
      setState(() {
        _orders = _orders
            .map((item) => item.id == updated.id ? updated : item)
            .where((item) => item.isRunnerActive)
            .toList();
      });
      final message = updated.status == 'DELIVERED'
          ? 'Room ${updated.roomNumber} order delivered.'
          : 'Order accepted — on the way to Room ${updated.roomNumber}.';
      _showSnack(message);
    } on ApiException catch (error) {
      if (!mounted) return;
      _showSnack(error.message, isError: true);
    } catch (_) {
      if (!mounted) return;
      _showSnack('Unable to update the order. Try again.', isError: true);
    } finally {
      if (mounted) {
        setState(() => _updatingIds.remove(order.id));
      }
    }
  }

  Future<void> _completeRoom(RoomModel room) async {
    if (_updatingIds.contains(room.id)) return;
    setState(() => _updatingIds.add(room.id));

    try {
      final updated = await widget.appState.api.updateRoomStatus(
        room.id,
        'AVAILABLE',
      );
      if (!mounted) return;
      setState(() {
        _rooms = _rooms.where((item) => item.id != updated.id).toList();
      });
      _showSnack('Room ${updated.roomNumber} marked available.');
    } on ApiException catch (error) {
      if (!mounted) return;
      _showSnack(error.message, isError: true);
    } catch (_) {
      if (!mounted) return;
      _showSnack('Unable to update the room. Try again.', isError: true);
    } finally {
      if (mounted) {
        setState(() => _updatingIds.remove(room.id));
      }
    }
  }

  void _showSnack(String message, {bool isError = false}) {
    final messenger = ScaffoldMessenger.of(context);
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        backgroundColor: isError ? AppColors.error : AppColors.primary,
        content: Text(
          message,
          style: AppTextStyles.body.copyWith(color: AppColors.onPrimary),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (!_hasTaskInbox) {
      final isGuard = _role == 'facility_guard' || _role == 'guard';
      return Column(
        children: [
          StaffAppBar(status: widget.appState.wsStatus),
          Expanded(
            child: EmptyState(
              icon: isGuard ? Icons.qr_code_scanner : Icons.event_note_outlined,
              title: 'No task inbox',
              message: isGuard
                  ? 'Use the QR Scanner tab to verify guest facility passes.'
                  : 'This role works from the web console. Field tasks are assigned to Runner, Housekeeping, and Admin accounts.',
            ),
          ),
        ],
      );
    }

    final activeOrders = _orders
        .where((order) => order.isRunnerActive)
        .toList();
    final filteredOrders = _filter == 'ALL'
        ? activeOrders
        : activeOrders.where((order) => order.status == _filter).toList();
    final count = _isHousekeeping ? _rooms.length : filteredOrders.length;

    return Column(
      children: [
        StaffAppBar(status: widget.appState.wsStatus),
        Expanded(
          child: RefreshIndicator(
            color: AppColors.primary,
            backgroundColor: AppColors.surface,
            onRefresh: _refresh,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
              children: [
                _buildHeader(count),
                if (_handlesOrders && activeOrders.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  _buildFilters(),
                ],
                const SizedBox(height: 16),
                if (_error != null && count > 0) ...[
                  _ErrorBanner(message: _error!, onRetry: _load),
                  const SizedBox(height: 12),
                ],
                if (_loading && count == 0)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 64),
                    child: Center(child: CircularProgressIndicator()),
                  )
                else if (_error != null && count == 0)
                  Column(
                    children: [
                      EmptyState(
                        icon: Icons.cloud_off_outlined,
                        title: 'Unable to load tasks',
                        message: _error!,
                      ),
                      const SizedBox(height: 8),
                      AppButton(
                        label: 'Retry',
                        icon: Icons.refresh,
                        onPressed: _load,
                        secondary: true,
                      ),
                    ],
                  )
                else if (count == 0)
                  EmptyState(
                    icon: _isHousekeeping
                        ? Icons.cleaning_services_outlined
                        : Icons.checklist,
                    title: 'All clear',
                    message: _isHousekeeping
                        ? 'No rooms are waiting for housekeeping right now. New turnovers appear here live.'
                        : 'No active deliveries right now. Ready orders appear here live.',
                  )
                else
                  ..._isHousekeeping
                      ? _rooms.map(
                          (room) => Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: _RoomTaskCard(
                              room: room,
                              updating: _updatingIds.contains(room.id),
                              onComplete: () => _completeRoom(room),
                            ),
                          ),
                        )
                      : filteredOrders.map(
                          (order) => Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: _OrderTaskCard(
                              order: order,
                              updating: _updatingIds.contains(order.id),
                              onAdvance: () => _advanceOrder(order),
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

  Widget _buildHeader(int count) {
    final subtitle = _isHousekeeping
        ? 'Rooms awaiting housekeeping turnover'
        : _role == 'admin'
        ? 'Active room service deliveries'
        : 'Assigned room service deliveries';

    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Task List', style: AppTextStyles.headline),
              const SizedBox(height: 4),
              Text(
                subtitle,
                style: AppTextStyles.body.copyWith(
                  color: AppColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
        if (count > 0)
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            decoration: BoxDecoration(
              color: AppColors.surfaceContainer,
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: AppColors.outlineVariant),
            ),
            child: Text(
              '$count active',
              style: AppTextStyles.labelSm.copyWith(color: AppColors.onSurface),
            ),
          ),
      ],
    );
  }

  Widget _buildFilters() {
    final readyCount = _orders.where((order) => order.status == 'READY').length;
    final onWayCount = _orders
        .where((order) => order.status == 'ON_THE_WAY')
        .length;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          _FilterChip(
            label: 'All (${_orders.length})',
            selected: _filter == 'ALL',
            onTap: () => setState(() => _filter = 'ALL'),
          ),
          const SizedBox(width: 8),
          _FilterChip(
            label: 'Ready ($readyCount)',
            selected: _filter == 'READY',
            onTap: () => setState(() => _filter = 'READY'),
          ),
          const SizedBox(width: 8),
          _FilterChip(
            label: 'On The Way ($onWayCount)',
            selected: _filter == 'ON_THE_WAY',
            onTap: () => setState(() => _filter = 'ON_THE_WAY'),
          ),
        ],
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  const _FilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? AppColors.secondary : AppColors.surfaceContainerLow,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Container(
          constraints: const BoxConstraints(minHeight: 44),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            border: Border.all(
              color: selected ? AppColors.secondary : AppColors.outlineVariant,
            ),
          ),
          child: Center(
            widthFactor: 1,
            child: Text(
              label,
              style: AppTextStyles.labelSm.copyWith(
                color: selected ? AppColors.onSecondary : AppColors.onSurface,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _OrderTaskCard extends StatelessWidget {
  const _OrderTaskCard({
    required this.order,
    required this.updating,
    required this.onAdvance,
  });

  final OrderModel order;
  final bool updating;
  final VoidCallback onAdvance;

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final isReady = order.status == 'READY';

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppColors.outlineVariant.withValues(alpha: 0.7),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          'Room ${order.roomNumber}',
                          style: AppTextStyles.headline,
                        ),
                        StatusBadge(
                          label: orderStatusLabel(order.status),
                          tone: isReady
                              ? StatusBadgeTone.dark
                              : StatusBadgeTone.outline,
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      order.guestName.trim().isEmpty
                          ? 'Hotel guest'
                          : order.guestName,
                      style: AppTextStyles.body.copyWith(
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              _TimerPill(elapsed: formatElapsed(order.createdAt, now: now)),
            ],
          ),
          if (order.note.trim().isNotEmpty) ...[
            const SizedBox(height: 10),
            Text(order.note.trim(), style: AppTextStyles.body),
          ],
          if (order.items.isNotEmpty) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AppColors.surfaceContainerLow,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AppColors.outlineVariant.withValues(alpha: 0.5),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  for (var i = 0; i < order.items.length; i++) ...[
                    if (i > 0) const SizedBox(height: 6),
                    Text(
                      '${order.items[i].quantity}× ${order.items[i].name}',
                      style: AppTextStyles.body.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
          const SizedBox(height: 14),
          AppButton(
            label: order.runnerActionLabel,
            icon: isReady ? Icons.arrow_forward : Icons.check_circle_outline,
            loading: updating,
            onPressed: updating ? null : onAdvance,
          ),
        ],
      ),
    );
  }
}

class _RoomTaskCard extends StatelessWidget {
  const _RoomTaskCard({
    required this.room,
    required this.updating,
    required this.onComplete,
  });

  final RoomModel room;
  final bool updating;
  final VoidCallback onComplete;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surfaceContainer,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: AppColors.outlineVariant.withValues(alpha: 0.7),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          'Room ${room.roomNumber}',
                          style: AppTextStyles.headline,
                        ),
                        StatusBadge(
                          label: roomStatusLabel(room.status),
                          tone: StatusBadgeTone.outline,
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      roomTypeLabel(room.roomType),
                      style: AppTextStyles.body.copyWith(
                        color: AppColors.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 6,
                ),
                decoration: BoxDecoration(
                  color: AppColors.surfaceContainerLow,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(color: AppColors.outlineVariant),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.layers_outlined,
                      size: 15,
                      color: AppColors.accent,
                    ),
                    const SizedBox(width: 5),
                    Text(
                      'Floor ${room.floor}',
                      style: AppTextStyles.labelSm.copyWith(
                        color: AppColors.onSurface,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Room requires housekeeping service. Complete the turnover before releasing it to Front Office.',
            style: AppTextStyles.body,
          ),
          const SizedBox(height: 14),
          AppButton(
            label: 'Mark Available',
            icon: Icons.check_circle_outline,
            loading: updating,
            onPressed: updating ? null : onComplete,
          ),
        ],
      ),
    );
  }
}

class _TimerPill extends StatelessWidget {
  const _TimerPill({required this.elapsed});

  final String elapsed;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: AppColors.accent,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(
            Icons.timer_outlined,
            size: 16,
            color: AppColors.onSurface,
          ),
          const SizedBox(width: 4),
          Text(
            elapsed,
            style: AppTextStyles.mono.copyWith(
              fontSize: 13,
              color: AppColors.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 8, 10),
      decoration: BoxDecoration(
        color: AppColors.errorContainer,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.error_outline,
            size: 20,
            color: AppColors.onErrorContainer,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: AppTextStyles.body.copyWith(
                color: AppColors.onErrorContainer,
              ),
            ),
          ),
          TextButton(
            onPressed: onRetry,
            style: TextButton.styleFrom(
              foregroundColor: AppColors.onErrorContainer,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              minimumSize: const Size(0, 40),
              textStyle: AppTextStyles.labelSm,
            ),
            child: const Text('Retry'),
          ),
        ],
      ),
    );
  }
}
