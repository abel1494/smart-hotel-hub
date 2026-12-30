import 'package:flutter/foundation.dart';

class AppConfig {
  const AppConfig({required this.apiBaseUrl, required this.wsBaseUrl});

  final String apiBaseUrl;
  final String wsBaseUrl;

  factory AppConfig.fromEnvironment() {
    const envApi = String.fromEnvironment('API_BASE_URL');
    const envWs = String.fromEnvironment('WS_BASE_URL');

    final defaultHost =
        !kIsWeb && defaultTargetPlatform == TargetPlatform.android
        ? '10.0.2.2'
        : 'localhost';

    final api = envApi.isNotEmpty ? envApi : 'http://$defaultHost:8080';
    final normalizedApi = _trimSlash(api);
    final ws = envWs.isNotEmpty ? envWs : _deriveWsBase(normalizedApi);

    return AppConfig(apiBaseUrl: normalizedApi, wsBaseUrl: _trimSlash(ws));
  }

  Uri wsUri(String token) {
    final base = wsBaseUrl.endsWith('/ws') ? wsBaseUrl : '$wsBaseUrl/ws';
    return Uri.parse(base).replace(queryParameters: {'token': token});
  }

  static String _deriveWsBase(String apiBaseUrl) {
    if (apiBaseUrl.startsWith('https://')) {
      return 'wss://${apiBaseUrl.substring('https://'.length)}';
    }
    if (apiBaseUrl.startsWith('http://')) {
      return 'ws://${apiBaseUrl.substring('http://'.length)}';
    }
    return apiBaseUrl
        .replaceFirst('https://', 'wss://')
        .replaceFirst('http://', 'ws://');
  }

  static String _trimSlash(String value) {
    var out = value.trim();
    while (out.endsWith('/')) {
      out = out.substring(0, out.length - 1);
    }
    return out;
  }
}
