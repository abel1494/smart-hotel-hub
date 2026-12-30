import 'package:caelum_staff/core/utils/formatters.dart';
import 'package:caelum_staff/core/utils/qr_payload.dart';
import 'package:caelum_staff/models/qr_verification_result.dart';
import 'package:caelum_staff/models/room.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('extractQrPassToken', () {
    test('returns raw token trimmed', () {
      expect(extractQrPassToken('  pass-123  '), 'pass-123');
    });

    test('parses JSON payloads', () {
      expect(
        extractQrPassToken('{"qr_pass_token":"token-json"}'),
        'token-json',
      );
      expect(extractQrPassToken('{"token":"token-generic"}'), 'token-generic');
    });

    test('parses URL query or final path segment', () {
      expect(
        extractQrPassToken('https://caelum.example/pass?qr_pass_token=abc'),
        'abc',
      );
      expect(extractQrPassToken('https://caelum.example/pass/xyz'), 'xyz');
    });

    test('returns null for empty input', () {
      expect(extractQrPassToken('   '), isNull);
      expect(extractQrPassToken(''), isNull);
    });
  });

  group('formatters', () {
    test('formats initials and roles', () {
      expect(formatInitials('Elena Vance'), 'EV');
      expect(formatInitials(''), 'ST');
      expect(formatRole('runner'), 'Room Service Runner');
      expect(formatRole('guard'), 'Facility Guard');
      expect(formatRole('facility_guard'), 'Facility Guard');
    });

    test('formats same-day slot range', () {
      final start = DateTime(2026, 1, 2, 9);
      final end = DateTime(2026, 1, 2, 10, 30);
      expect(formatSlotRange(start, end), '09:00–10:30');
    });

    test('formats elapsed time with supplied now', () {
      final start = DateTime(2026, 1, 2, 9);
      expect(
        formatElapsed(
          start,
          now: start.add(const Duration(minutes: 6, seconds: 40)),
        ),
        '06:40',
      );
      expect(
        formatElapsed(
          start,
          now: start.add(const Duration(hours: 1, minutes: 2, seconds: 3)),
        ),
        '01:02:03',
      );
    });
  });

  group('models', () {
    test('room needs cleaning only for CLEANING status', () {
      RoomModel room(String status) => RoomModel(
        id: 'room-1',
        roomNumber: '101',
        floor: 1,
        roomType: 'standard',
        status: status,
        ratePerNight: 100,
        createdAt: null,
      );
      expect(room('CLEANING').needsCleaning, isTrue);
      expect(room('VACANT').needsCleaning, isFalse);
    });

    test('QR verification result parses status and booking', () {
      final result = QrVerificationResult.fromJson({
        'status': 'valid',
        'checked_in_at': '2026-01-02T09:05:00Z',
        'booking': {
          'qr_pass_token': 'abc',
          'facility_name': 'Meeting Pod',
          'guest_name': 'Elena Vance',
          'room_number': '101',
          'slot_start': '2026-01-02T09:00:00Z',
          'slot_end': '2026-01-02T10:00:00Z',
        },
      });
      expect(result.isValid, isTrue);
      expect(result.checkedInAt, isNotNull);
      expect(result.booking?.facilityName, 'Meeting Pod');
      expect(result.booking?.guestName, 'Elena Vance');
    });
  });
}
