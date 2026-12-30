import '../core/utils/parsing.dart';

class FacilityBooking {
  const FacilityBooking({
    required this.id,
    required this.facilityId,
    required this.facilityName,
    required this.stayId,
    required this.guestName,
    required this.roomNumber,
    required this.slotStart,
    required this.slotEnd,
    required this.qrPassToken,
    required this.status,
    required this.checkedInAt,
    required this.feeAmount,
    required this.paymentStatus,
  });

  final String id;
  final String facilityId;
  final String facilityName;
  final String stayId;
  final String guestName;
  final String roomNumber;
  final DateTime? slotStart;
  final DateTime? slotEnd;
  final String qrPassToken;
  final String status;
  final DateTime? checkedInAt;
  final double feeAmount;
  final String paymentStatus;

  factory FacilityBooking.fromJson(Map<String, dynamic> json) {
    return FacilityBooking(
      id: asString(json['id']),
      facilityId: asString(json['facility_id']),
      facilityName: asString(json['facility_name']),
      stayId: asString(json['stay_id']),
      guestName: asString(json['guest_name']),
      roomNumber: asString(json['room_number']),
      slotStart: asDateTime(json['slot_start']),
      slotEnd: asDateTime(json['slot_end']),
      qrPassToken: asString(json['qr_pass_token']),
      status: asString(json['status']),
      checkedInAt: asDateTime(json['checked_in_at']),
      feeAmount: asDouble(json['fee_amount']),
      paymentStatus: asString(json['payment_status']),
    );
  }
}
