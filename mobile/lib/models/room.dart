import '../core/utils/parsing.dart';

class RoomModel {
  const RoomModel({
    required this.id,
    required this.roomNumber,
    required this.floor,
    required this.roomType,
    required this.status,
    required this.ratePerNight,
    required this.createdAt,
  });

  final String id;
  final String roomNumber;
  final int floor;
  final String roomType;
  final String status;
  final double ratePerNight;
  final DateTime? createdAt;

  factory RoomModel.fromJson(Map<String, dynamic> json) {
    return RoomModel(
      id: asString(json['id']),
      roomNumber: asString(json['room_number']),
      floor: asInt(json['floor']),
      roomType: asString(json['room_type']),
      status: asString(json['status']).toUpperCase(),
      ratePerNight: asDouble(json['rate_per_night']),
      createdAt: asDateTime(json['created_at']),
    );
  }

  bool get needsCleaning => status == 'CLEANING';
}
