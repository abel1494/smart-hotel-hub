import '../core/utils/parsing.dart';
import 'facility_booking.dart';

class QrVerificationResult {
  const QrVerificationResult({
    required this.status,
    this.checkedInAt,
    this.reason,
    this.error,
    this.booking,
  });

  final String status;
  final DateTime? checkedInAt;
  final String? reason;
  final String? error;
  final FacilityBooking? booking;

  bool get isValid => status == 'VALID';
  bool get isAlreadyUsed => status == 'ALREADY_USED';
  bool get isExpired => status == 'EXPIRED';
  bool get isCancelled => status == 'CANCELLED';
  bool get isInvalid => status == 'INVALID';

  factory QrVerificationResult.fromJson(Map<String, dynamic> json) {
    final bookingJson = asMap(json['booking']);
    return QrVerificationResult(
      status: asString(json['status'], fallback: 'INVALID').toUpperCase(),
      checkedInAt: asDateTime(json['checked_in_at']),
      reason: asNullableString(json['reason']),
      error: asNullableString(json['error']),
      booking: bookingJson.isEmpty
          ? null
          : FacilityBooking.fromJson(bookingJson),
    );
  }

  factory QrVerificationResult.invalid(String message) {
    return QrVerificationResult(status: 'INVALID', error: message);
  }
}
