import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/staff_session.dart';

abstract class SessionStore {
  Future<StaffSession?> read();
  Future<void> write(StaffSession session);
  Future<void> clear();
}

class SecureSessionStore implements SessionStore {
  SecureSessionStore({FlutterSecureStorage? storage})
    : _storage =
          storage ??
          const FlutterSecureStorage(
            iOptions: IOSOptions(
              accessibility: KeychainAccessibility.first_unlock,
            ),
          );

  static const _sessionKey = 'caelum_staff_session';
  final FlutterSecureStorage _storage;

  @override
  Future<StaffSession?> read() async {
    final raw = await _storage.read(key: _sessionKey);
    if (raw == null || raw.isEmpty) return null;
    try {
      final decoded = jsonDecode(raw);
      if (decoded is! Map) {
        await clear();
        return null;
      }
      final session = StaffSession.fromJson(Map<String, dynamic>.from(decoded));
      if (session.token.isEmpty ||
          session.user.id.isEmpty ||
          session.isExpired) {
        await clear();
        return null;
      }
      return session;
    } catch (_) {
      await clear();
      return null;
    }
  }

  @override
  Future<void> write(StaffSession session) {
    return _storage.write(
      key: _sessionKey,
      value: jsonEncode(session.toJson()),
    );
  }

  @override
  Future<void> clear() {
    return _storage.delete(key: _sessionKey);
  }
}

class MemorySessionStore implements SessionStore {
  StaffSession? _session;

  @override
  Future<StaffSession?> read() async => _session;

  @override
  Future<void> write(StaffSession session) async {
    _session = session;
  }

  @override
  Future<void> clear() async {
    _session = null;
  }
}
