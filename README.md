# Caelum Urban Stay

**A modern full-stack hotel management platform for frictionless guest service, room service coordination, and Express Folio billing.**

Caelum Urban Stay connects guests, front office staff, kitchen teams, runners, housekeeping, and facility guards in one real-time system. Guests sign in with a room number and PIN delivered by email, order food, drinks, and amenities directly to their room, book shared facilities with one-time QR passes, and review their room charges without waiting at the front desk.

The platform replaces fragmented WhatsApp requests, paper tickets, and manual folio reconciliation with a unified **Charge to Room / Express Folio** workflow. Orders and stay charges are consolidated against the active stay, while every department receives the right task in real time.

---

## Key Features

### Admin & KDS Web Dashboard (`web/`)

https://github.com/user-attachments/assets/6b138908-d913-4b93-a4a3-19a2205277c3

- **Room & Stay Management**: Room inventory, room status updates, guest check-in, check-out, and active stay tracking.
- **Catalog Management**: Create, edit, toggle availability, and organize items across **Food**, **Drinks**, and **Amenities** categories.
- **Kitchen Display System (KDS)**: Real-time order queue with `Pending → Cooking → Ready` workflow, ticket timers, and room/guest details.
- **Facilities & Bookings**: Manage bookable facilities such as meeting pods, co-working desks, and the gym, including capacity and time-slot bookings.
- **Express Folio & Check-Out**: Consolidated room charges for orders and facility bookings, payment status updates, and checkout handling with active-order checks.

### Guest PWA (`web/app/guest/`)

- **Room Number + PIN Login**: Passwordless guest access using a 6-digit PIN sent to the email registered for the active stay.
- **Charge to Room Ordering**: Browse Food, Drinks, and Amenities, add inline item notes, review a mini receipt confirmation before submitting, and track order status in real time.
- **Order Cancellation**: Cancel orders while they are still pending, before kitchen preparation begins.
- **Facility Booking with One-Time QR Pass**: Reserve available facility slots and receive a single-use QR pass for entry validation.
- **Express Folio**: View current room charges, order totals, facility charges, payment status, and stay details from a mobile-first interface.

### Staff App (`mobile/`)

- **Role-Based Mobile Workspace**: Email/password login, secure session storage, realtime WebSocket updates, pull-to-refresh task lists, and profile controls.
- **Runner**: Manage order deliveries from the task inbox with live status progression `READY → ON_THE_WAY → DELIVERED`, including elapsed-time indicators.
- **Housekeeping**: Receive room turnover tasks for rooms marked `CLEANING` and complete them with `CLEANING → AVAILABLE`.
- **Facility Guard**: Scan guest One-Time QR Passes with the camera scanner and validate `VALID`, `ALREADY_USED`, `EXPIRED`, `CANCELLED`, and `INVALID` results.
- **Admin**: Access task inbox, QR scanner, and profile tools from the mobile app alongside the full web console.
- **Amenities Routing**: Amenity-only orders are routed separately from kitchen tickets and delivered directly through the runner workflow.

---

## Architecture & Tech Stack

| Layer | Technologies |
| --- | --- |
| **Backend** | Go, Gin, PostgreSQL, `sqlc`, Redis, RabbitMQ, WebSockets, Mailpit |
| **Web Frontend** | Next.js App Router, React, TypeScript, Tailwind CSS |
| **Mobile App** | Flutter, Dart, Dio, `mobile_scanner`, `flutter_secure_storage`, `web_socket_channel` |
| **Infrastructure** | Docker, Docker Compose, PostgreSQL, Redis, RabbitMQ, Mailpit |

### How the pieces connect

- The **Go API** is the single source of truth for rooms, stays, catalog items, orders, facility bookings, and folios.
- **PostgreSQL** stores transactional data and applies schema migrations automatically at backend startup.
- **Redis** handles guest PIN sessions and short-lived operational state.
- **RabbitMQ** publishes domain events such as order, room, menu, and facility updates.
- **WebSockets** push realtime updates to the Admin/KDS web app, Guest PWA, and Staff App.
- **Mailpit** captures outbound development emails so guest PINs can be tested locally without an external mail provider.

---

## Role-Based Access Control (RBAC)

| Role | Primary Interface | Access & Responsibilities |
| --- | --- | --- |
| `admin` | Admin Web Console + Staff App | Full access to overview, rooms/stays, catalog CRUD, KDS orders, facilities/bookings, folio/checkout, mobile tasks, and QR verification. |
| `front_office` | Admin Web Console | Overview, room inventory, check-in/check-out, active stays, catalog, facilities, bookings, and Express Folio. |
| `kitchen` | KDS Web Console | Live kitchen order queue, order status progression, and catalog availability toggles. |
| `runner` | Staff App | Assigned delivery tasks, order status updates, QR scanner, and profile. |
| `housekeeping` | Staff App | Room turnover tasks for rooms in `CLEANING` status and profile. |
| `facility_guard` | Staff App | One-Time QR Pass scanning and validation, plus profile. |
| `guest` | Guest PWA | PIN login, catalog browsing, Charge to Room ordering, pending order cancellation, facility booking, QR pass access, and Express Folio. |

All API routes enforce authentication and role checks; guest sessions are scoped to their active stay.

---

## Getting Started (Local Development)

### Prerequisites

- Docker
- Docker Compose
- Flutter (optional, only needed to run the Staff App locally)

### 1. Start the platform

```bash
cp .env.example .env
docker compose up -d --build
```

The backend runs database migrations and loads the demo seed data automatically on startup.

### 2. Open the applications

| Service | URL |
| --- | --- |
| Admin & KDS Web Console | http://localhost:3000/login |
| Guest PWA | http://localhost:3000/guest/login |
| Backend API | http://localhost:8080 |
| API Health Check | http://localhost:8080/health |
| Mailpit (development inbox) | http://localhost:8026 |
| RabbitMQ Management | http://localhost:15673 |

### 3. Demo accounts

All seeded staff accounts use the demo password `password123`.

| Email | Role |
| --- | --- |
| `admin@hotel.test` | `admin` |
| `frontoffice@hotel.test` | `front_office` |
| `kitchen@hotel.test` | `kitchen` |
| `housekeeping@hotel.test` | `housekeeping` |
| `runner@hotel.test` | `runner` |
| `guard@hotel.test` | `facility_guard` |

To test the Guest PWA:

1. Sign in to the Admin Web Console as `admin@hotel.test`.
2. Check in a guest to an available room using an email address you can access in Mailpit.
3. Open Mailpit at http://localhost:8026 and read the 6-digit guest PIN.
4. Sign in to the Guest PWA with the room number and PIN.

### 4. Run the Staff App (optional)

```bash
cd mobile
flutter pub get
flutter run
```

The Android emulator connects to the host backend at `http://10.0.2.2:8080`; iOS simulator and desktop use `http://localhost:8080`. For a physical device, pass your machine's LAN address:

```bash
flutter run \
  --dart-define=API_BASE_URL=http://192.168.1.20:8080 \
  --dart-define=WS_BASE_URL=ws://192.168.1.20:8080
```

See [`mobile/README.md`](mobile/README.md) for mobile-specific setup and platform notes.

---

## Project Structure

```text
.
├── backend/                      # Go API, migrations, queries, and realtime hub
│   ├── cmd/server/               # Application entrypoint
│   ├── internal/
│   │   ├── auth/                 # Staff and guest authentication/RBAC
│   │   ├── dbgen/                # sqlc-generated database code
│   │   ├── events/               # RabbitMQ event definitions and publisher
│   │   ├── guest/                # Guest PIN session service
│   │   ├── handler/              # HTTP handlers
│   │   ├── mailer/               # Transactional email delivery
│   │   ├── realtime/             # WebSocket hub and role filters
│   │   └── server/               # Router and server wiring
│   ├── migrations/               # Versioned PostgreSQL migrations and seed data
│   ├── queries/                  # sqlc query definitions
│   └── sqlc.yaml
├── web/                          # Next.js Admin/KDS console and Guest PWA
│   ├── app/
│   │   ├── (console)/            # Admin and KDS routes
│   │   ├── guest/                # Guest PWA routes
│   │   └── login/                # Staff login
│   ├── components/               # Shared UI, modals, shells, and providers
│   ├── hooks/                    # Realtime hooks
│   └── lib/                      # API client, types, formatting, role helpers
├── mobile/                       # Flutter Staff App
│   ├── lib/
│   │   ├── core/                 # Config, networking, theme, utilities
│   │   ├── models/               # Session, order, room, booking models
│   │   ├── screens/              # Login, tasks, scanner, profile, shell
│   │   ├── services/             # Session storage and WebSocket service
│   │   ├── state/                # Application auth and realtime state
│   │   └── widgets/              # Shared UI components
│   └── test/                     # Widget and utility tests
├── docs/                         # Product specification and design references
├── infra/                        # Docker Compose infrastructure services
├── docker-compose.yml            # Root compose entrypoint
└── .env.example                  # Local environment configuration example
```

---

## Screenshots

| Admin & KDS Dashboard | Guest PWA | Staff App |
| :---: | :---: | :---: |
| ![Admin and KDS dashboard](docs/screenshots/admin-kds.png) | ![Guest PWA interface](docs/screenshots/guest-pwa.png) | ![Flutter staff app](docs/screenshots/staff-app.png) |
