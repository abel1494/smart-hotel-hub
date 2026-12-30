import 'package:material_ui/material_ui.dart';

import '../core/theme/app_theme.dart';

class CaelumLogo extends StatelessWidget {
  const CaelumLogo({
    super.key,
    this.width = 72,
    this.letterColor = AppColors.primary,
    this.accentColor = AppColors.accent,
  });

  final double width;
  final Color letterColor;
  final Color accentColor;

  @override
  Widget build(BuildContext context) {
    final height = width * 80 / 72;
    return SizedBox(
      width: width,
      height: height,
      child: Stack(
        alignment: Alignment.center,
        children: [
          CustomPaint(
            size: Size(width, height),
            painter: _CaelumArchPainter(
              accentColor: accentColor,
              strokeWidth: width * 0.032,
            ),
          ),
          Padding(
            padding: EdgeInsets.only(right: width * 0.08, bottom: width * 0.02),
            child: Text(
              'C',
              style: TextStyle(
                fontFamily: 'Playfair',
                fontSize: width * 0.62,
                fontWeight: FontWeight.w700,
                height: 1,
                color: letterColor,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CaelumArchPainter extends CustomPainter {
  const _CaelumArchPainter({
    required this.accentColor,
    required this.strokeWidth,
  });

  final Color accentColor;
  final double strokeWidth;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final stroke = Paint()
      ..color = accentColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final left = w * 0.38;
    final right = w * 0.62;
    final center = w * 0.50;

    canvas.drawLine(Offset(left, h * 0.10), Offset(left, h * 0.88), stroke);
    canvas.drawLine(Offset(right, h * 0.10), Offset(right, h * 0.88), stroke);
    canvas.drawLine(Offset(center, h * 0.04), Offset(center, h * 0.96), stroke);

    final arch = Path()
      ..moveTo(left, h * 0.58)
      ..quadraticBezierTo(left, h * 0.43, center, h * 0.35)
      ..quadraticBezierTo(right, h * 0.43, right, h * 0.58);
    canvas.drawPath(arch, stroke);

    final innerArch = Path()
      ..moveTo(left, h * 0.70)
      ..quadraticBezierTo(left, h * 0.56, center, h * 0.47)
      ..quadraticBezierTo(right, h * 0.56, right, h * 0.70)
      ..close();
    canvas.drawPath(
      innerArch,
      Paint()..color = accentColor.withValues(alpha: 0.28),
    );
  }

  @override
  bool shouldRepaint(covariant _CaelumArchPainter oldDelegate) {
    return oldDelegate.accentColor != accentColor ||
        oldDelegate.strokeWidth != strokeWidth;
  }
}
