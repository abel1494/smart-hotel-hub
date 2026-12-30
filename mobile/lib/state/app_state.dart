import 'package:flutter/foundation.dart';

import '../core/config/app_config.dart';
import '../core/network/api_client.dart';
import '../models/staff_session.dart';
import '../services/realtime_service.dart';
import '../services/session_store.dart';

class AppState extends ChangeNotifier {
  AppState({
    required this.config,
    required this.sessionStore,
    ApiClient? api,
    RealtimeService? realtime,
  }) : api = api ?? ApiClient(config),
       realtime = realtime ?? RealtimeService(config) {
    this.realtime.status.addListener(_handleRealtimeStatus);
  }

  final AppConfig config;
  final SessionStore sessionStore;
  final ApiClient api;
  final RealtimeService realtime;

  StaffSession? _session;
  bool _initializing = true;
  bool _busy = false;
  bool _onDuty = true;
  RealtimeStatus _wsStatus = RealtimeStatus.disconnected;
  String? _loginError;

  StaffSession? get session => _session;
  bool get initializing => _initializing;
  bool get busy => _busy;
  bool get onDuty => _onDuty;
  RealtimeStatus get wsStatus => _wsStatus;
  String? get loginError => _loginError;

  Future<void> restore() async {
    try {
      StaffSession? stored;
      try {
        stored = await sessionStore.read();
      } catch (_) {
        stored = null;
      }

      if (stored != null) {
        _session = stored;
        api.setToken(stored.token);
        _onDuty = true;
        try {
          final me = await api.me();
          final mergedUser = me.user.copyWith(
            name: me.user.name.trim().isEmpty ? stored.user.name : me.user.name,
          );
          _session = stored.copyWith(
            user: mergedUser,
            expiresAt: me.expiresAt ?? stored.expiresAt,
          );
          try {
            await sessionStore.write(_session!);
          } catch (_) {}
          _startRealtime();
        } on ApiException catch (error) {
          if (error.statusCode == 401) {
            await _clearLocalSession();
          } else {
            _startRealtime();
          }
        } catch (_) {
          _startRealtime();
        }
      }
    } finally {
      _initializing = false;
      notifyListeners();
    }
  }

  Future<bool> login(String email, String password) async {
    _busy = true;
    _loginError = null;
    notifyListeners();

    try {
      final session = await api.login(email.trim(), password);
      _session = session;
      api.setToken(session.token);
      try {
        await sessionStore.write(session);
      } catch (_) {}
      _onDuty = true;
      _busy = false;
      _startRealtime();
      notifyListeners();
      return true;
    } on ApiException catch (error) {
      _busy = false;
      _loginError = error.message;
      notifyListeners();
      return false;
    } catch (_) {
      _busy = false;
      _loginError = 'Unable to sign in right now. Please try again.';
      notifyListeners();
      return false;
    }
  }

  void clearLoginError() {
    if (_loginError == null) return;
    _loginError = null;
    notifyListeners();
  }

  Future<void> logout() async {
    realtime.disconnect();
    _wsStatus = RealtimeStatus.disconnected;
    _onDuty = true;
    await _clearLocalSession();
    notifyListeners();
  }

  void setOnDuty(bool value) {
    if (_onDuty == value) return;
    _onDuty = value;
    if (!value) {
      realtime.disconnect();
    } else if (_session != null) {
      realtime.connect(_session!.token);
    }
    notifyListeners();
  }

  void _startRealtime() {
    if (_session != null && _onDuty) {
      realtime.connect(_session!.token);
    } else {
      realtime.disconnect();
    }
  }

  Future<void> _clearLocalSession() async {
    _session = null;
    api.setToken(null);
    try {
      await sessionStore.clear();
    } catch (_) {}
  }

  void _handleRealtimeStatus() {
    _wsStatus = realtime.status.value;
    notifyListeners();
  }

  @override
  void dispose() {
    realtime.status.removeListener(_handleRealtimeStatus);
    realtime.dispose();
    super.dispose();
  }
}
