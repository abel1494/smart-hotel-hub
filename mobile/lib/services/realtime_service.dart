import 'dart:async';
import 'dart:convert';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

import '../core/config/app_config.dart';
import '../core/utils/parsing.dart';

enum RealtimeStatus { disconnected, connecting, connected, reconnecting }

class RealtimeEvent {
  const RealtimeEvent({
    required this.type,
    this.status,
    this.stayId,
    this.roomId,
    this.data = const {},
    this.occurredAt,
  });

  final String type;
  final String? status;
  final String? stayId;
  final String? roomId;
  final Map<String, dynamic> data;
  final DateTime? occurredAt;

  factory RealtimeEvent.fromJson(Map<String, dynamic> json) {
    return RealtimeEvent(
      type: asString(json['type']),
      status: asNullableString(json['status']),
      stayId: asNullableString(json['stay_id']),
      roomId: asNullableString(json['room_id']),
      data: asMap(json['data']),
      occurredAt: asDateTime(json['occurred_at']),
    );
  }
}

class RealtimeService {
  RealtimeService(this.config);

  final AppConfig config;
  final _events = StreamController<RealtimeEvent>.broadcast();
  final _status = ValueNotifier<RealtimeStatus>(RealtimeStatus.disconnected);
  final _random = Random();

  WebSocketChannel? _channel;
  StreamSubscription<dynamic>? _subscription;
  Timer? _retryTimer;
  String? _token;
  bool _shouldConnect = false;
  bool _disposed = false;
  int _generation = 0;
  int _attempt = 0;

  Stream<RealtimeEvent> get events => _events.stream;
  ValueListenable<RealtimeStatus> get status => _status;

  void connect(String token) {
    if (_disposed) return;
    _token = token;
    _shouldConnect = true;
    _attempt = 0;
    _retryTimer?.cancel();
    _retryTimer = null;
    _generation++;
    _closeSocket();
    unawaited(_open(_generation));
  }

  void disconnect() {
    _shouldConnect = false;
    _token = null;
    _generation++;
    _retryTimer?.cancel();
    _retryTimer = null;
    _closeSocket();
    _setStatus(RealtimeStatus.disconnected);
  }

  Future<void> _open(int generation) async {
    if (_disposed ||
        !_shouldConnect ||
        _token == null ||
        generation != _generation) {
      return;
    }
    _setStatus(
      _attempt == 0 ? RealtimeStatus.connecting : RealtimeStatus.reconnecting,
    );

    try {
      final channel = WebSocketChannel.connect(config.wsUri(_token!));
      if (generation != _generation || !_shouldConnect) {
        await channel.sink.close();
        return;
      }
      _channel = channel;
      _subscription = channel.stream.listen(
        (raw) => _onMessage(raw, generation),
        onError: (_) => _handleClosed(generation),
        onDone: () => _handleClosed(generation),
        cancelOnError: true,
      );
      await channel.ready;
      if (generation != _generation || !_shouldConnect) return;
      _attempt = 0;
      _setStatus(RealtimeStatus.connected);
    } catch (_) {
      _handleClosed(generation);
    }
  }

  void _handleClosed(int generation) {
    if (_disposed || !_shouldConnect || generation != _generation) return;
    _generation++;
    _closeSocket();
    _setStatus(RealtimeStatus.reconnecting);
    final exponential = 1 << min(_attempt, 5);
    final delay = Duration(
      milliseconds: min(30000, 1000 * exponential) + _random.nextInt(300),
    );
    _attempt++;
    _retryTimer?.cancel();
    _retryTimer = Timer(delay, () {
      if (!_disposed && _shouldConnect) {
        unawaited(_open(_generation));
      }
    });
  }

  void _onMessage(dynamic raw, int generation) {
    if (generation != _generation) return;
    try {
      final dynamic decoded = raw is String
          ? jsonDecode(raw)
          : raw is List<int>
          ? jsonDecode(utf8.decode(raw))
          : null;
      if (decoded is! Map) return;
      final event = RealtimeEvent.fromJson(Map<String, dynamic>.from(decoded));
      if (event.type.isEmpty) return;
      if (!_events.isClosed) _events.add(event);
    } catch (_) {
      // Ignore malformed frames and heartbeats.
    }
  }

  void _closeSocket() {
    final subscription = _subscription;
    _subscription = null;
    if (subscription != null) unawaited(subscription.cancel());
    final channel = _channel;
    _channel = null;
    if (channel != null) unawaited(channel.sink.close());
  }

  void _setStatus(RealtimeStatus next) {
    if (_disposed) return;
    if (_status.value != next) _status.value = next;
  }

  void dispose() {
    _disposed = true;
    _shouldConnect = false;
    _generation++;
    _retryTimer?.cancel();
    _retryTimer = null;
    _closeSocket();
    unawaited(_events.close());
    _status.dispose();
  }
}
