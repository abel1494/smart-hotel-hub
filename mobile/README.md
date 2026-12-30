# Caelum Staff

Flutter staff app for Caelum Urban Stay: staff login, live task inbox for room service and housekeeping, and QR pass verification for facility guards.

## Requirements

- Flutter 3.50+ / Dart 3.14+
- Running Caelum backend (`http://localhost:8080` for desktop/web, `http://10.0.2.2:8080` for Android emulator)
- Camera permission for QR scanning on a physical device or emulator with a camera

## Run

```bash
flutter pub get
flutter run
```

API hosts are derived automatically:

- Android: `http://10.0.2.2:8080`
- iOS simulator, desktop, web: `http://localhost:8080`
- WebSocket: same host, `/ws`

Override for a physical device or staging backend:

```bash
flutter run \
  --dart-define=API_BASE_URL=http://192.168.1.20:8080 \
  --dart-define=WS_BASE_URL=ws://192.168.1.20:8080
```

Seed staff accounts use password `password123`:

| Email | Role | Mobile experience |
| --- | --- | --- |
| `admin@hotel.test` | Administrator | Orders tasks + QR scanner + profile |
| `runner@hotel.test` | Room Service Runner | Orders tasks + QR scanner + profile |
| `housekeeping@hotel.test` | Housekeeping | Room turnover tasks + profile |
| `guard@hotel.test` | Facility Guard | QR scanner + profile |
| `frontoffice@hotel.test` | Front Office | Profile + web console guidance |
| `kitchen@hotel.test` | Kitchen | Profile + web console guidance |

## Features

- **Login**: email/password form, show/hide password, inline validation and API errors, secure session storage.
- **Tasks**: realtime refresh over WebSocket with debounce and pull-to-refresh.
  - Runner/Admin: room service orders in `READY` and `ON_THE_WAY`; actions `READY → ON_THE_WAY → DELIVERED`.
  - Housekeeping: rooms in `CLEANING`; action `CLEANING → AVAILABLE`.
  - SLA elapsed timer on order cards.
- **QR Scanner**: scans facility pass QR codes and verifies them via `POST /api/facilities/verify-qr`. Handles `VALID`, `ALREADY_USED`, `EXPIRED`, `CANCELLED`, `INVALID`, plus camera permission/start errors and retry.
- **Profile**: identity, on-duty toggle (pauses/resumes realtime), role access summary, server/session info, sign out confirmation.

## QR pass payload

The scanner accepts the raw `qr_pass_token`, JSON such as `{"qr_pass_token":"..."}`, or a URL containing the token in a query parameter or final path segment.

## Platform configuration

- Android: `INTERNET` and `CAMERA` permissions, cleartext HTTP enabled for local development in `android/app/src/main/AndroidManifest.xml`.
- iOS: `NSCameraUsageDescription` and development ATS allowances in `ios/Runner/Info.plist`.

Cleartext/arbitrary loads are for local development only; use HTTPS/WSS and tighten platform settings before production.

## Checks

```bash
dart format --output=none --set-exit-if-changed lib test
flutter analyze
flutter test
flutter build apk --debug
```

## Project layout

```text
lib/
  app.dart                 app bootstrap, splash, auth switch
  core/config/             API/WS base URL configuration
  core/network/            Dio client and API error mapping
  core/theme/              Caelum color and type system
  core/utils/              formatters, parsing, QR payload parsing
  models/                  session, orders, rooms, bookings, QR result
  screens/                 login, home shell, tasks, scanner, profile
  services/                secure session store, realtime WebSocket
  state/                   AppState auth/realtime state
  widgets/                 shared Caelum UI components
```
