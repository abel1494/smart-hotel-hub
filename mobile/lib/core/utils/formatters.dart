String twoDigits(int value) => value.toString().padLeft(2, '0');

String formatTime(DateTime? value) {
  if (value == null) return '--:--';
  final local = value.toLocal();
  return '${twoDigits(local.hour)}:${twoDigits(local.minute)}';
}

String formatShortDateTime(DateTime? value) {
  if (value == null) return '—';
  final local = value.toLocal();
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return '${local.day} ${months[local.month - 1]} · ${formatTime(local)}';
}

String formatSlotRange(DateTime? start, DateTime? end) {
  if (start == null || end == null) return 'Slot time unavailable';
  final localStart = start.toLocal();
  final localEnd = end.toLocal();
  final sameDay =
      localStart.year == localEnd.year &&
      localStart.month == localEnd.month &&
      localStart.day == localEnd.day;
  if (sameDay) {
    return '${formatTime(localStart)}–${formatTime(localEnd)}';
  }
  return '${formatShortDateTime(localStart)}–${formatShortDateTime(localEnd)}';
}

String formatElapsed(DateTime? startedAt, {DateTime? now}) {
  if (startedAt == null) return '00:00';
  final current = now ?? DateTime.now();
  final diff = current.difference(startedAt.toLocal());
  final totalSeconds = diff.isNegative ? 0 : diff.inSeconds;
  final hours = totalSeconds ~/ 3600;
  final minutes = (totalSeconds % 3600) ~/ 60;
  final seconds = totalSeconds % 60;
  if (hours > 0) {
    return '${twoDigits(hours)}:${twoDigits(minutes)}:${twoDigits(seconds)}';
  }
  return '${twoDigits(minutes)}:${twoDigits(seconds)}';
}

String formatInitials(String name) {
  final parts = name
      .trim()
      .split(RegExp(r'\s+'))
      .where((part) => part.isNotEmpty)
      .toList();
  if (parts.isEmpty) return 'ST';
  if (parts.length == 1) {
    final word = parts.first;
    return word.substring(0, word.length >= 2 ? 2 : 1).toUpperCase();
  }
  return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
}

String formatRole(String role) {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'front_office':
      return 'Front Office';
    case 'kitchen':
      return 'Kitchen';
    case 'housekeeping':
      return 'Housekeeping';
    case 'runner':
      return 'Room Service Runner';
    case 'facility_guard':
    case 'guard':
      return 'Facility Guard';
    default:
      return _titleCase(role);
  }
}

String orderStatusLabel(String status) {
  switch (status) {
    case 'PENDING':
      return 'Pending';
    case 'PLACED':
      return 'Placed';
    case 'COOKING':
      return 'Cooking';
    case 'READY':
      return 'Ready for Delivery';
    case 'ON_THE_WAY':
      return 'On The Way';
    case 'DELIVERED':
      return 'Delivered';
    case 'DONE':
      return 'Completed';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return _titleCase(status);
  }
}

String roomStatusLabel(String status) {
  switch (status) {
    case 'VACANT':
      return 'Vacant';
    case 'OCCUPIED':
      return 'Occupied';
    case 'CLEANING':
      return 'Cleaning';
    case 'AVAILABLE':
      return 'Available';
    case 'MAINTENANCE':
      return 'Maintenance';
    default:
      return _titleCase(status);
  }
}

String roomTypeLabel(String type) {
  switch (type.toLowerCase()) {
    case 'standard':
      return 'Standard Room';
    case 'deluxe':
      return 'Deluxe Room';
    case 'suite':
      return 'Suite';
    default:
      return _titleCase(type);
  }
}

String _titleCase(String value) {
  if (value.isEmpty) return value;
  return value
      .split(RegExp(r'[_\s]+'))
      .where((part) => part.isNotEmpty)
      .map(
        (part) => '${part[0].toUpperCase()}${part.substring(1).toLowerCase()}',
      )
      .join(' ');
}
