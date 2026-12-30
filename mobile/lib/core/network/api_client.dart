import 'dart:convert';

import 'package:dio/dio.dart';

import '../../models/order.dart';
import '../../models/qr_verification_result.dart';
import '../../models/room.dart';
import '../../models/staff_session.dart';
import '../config/app_config.dart';
import '../utils/parsing.dart';

class ApiException implements Exception {
  const ApiException(this.statusCode, this.message, [this.data = const {}]);

  final int statusCode;
  final String message;
  final Map<String, dynamic> data;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient(this.config, {Dio? dio})
    : _dio =
          dio ??
          Dio(
            BaseOptions(
              baseUrl: config.apiBaseUrl,
              connectTimeout: const Duration(seconds: 8),
              receiveTimeout: const Duration(seconds: 12),
              sendTimeout: const Duration(seconds: 8),
              headers: const {'Accept': 'application/json'},
            ),
          );

  final AppConfig config;
  final Dio _dio;
  String? _token;

  void setToken(String? token) {
    _token = token;
  }

  Future<StaffSession> login(String email, String password) async {
    final data = await _request(
      'POST',
      '/api/auth/login',
      body: {'email': email, 'password': password},
    );
    final session = StaffSession.fromLoginJson(data);
    if (session.token.isEmpty) {
      throw const ApiException(500, 'The server returned an invalid session.');
    }
    return session;
  }

  Future<AuthMeResult> me() async {
    final data = await _request('GET', '/api/auth/me');
    return AuthMeResult.fromJson(data);
  }

  Future<List<OrderModel>> fetchOrders() async {
    final data = await _request('GET', '/api/orders');
    return asMapList(data['orders']).map(OrderModel.fromJson).toList();
  }

  Future<OrderModel> updateOrderStatus(String orderId, String status) async {
    final data = await _request(
      'PATCH',
      '/api/orders/$orderId/status',
      body: {'status': status},
    );
    return OrderModel.fromJson(asMap(data['order']));
  }

  Future<List<RoomModel>> fetchRooms() async {
    final data = await _request('GET', '/api/rooms');
    return asMapList(data['rooms']).map(RoomModel.fromJson).toList();
  }

  Future<RoomModel> updateRoomStatus(String roomId, String status) async {
    final data = await _request(
      'PATCH',
      '/api/rooms/$roomId/status',
      body: {'status': status},
    );
    return RoomModel.fromJson(asMap(data['room']));
  }

  Future<QrVerificationResult> verifyQr(String token) async {
    try {
      final data = await _request(
        'POST',
        '/api/facilities/verify-qr',
        body: {'qr_pass_token': token},
      );
      return QrVerificationResult.fromJson(data);
    } on ApiException catch (error) {
      final status = asString(error.data['status']).toUpperCase();
      if ((error.statusCode == 404 || error.statusCode == 409) &&
          status.isNotEmpty) {
        return QrVerificationResult.fromJson(error.data);
      }
      rethrow;
    }
  }

  Future<Map<String, dynamic>> _request(
    String method,
    String path, {
    Object? body,
  }) async {
    try {
      final token = _token;
      final response = await _dio.request<dynamic>(
        path,
        data: body,
        options: Options(
          method: method,
          headers: {
            if (token != null && token.isNotEmpty)
              'Authorization': 'Bearer $token',
            if (body != null) 'Content-Type': 'application/json',
          },
        ),
      );
      return _normalizeMap(response.data);
    } on DioException catch (error) {
      throw _mapDioError(error);
    }
  }

  Map<String, dynamic> _normalizeMap(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    if (data is String && data.trim().isNotEmpty) {
      try {
        final decoded = jsonDecode(data);
        if (decoded is Map) return Map<String, dynamic>.from(decoded);
      } catch (_) {
        return {'message': data};
      }
    }
    return const <String, dynamic>{};
  }

  ApiException _mapDioError(DioException error) {
    final response = error.response;
    if (response != null) {
      final data = _normalizeMap(response.data);
      final message = asString(data['error']).trim().isNotEmpty
          ? asString(data['error']).trim()
          : asString(data['message']).trim().isNotEmpty
          ? asString(data['message']).trim()
          : _fallbackStatusMessage(response.statusCode);
      return ApiException(response.statusCode ?? 0, message, data);
    }

    switch (error.type) {
      case DioExceptionType.connectionTimeout:
      case DioExceptionType.sendTimeout:
      case DioExceptionType.receiveTimeout:
      case DioExceptionType.transformTimeout:
        return const ApiException(
          0,
          'The hotel server took too long to respond. Try again.',
        );
      case DioExceptionType.badCertificate:
        return const ApiException(
          0,
          'Unable to establish a secure connection to the server.',
        );
      case DioExceptionType.cancel:
        return const ApiException(0, 'Request was cancelled.');
      case DioExceptionType.connectionError:
      case DioExceptionType.unknown:
        return const ApiException(
          0,
          'Unable to reach the hotel server. Check your connection and try again.',
        );
      case DioExceptionType.badResponse:
        return const ApiException(
          0,
          'The hotel server returned an unexpected response.',
        );
    }
  }

  String _fallbackStatusMessage(int? statusCode) {
    if (statusCode == 401) {
      return 'Your session has expired. Please sign in again.';
    }
    if (statusCode == 403) {
      return 'Your role is not permitted to perform this action.';
    }
    if (statusCode == 404) return 'The requested item could not be found.';
    if (statusCode == 409) {
      return 'This action conflicts with the latest hotel state. Refresh and try again.';
    }
    if (statusCode != null && statusCode >= 500) {
      return 'The hotel server hit an error. Try again shortly.';
    }
    return 'Request failed. Please try again.';
  }
}
