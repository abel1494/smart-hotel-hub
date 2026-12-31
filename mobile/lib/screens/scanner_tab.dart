import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../core/network/api_client.dart';
import '../core/theme/app_theme.dart';
import '../core/utils/formatters.dart';
import '../core/utils/qr_payload.dart';
import '../models/qr_verification_result.dart';
import '../state/app_state.dart';
import '../widgets/app_button.dart';
import '../widgets/staff_app_bar.dart';

class ScannerTab extends StatefulWidget {
  const ScannerTab({super.key, required this.appState});

  final AppState appState;

  @override
  State<ScannerTab> createState() => _ScannerTabState();
}

class _ScannerTabState extends State<ScannerTab>
    with WidgetsBindingObserver, SingleTickerProviderStateMixin {
  final MobileScannerController _controller = MobileScannerController(
    autoStart: false,
    formats: const [BarcodeFormat.qrCode],
    detectionSpeed: DetectionSpeed.normal,
  );

  late final AnimationController _scanLineController;
  StreamSubscription<BarcodeCapture>? _barcodeSub;
  bool _processing = false;
  String? _apiError;
  String? _cameraStartError;
  QrVerificationResult? _result;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _scanLineController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2200),
    )..repeat(reverse: true);
    _subscribeBarcodes();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) unawaited(_startScanner());
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!_controller.value.hasCameraPermission) return;
    switch (state) {
      case AppLifecycleState.resumed:
        _subscribeBarcodes();
        if (!_controller.value.isStarting && !_controller.value.isRunning) {
          unawaited(_startScanner());
        }
      case AppLifecycleState.inactive:
        _cancelBarcodeSub();
        unawaited(_controller.stop());
      case AppLifecycleState.detached:
      case AppLifecycleState.hidden:
      case AppLifecycleState.paused:
        break;
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _cancelBarcodeSub();
    _scanLineController.dispose();
    unawaited(_controller.dispose());
    super.dispose();
  }

  void _subscribeBarcodes() {
    if (_barcodeSub != null) return;
    _barcodeSub = _controller.barcodes.listen(_handleCapture, onError: (_) {});
  }

  void _cancelBarcodeSub() {
    final sub = _barcodeSub;
    _barcodeSub = null;
    if (sub != null) unawaited(sub.cancel());
  }

  Future<void> _startScanner() async {
    try {
      await _controller.start();
      if (mounted && _cameraStartError != null) {
        setState(() => _cameraStartError = null);
      }
    } on MobileScannerException catch (error) {
      if (!mounted) return;
      setState(() => _cameraStartError = _describeCameraError(error));
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _cameraStartError = 'Unable to start the camera on this device.',
      );
    }
  }

  String _describeCameraError(MobileScannerException error) {
    switch (error.errorCode) {
      case MobileScannerErrorCode.permissionDenied:
        return 'Camera permission is required to scan QR passes. Enable camera access in device settings, then retry.';
      case MobileScannerErrorCode.unsupported:
        return 'Camera scanning is not supported on this device.';
      default:
        return 'Unable to run the camera. Close other camera apps and try again.';
    }
  }

  Future<void> _toggleTorch() async {
    try {
      await _controller.toggleTorch();
    } catch (_) {
      if (!mounted) return;
      _showSnack(
        'Unable to toggle the flashlight on this device.',
        isError: true,
      );
    }
  }

  void _handleCapture(BarcodeCapture capture) {
    if (_processing || _result != null || _apiError != null) return;
    String? raw;
    for (final barcode in capture.barcodes) {
      final value = barcode.rawValue;
      if (value != null && value.trim().isNotEmpty) {
        raw = value;
        break;
      }
    }
    if (raw == null) return;
    unawaited(_verifyRaw(raw));
  }

  Future<void> _verifyRaw(String raw) async {
    if (_processing) return;
    setState(() {
      _processing = true;
      _result = null;
      _apiError = null;
    });

    try {
      await _controller.stop();
    } catch (_) {}

    final token = extractQrPassToken(raw);
    if (token == null) {
      if (!mounted) return;
      setState(() {
        _processing = false;
        _result = QrVerificationResult.invalid(
          'This QR code does not contain a valid pass token.',
        );
      });
      return;
    }

    try {
      final result = await widget.appState.api.verifyQr(token);
      if (!mounted) return;
      setState(() {
        _result = result;
        _processing = false;
      });
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(() {
        _apiError = error.message;
        _processing = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _apiError = 'Unable to verify this pass right now. Check your connection and try again.';
        _processing = false;
      });
    }
  }

  Future<void> _scanNext() async {
    setState(() {
      _result = null;
      _apiError = null;
      _processing = false;
    });
    _subscribeBarcodes();
    await _startScanner();
  }

  void _showSnack(String message, {bool isError = false}) {
    final messenger = ScaffoldMessenger.of(context);
    messenger.hideCurrentSnackBar();
    messenger.showSnackBar(
      SnackBar(
        backgroundColor: isError ? AppColors.error : AppColors.primary,
        content: Text(
          message,
          style: AppTextStyles.body.copyWith(color: AppColors.onPrimary),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<MobileScannerState>(
      valueListenable: _controller,
      builder: (context, cameraState, _) {
        final torchOn = cameraState.torchState == TorchState.on;
        return Column(
          children: [
            StaffAppBar(
              status: widget.appState.wsStatus,
              trailing: Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: torchOn ? AppColors.accent : AppColors.secondary,
                  shape: BoxShape.circle,
                ),
                child: IconButton(
                  tooltip: torchOn
                      ? 'Turn flashlight off'
                      : 'Turn flashlight on',
                  onPressed: cameraState.isRunning ? _toggleTorch : null,
                  icon: Icon(
                    torchOn ? Icons.flashlight_on : Icons.flashlight_off,
                    color: torchOn
                        ? AppColors.onSurface
                        : AppColors.onSecondary,
                  ),
                  disabledColor: AppColors.outlineVariant,
                ),
              ),
            ),
            Expanded(
              child: ColoredBox(
                color: AppColors.primary,
                child: Column(
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(24, 16, 24, 0),
                      child: Column(
                        children: [
                          Text(
                            'Facility Pass Scanner',
                            textAlign: TextAlign.center,
                            style: AppTextStyles.label.copyWith(
                              fontSize: 17,
                              fontWeight: FontWeight.w700,
                              color: AppColors.onPrimary,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Meeting Pods · Co-Working · Rooftop Gym',
                            textAlign: TextAlign.center,
                            style: AppTextStyles.body.copyWith(
                              color: AppColors.accent,
                            ),
                          ),
                        ],
                      ),
                    ),
                    Expanded(
                      child: Center(
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 16,
                            vertical: 12,
                          ),
                          child: _buildViewfinder(cameraState),
                        ),
                      ),
                    ),
                    _ResultPanel(
                      processing: _processing,
                      result: _result,
                      apiError: _apiError,
                      cameraError: _currentCameraError(cameraState),
                      onScanNext: _scanNext,
                    ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  String? _currentCameraError(MobileScannerState cameraState) {
    final error = cameraState.error;
    if (error != null) return _describeCameraError(error);
    return _cameraStartError;
  }

  Widget _buildViewfinder(MobileScannerState cameraState) {
    final isScanning = !_processing && _result == null && _apiError == null;
    final cameraError = _currentCameraError(cameraState);

    return LayoutBuilder(
      builder: (context, constraints) {
        final shortestSide = constraints.maxWidth < constraints.maxHeight
            ? constraints.maxWidth
            : constraints.maxHeight;
        final side = shortestSide > 460 ? 460.0 : shortestSide;
        return SizedBox(
          width: side,
          height: side,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Positioned.fill(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(16),
                  child: ColoredBox(
                    color: AppColors.secondary,
                    child: MobileScanner(
                      controller: _controller,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error) => _CameraErrorView(
                        message: _describeCameraError(error),
                      ),
                    ),
                  ),
                ),
              ),
              if (_processing)
                Positioned.fill(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: ColoredBox(
                      color: AppColors.primary.withValues(alpha: 0.78),
                      child: const Center(
                        child: SizedBox(
                          width: 36,
                          height: 36,
                          child: CircularProgressIndicator(
                            strokeWidth: 3,
                            valueColor: AlwaysStoppedAnimation<Color>(
                              AppColors.accent,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                )
              else if (_result != null || _apiError != null)
                Positioned.fill(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(16),
                    child: ColoredBox(
                      color: AppColors.primary.withValues(alpha: 0.84),
                      child: Center(
                        child: Icon(
                          (_result?.isValid ?? false)
                              ? Icons.verified
                              : Icons.gpp_bad_outlined,
                          size: 64,
                          color: (_result?.isValid ?? false)
                              ? AppColors.accent
                              : AppColors.errorContainer,
                        ),
                      ),
                    ),
                  ),
                ),
              if (isScanning && cameraError == null)
                Positioned.fill(
                  child: IgnorePointer(
                    child: AnimatedBuilder(
                      animation: _scanLineController,
                      builder: (context, _) {
                        final y = -0.72 + (_scanLineController.value * 1.44);
                        return Align(
                          alignment: Alignment(0, y),
                          child: Container(
                            height: 2,
                            margin: const EdgeInsets.symmetric(horizontal: 20),
                            decoration: BoxDecoration(
                              color: AppColors.accent,
                              boxShadow: [
                                BoxShadow(
                                  color: AppColors.accent.withValues(
                                    alpha: 0.65,
                                  ),
                                  blurRadius: 8,
                                  spreadRadius: 1,
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ),
              Positioned.fill(
                child: IgnorePointer(
                  child: CustomPaint(painter: const _CornerBracketsPainter()),
                ),
              ),
              if (isScanning && cameraError == null)
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 10,
                  child: Center(
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.primary.withValues(alpha: 0.72),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        'Align QR pass inside frame',
                        style: AppTextStyles.labelSm.copyWith(
                          color: AppColors.onPrimary,
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _ResultPanel extends StatelessWidget {
  const _ResultPanel({
    required this.processing,
    required this.result,
    required this.apiError,
    required this.cameraError,
    required this.onScanNext,
  });

  final bool processing;
  final QrVerificationResult? result;
  final String? apiError;
  final String? cameraError;
  final VoidCallback onScanNext;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: const BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: AppColors.outlineVariant,
              borderRadius: BorderRadius.circular(999),
            ),
          ),
          const SizedBox(height: 12),
          if (processing)
            const _PanelMessage(
              icon: Icons.hourglass_top_outlined,
              title: 'Verifying pass…',
              message: 'Checking this QR pass with the hotel server.',
              showSpinner: true,
            )
          else if (result != null)
            _buildResult(result!)
          else if (apiError != null)
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _ResultBanner(
                  background: AppColors.errorContainer,
                  foreground: AppColors.onErrorContainer,
                  icon: Icons.error_outline,
                  title: 'Verification Failed',
                  message: apiError!,
                ),
                const SizedBox(height: 12),
                AppButton(
                  label: 'Scan Next Pass',
                  icon: Icons.qr_code_scanner,
                  onPressed: onScanNext,
                ),
              ],
            )
          else if (cameraError != null)
            Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _ResultBanner(
                  background: AppColors.warningContainer,
                  foreground: AppColors.onWarningContainer,
                  icon: Icons.no_photography_outlined,
                  title: 'Camera Unavailable',
                  message: cameraError!,
                ),
                const SizedBox(height: 12),
                AppButton(
                  label: 'Retry Camera',
                  icon: Icons.refresh,
                  onPressed: onScanNext,
                ),
              ],
            )
          else
            const _PanelMessage(
              icon: Icons.qr_code_scanner,
              title: 'Ready to scan',
              message: "Point the camera at the guest's facility QR pass.",
            ),
        ],
      ),
    );
  }

  Widget _buildResult(QrVerificationResult value) {
    late final Color background;
    late final Color foreground;
    late final IconData icon;
    late final String title;
    late final String message;

    final booking = value.booking;
    final facility = booking?.facilityName.trim() ?? '';
    final slot = formatSlotRange(booking?.slotStart, booking?.slotEnd);

    switch (value.status) {
      case 'VALID':
        background = AppColors.successContainer;
        foreground = AppColors.onSuccessContainer;
        icon = Icons.verified;
        final facilityLabel = facility.isEmpty ? 'Facility access' : facility;
        title = 'Valid Access — $facilityLabel — $slot';
        final guest = booking?.guestName.trim() ?? '';
        final room = booking?.roomNumber.trim() ?? '';
        final parts = <String>[
          if (guest.isNotEmpty) guest,
          if (room.isNotEmpty) 'Room $room',
        ];
        message = parts.isEmpty
            ? 'Checked in at ${formatTime(value.checkedInAt ?? booking?.checkedInAt)}.'
            : parts.join(' · ');
      case 'ALREADY_USED':
        background = AppColors.warningContainer;
        foreground = AppColors.onWarningContainer;
        icon = Icons.history;
        title = 'Already Used';
        final usedAt = value.checkedInAt ?? booking?.checkedInAt;
        message = usedAt == null
            ? 'This pass has already been used. Direct guest to Front Desk if a new pass is needed.'
            : 'Checked in at ${formatTime(usedAt)}. Direct guest to Front Desk if a new pass is needed.';
      case 'EXPIRED':
        background = AppColors.errorContainer;
        foreground = AppColors.onErrorContainer;
        icon = Icons.schedule;
        title = 'Expired Pass';
        message = value.reason?.trim().isNotEmpty == true
            ? value.reason!.trim()
            : 'This pass is outside its booked slot window. Direct guest to Front Desk to renew.';
      case 'CANCELLED':
        background = AppColors.errorContainer;
        foreground = AppColors.onErrorContainer;
        icon = Icons.block;
        title = 'Cancelled Pass';
        message = 'This booking was cancelled and can no longer be used.';
      default:
        background = AppColors.errorContainer;
        foreground = AppColors.onErrorContainer;
        icon = Icons.gpp_bad_outlined;
        title = 'Invalid Pass';
        message = value.error?.trim().isNotEmpty == true
            ? value.error!.trim()
            : 'QR pass not found. Check the pass and try again.';
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ResultBanner(
          background: background,
          foreground: foreground,
          icon: icon,
          title: title,
          message: message,
        ),
        const SizedBox(height: 12),
        AppButton(
          label: 'Scan Next Pass',
          icon: Icons.qr_code_scanner,
          onPressed: onScanNext,
        ),
      ],
    );
  }
}

class _ResultBanner extends StatelessWidget {
  const _ResultBanner({
    required this.background,
    required this.foreground,
    required this.icon,
    required this.title,
    required this.message,
  });

  final Color background;
  final Color foreground;
  final IconData icon;
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 24, color: foreground),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTextStyles.title.copyWith(color: foreground),
                ),
                const SizedBox(height: 4),
                Text(
                  message,
                  style: AppTextStyles.body.copyWith(color: foreground),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PanelMessage extends StatelessWidget {
  const _PanelMessage({
    required this.icon,
    required this.title,
    required this.message,
    this.showSpinner = false,
  });

  final IconData icon;
  final String title;
  final String message;
  final bool showSpinner;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: AppColors.surfaceContainer,
            shape: BoxShape.circle,
          ),
          child: showSpinner
              ? const Padding(
                  padding: EdgeInsets.all(12),
                  child: CircularProgressIndicator(strokeWidth: 2.5),
                )
              : Icon(icon, size: 22, color: AppColors.secondary),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title, style: AppTextStyles.title),
              const SizedBox(height: 3),
              Text(
                message,
                style: AppTextStyles.body.copyWith(
                  color: AppColors.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _CameraErrorView extends StatelessWidget {
  const _CameraErrorView({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return ColoredBox(
      color: AppColors.secondary,
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(
                Icons.camera_alt_outlined,
                size: 40,
                color: AppColors.accent,
              ),
              const SizedBox(height: 10),
              Text(
                message,
                textAlign: TextAlign.center,
                style: AppTextStyles.body.copyWith(
                  color: AppColors.onSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _CornerBracketsPainter extends CustomPainter {
  const _CornerBracketsPainter();

  @override
  void paint(Canvas canvas, Size size) {
    const inset = 4.0;
    const length = 32.0;
    const radius = 6.0;
    final paint = Paint()
      ..color = AppColors.accent
      ..style = PaintingStyle.stroke
      ..strokeWidth = 4
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final path = Path()
      ..moveTo(inset, inset + length)
      ..lineTo(inset, inset + radius)
      ..quadraticBezierTo(inset, inset, inset + radius, inset)
      ..lineTo(inset + length, inset)
      ..moveTo(size.width - inset - length, inset)
      ..lineTo(size.width - inset - radius, inset)
      ..quadraticBezierTo(
        size.width - inset,
        inset,
        size.width - inset,
        inset + radius,
      )
      ..lineTo(size.width - inset, inset + length)
      ..moveTo(size.width - inset, size.height - inset - length)
      ..lineTo(size.width - inset, size.height - inset - radius)
      ..quadraticBezierTo(
        size.width - inset,
        size.height - inset,
        size.width - inset - radius,
        size.height - inset,
      )
      ..lineTo(size.width - inset - length, size.height - inset)
      ..moveTo(inset + length, size.height - inset)
      ..lineTo(inset + radius, size.height - inset)
      ..quadraticBezierTo(
        inset,
        size.height - inset,
        inset,
        size.height - inset - radius,
      )
      ..lineTo(inset, size.height - inset - length);

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _CornerBracketsPainter oldDelegate) => false;
}
