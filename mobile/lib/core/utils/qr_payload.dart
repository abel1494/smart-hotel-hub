import 'dart:convert';

const _tokenKeys = ['qr_pass_token', 'qrPassToken', 'token', 'pass_token'];

String? extractQrPassToken(String raw) {
  final value = raw.trim();
  if (value.isEmpty) return null;

  if (value.startsWith('{')) {
    try {
      final decoded = jsonDecode(value);
      if (decoded is Map) {
        for (final key in _tokenKeys) {
          final candidate = decoded[key];
          if (candidate is String && candidate.trim().isNotEmpty) {
            return candidate.trim();
          }
        }
      }
    } catch (_) {
      // Fall through to raw token handling.
    }
  }

  if (value.startsWith('http://') || value.startsWith('https://')) {
    try {
      final uri = Uri.parse(value);
      for (final key in _tokenKeys) {
        final candidate = uri.queryParameters[key];
        if (candidate != null && candidate.trim().isNotEmpty) {
          return candidate.trim();
        }
      }
      final segments = uri.pathSegments
          .where((segment) => segment.isNotEmpty)
          .toList();
      if (segments.isNotEmpty) return segments.last.trim();
    } catch (_) {
      return null;
    }
  }

  return value;
}
