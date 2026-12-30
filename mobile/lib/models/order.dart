import '../core/utils/parsing.dart';

class OrderItemModel {
  const OrderItemModel({
    required this.id,
    required this.menuItemId,
    required this.name,
    required this.quantity,
    required this.unitPrice,
    required this.subtotal,
  });

  final String id;
  final String menuItemId;
  final String name;
  final int quantity;
  final double unitPrice;
  final double subtotal;

  factory OrderItemModel.fromJson(Map<String, dynamic> json) {
    return OrderItemModel(
      id: asString(json['id']),
      menuItemId: asString(json['menu_item_id']),
      name: asString(json['name']),
      quantity: asInt(json['quantity']),
      unitPrice: asDouble(json['unit_price']),
      subtotal: asDouble(json['subtotal']),
    );
  }
}

class OrderModel {
  const OrderModel({
    required this.id,
    required this.stayId,
    required this.roomId,
    required this.roomNumber,
    required this.guestName,
    required this.type,
    required this.status,
    required this.note,
    required this.totalAmount,
    required this.paymentStatus,
    required this.createdAt,
    required this.updatedAt,
    required this.items,
  });

  final String id;
  final String stayId;
  final String roomId;
  final String roomNumber;
  final String guestName;
  final String type;
  final String status;
  final String note;
  final double totalAmount;
  final String paymentStatus;
  final DateTime? createdAt;
  final DateTime? updatedAt;
  final List<OrderItemModel> items;

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    return OrderModel(
      id: asString(json['id']),
      stayId: asString(json['stay_id']),
      roomId: asString(json['room_id']),
      roomNumber: asString(json['room_number']),
      guestName: asString(json['guest_name']),
      type: asString(json['type']),
      status: asString(json['status']),
      note: asString(json['note']),
      totalAmount: asDouble(json['total_amount']),
      paymentStatus: asString(json['payment_status']),
      createdAt: asDateTime(json['created_at']),
      updatedAt: asDateTime(json['updated_at']),
      items: asMapList(json['items']).map(OrderItemModel.fromJson).toList(),
    );
  }

  bool get isRunnerActive => status == 'READY' || status == 'ON_THE_WAY';

  String? get nextRunnerStatus {
    if (status == 'READY') return 'ON_THE_WAY';
    if (status == 'ON_THE_WAY') return 'DELIVERED';
    return null;
  }

  String get runnerActionLabel {
    if (status == 'READY') return 'Accept';
    if (status == 'ON_THE_WAY') return 'Delivered';
    return 'Completed';
  }
}
