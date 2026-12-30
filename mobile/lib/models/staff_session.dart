import '../core/utils/parsing.dart';

class StaffUser {
  const StaffUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
  });

  final String id;
  final String name;
  final String email;
  final String role;

  factory StaffUser.fromJson(Map<String, dynamic> json) {
    return StaffUser(
      id: asString(json['id']),
      name: asString(json['name']),
      email: asString(json['email']),
      role: asString(json['role']),
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'email': email,
    'role': role,
  };

  StaffUser copyWith({String? id, String? name, String? email, String? role}) {
    return StaffUser(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      role: role ?? this.role,
    );
  }

  bool get canVerifyQr =>
      role == 'admin' ||
      role == 'runner' ||
      role == 'facility_guard' ||
      role == 'guard';

  bool get isHousekeeping => role == 'housekeeping';

  bool get handlesOrders => role == 'runner' || role == 'admin';

  bool get isFieldRole =>
      role == 'runner' ||
      role == 'housekeeping' ||
      role == 'facility_guard' ||
      role == 'guard';
}

class StaffSession {
  const StaffSession({
    required this.token,
    required this.tokenType,
    required this.expiresAt,
    required this.user,
  });

  final String token;
  final String tokenType;
  final DateTime? expiresAt;
  final StaffUser user;

  factory StaffSession.fromLoginJson(Map<String, dynamic> json) {
    return StaffSession(
      token: asString(json['token']),
      tokenType: asString(json['token_type'], fallback: 'Bearer'),
      expiresAt: asDateTime(json['expires_at']),
      user: StaffUser.fromJson(asMap(json['user'])),
    );
  }

  factory StaffSession.fromJson(Map<String, dynamic> json) {
    return StaffSession(
      token: asString(json['token']),
      tokenType: asString(json['token_type'], fallback: 'Bearer'),
      expiresAt: asDateTime(json['expires_at']),
      user: StaffUser.fromJson(asMap(json['user'])),
    );
  }

  Map<String, dynamic> toJson() => {
    'token': token,
    'token_type': tokenType,
    'expires_at': expiresAt?.toUtc().toIso8601String(),
    'user': user.toJson(),
  };

  StaffSession copyWith({
    String? token,
    String? tokenType,
    DateTime? expiresAt,
    StaffUser? user,
  }) {
    return StaffSession(
      token: token ?? this.token,
      tokenType: tokenType ?? this.tokenType,
      expiresAt: expiresAt ?? this.expiresAt,
      user: user ?? this.user,
    );
  }

  bool get isExpired {
    final expiry = expiresAt;
    if (expiry == null) return false;
    return !expiry.toUtc().isAfter(DateTime.now().toUtc());
  }
}

class AuthMeResult {
  const AuthMeResult({required this.user, required this.expiresAt});

  final StaffUser user;
  final DateTime? expiresAt;

  factory AuthMeResult.fromJson(Map<String, dynamic> json) {
    return AuthMeResult(
      user: StaffUser.fromJson(asMap(json['user'])),
      expiresAt: asDateTime(json['expires_at']),
    );
  }
}
