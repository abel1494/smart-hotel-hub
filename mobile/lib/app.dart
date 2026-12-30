import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'core/config/app_config.dart';
import 'core/theme/app_theme.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'services/session_store.dart';
import 'state/app_state.dart';
import 'widgets/caelum_logo.dart';

class CaelumStaffApp extends StatefulWidget {
  const CaelumStaffApp({super.key, this.appState});

  final AppState? appState;

  @override
  State<CaelumStaffApp> createState() => _CaelumStaffAppState();
}

class _CaelumStaffAppState extends State<CaelumStaffApp> {
  late final AppState _appState;
  late final bool _ownsState;

  @override
  void initState() {
    super.initState();
    _ownsState = widget.appState == null;
    _appState =
        widget.appState ??
        AppState(
          config: AppConfig.fromEnvironment(),
          sessionStore: SecureSessionStore(),
        );
    if (_ownsState) {
      unawaited(_appState.restore());
    }
  }

  @override
  void dispose() {
    if (_ownsState) _appState.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Caelum Staff',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      home: AnimatedBuilder(
        animation: _appState,
        builder: (context, _) {
          if (_appState.initializing) {
            return const _SplashScreen();
          }
          final session = _appState.session;
          if (session == null) {
            return LoginScreen(
              key: const ValueKey('loginScreen'),
              appState: _appState,
            );
          }
          return HomeShell(
            key: ValueKey('homeShell-${session.user.id}'),
            appState: _appState,
          );
        },
      ),
    );
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.primary,
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const CaelumLogo(width: 72, letterColor: AppColors.onPrimary),
            const SizedBox(height: 10),
            Text(
              'CAELUM',
              style: AppTextStyles.displayMobile.copyWith(
                letterSpacing: 5.5,
                color: AppColors.onPrimary,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'STAFF PORTAL',
              style: AppTextStyles.labelSm.copyWith(
                letterSpacing: 3.5,
                color: AppColors.accent,
              ),
            ),
            const SizedBox(height: 28),
            const SizedBox(
              width: 26,
              height: 26,
              child: CircularProgressIndicator(
                strokeWidth: 2.5,
                valueColor: AlwaysStoppedAnimation<Color>(AppColors.accent),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
