import 'package:caelum_staff/app.dart';
import 'package:caelum_staff/core/config/app_config.dart';
import 'package:caelum_staff/core/network/api_client.dart';
import 'package:caelum_staff/models/order.dart';
import 'package:caelum_staff/models/room.dart';
import 'package:caelum_staff/models/staff_session.dart';
import 'package:caelum_staff/services/realtime_service.dart';
import 'package:caelum_staff/services/session_store.dart';
import 'package:caelum_staff/state/app_state.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

class _FakeApi extends ApiClient {
  _FakeApi(super.config, this.session);

  final StaffSession session;

  @override
  Future<StaffSession> login(String email, String password) async => session;

  @override
  Future<List<OrderModel>> fetchOrders() async => const [];

  @override
  Future<List<RoomModel>> fetchRooms() async => const [];
}

class _NoopRealtime extends RealtimeService {
  _NoopRealtime(super.config);

  @override
  void connect(String token) {}

  @override
  void disconnect() {}
}

StaffSession _session(String role) {
  return StaffSession(
    token: 'test-token',
    tokenType: 'Bearer',
    expiresAt: DateTime.now().add(const Duration(days: 1)),
    user: StaffUser(
      id: 'staff-1',
      name: 'Test Staff',
      email: 'staff@hotel.test',
      role: role,
    ),
  );
}

Future<AppState> _createState(String role) async {
  const config = AppConfig(
    apiBaseUrl: 'http://127.0.0.1:8080',
    wsBaseUrl: 'ws://127.0.0.1:8080',
  );
  final state = AppState(
    config: config,
    sessionStore: MemorySessionStore(),
    api: _FakeApi(config, _session(role)),
    realtime: _NoopRealtime(config),
  );
  await state.restore();
  return state;
}

void main() {
  testWidgets('login screen validates required fields', (tester) async {
    final state = await _createState('runner');
    var disposed = false;
    void disposeState() {
      if (disposed) return;
      disposed = true;
      state.dispose();
    }

    addTearDown(disposeState);
    await tester.pumpWidget(CaelumStaffApp(appState: state));
    await tester.pumpAndSettle();

    expect(find.text('Staff Portal'), findsOneWidget);
    final button = find.byKey(const Key('signInButton'));
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pump();

    expect(find.text('Enter your staff email.'), findsOneWidget);
    expect(find.text('Enter your password.'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    disposeState();
  });

  testWidgets('runner login shows tasks, scanner, and profile tabs', (
    tester,
  ) async {
    final state = await _createState('runner');
    var disposed = false;
    void disposeState() {
      if (disposed) return;
      disposed = true;
      state.dispose();
    }

    addTearDown(disposeState);
    await tester.pumpWidget(CaelumStaffApp(appState: state));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('emailField')),
      'runner@hotel.test',
    );
    await tester.enterText(
      find.byKey(const Key('passwordField')),
      'password123',
    );
    final button = find.byKey(const Key('signInButton'));
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();

    expect(find.text('Tasks'), findsOneWidget);
    expect(find.text('Scanner'), findsOneWidget);
    expect(find.text('Profile'), findsOneWidget);

    await tester.tap(find.text('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('On Duty'), findsOneWidget);
    expect(find.text('Facility QR Scanner'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    disposeState();
  });

  testWidgets('housekeeping login hides scanner tab', (tester) async {
    final state = await _createState('housekeeping');
    var disposed = false;
    void disposeState() {
      if (disposed) return;
      disposed = true;
      state.dispose();
    }

    addTearDown(disposeState);
    await tester.pumpWidget(CaelumStaffApp(appState: state));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('emailField')),
      'housekeeping@hotel.test',
    );
    await tester.enterText(
      find.byKey(const Key('passwordField')),
      'password123',
    );
    final button = find.byKey(const Key('signInButton'));
    await tester.ensureVisible(button);
    await tester.tap(button);
    await tester.pumpAndSettle();

    expect(find.text('Tasks'), findsOneWidget);
    expect(find.text('Scanner'), findsNothing);
    expect(find.text('Profile'), findsOneWidget);

    await tester.tap(find.text('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Facility QR Scanner'), findsOneWidget);
    expect(find.text('Unavailable'), findsOneWidget);

    await tester.pumpWidget(const SizedBox.shrink());
    disposeState();
  });
}
