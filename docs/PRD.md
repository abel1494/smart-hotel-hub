# PRD: Smart Hotel Guest & Operations Hub

**Versi:** 2.0 (Final MVP Scope)  
**Status:** Siap Implementasi  
**Arsitektur:** Monorepo / Multi-Client (1 Backend Pusat + Web/PWA + Mobile App Flutter)

---

## 1. Latar Belakang & Masalah Nyata
Di industri perhotelan modern (terutama hotel bisnis & *staycation* yang menyediakan *co-working space* atau fasilitas bersama), tamu dan staf menghadapi beberapa kendala operasional yang nyata:
1. **Hambatan Pengalaman Tamu (Friction):** Tamu enggan mengunduh aplikasi hanya untuk memesan makanan atau meminta handuk, sehingga tetap bergantung pada telepon kamar.
2. **Penyalahgunaan QR Kamar:** QR statis yang difoto tamu lama berpotensi disalahgunakan setelah *check-out* atau menyebabkan tagihan nyangkut ke sesi tamu berikutnya.
3. **Pesanan Nyasar & Bottleneck Divisi:** Pesanan makanan dan permintaan *housekeeping* yang masuk ke satu kanal resepsionis membuat dapur atau staf lapangan terlambat menerima tugas.
4. **Rebutan Fasilitas (*Double-Booking*):** Dua kamar memesan slot jam yang sama untuk *meeting pod* / *co-working* / *gym* secara bersamaan (*race condition*).
5. **Pesanan Ganda akibat Koneksi Wi-Fi:** Sinyal Wi-Fi kamar yang tidak stabil membuat tamu menekan tombol "Pesan" berkali-kali sehingga tagihan terduplikasi.

---

## 2. Tujuan Produk & Metrik Keberhasilan
* **Zero-Download Guest Experience:** Tamu dapat mengakses seluruh layanan kamar dalam **< 3 detik** hanya dengan *scan* QR dari kamera bawaan HP melalui **PWA (Next.js)**.
* **Zero Race Condition:** Tidak ada *double-booking* fasilitas maupun duplikasi tagihan pada skenario *concurrent request*.
* **Async Real-Time Routing:** Pemisahan otomatis pesanan makanan (ke Dapur) dan permintaan *housekeeping* (ke Aplikasi Flutter Staf) dengan pembaruan status ke layar tamu dalam **< 2 detik**.

---

## 3. Pengguna, Platform & Peran (Roles)

| Role | Platform | Tech Stack | Tanggung Jawab Utama |
| :--- | :--- | :--- | :--- |
| **Tamu Hotel (Guest)** | **Mobile-First Web (PWA)** | Next.js (TypeScript) | *Scan* QR kamar, pesan *room service*, minta *amenities*, *booking* fasilitas/*co-working*, pantau status & lihat *folio* tagihan. |
| **Front Office / Admin** | **Web Dashboard** | Next.js (TypeScript) | Kelola *check-in / check-out*, *generate* & *revoke* sesi QR kamar, kelola katalog menu/fasilitas, pantau seluruh transaksi & okupansi. |
| **Tim Dapur (Kitchen)** | **Web KDS (Tablet View)** | Next.js (TypeScript) | Menerima antrean pesanan makanan/minuman secara *real-time* dan memperbarui status (`Pending` -> `Cooking` -> `Ready`). |
| **Staf Lapangan** (*Housekeeping, Runner, Facility Guard*) | **Mobile App (Android/iOS)** | **Flutter (Dart)** | Menerima notifikasi tugas masuk secara *real-time*, *scan* **QR Pass** tamu di pintu *co-working*/fasilitas, memperbarui status penyelesaian tugas. |

---

## 4. Fitur Utama (MVP Scope)

### A. Modul Sesi Kamar & Keamanan (*Dynamic QR Session*)
* QR fisik di meja kamar hanya berisi `room_id` statis.
* Saat tamu **Check-In** di Web Admin, sistem membuat `session_token` unik yang disimpan di **PostgreSQL** dan **Redis** (`session:{room_id}` dengan status `ACTIVE`).
* Saat tamu **Check-Out**, token langsung dihapus/di-*revoke* dari Redis sehingga QR kamar otomatis terkunci dan tidak dapat digunakan untuk memesan dari luar hotel.

### B. Modul Room Service & Housekeeping (*Async Event Routing*)
* Tamu mengirim pesanan makanan/minuman dan/atau permintaan *amenities* (handuk, air mineral, *cleaning*) dari satu antarmuka PWA.
* Setiap *request* pembuatan order wajib menyertakan header **`Idempotency-Key`** (disimpan sementara di Redis) untuk mencegah pesanan ganda akibat Wi-Fi putus-nyambung.
* Backend memublikasikan *event* ke **RabbitMQ** berdasarkan kategori:
  * `order.food` -> diteruskan ke layar **Kitchen Display System (KDS)** di Web.
  * `request.housekeeping` -> diteruskan ke aplikasi **Mobile Flutter (Staf Lapangan)**.
* Perubahan status pesanan dikirim secara *real-time* ke layar tamu via **WebSocket**.

### C. Modul Facility & Co-Working Booking (*Anti Double-Booking*)
* Tamu melihat slot waktu yang tersedia untuk *private meeting pod*, *co-working desk*, atau *gym*.
* Saat tamu menekan "Book", backend menggunakan **Redis Distributed Lock (`SETNX`)** untuk menjamin hanya satu tamu yang mendapatkan slot tersebut pada waktu bersamaan.
* Jika berhasil, tamu menerima **QR Pass sementara** di layar PWA untuk ditunjukkan di lokasi dan di-*scan* oleh *Facility Guard* menggunakan aplikasi **Flutter**.

### D. Aplikasi Mobile Staf Lapangan (Flutter)
* **Login Staf & Role Filtering:** Menampilkan tab tugas sesuai peran (*Housekeeping*, *Room Service Runner*, atau *Facility Guard*).
* **Real-Time Task Inbox:** Daftar tugas baru masuk secara instan melalui **WebSocket** lengkap dengan nomor kamar, catatan tamu, dan timer SLA.
* **Status Update:** Tombol cepat untuk memperbarui progres (`Diterima` -> `Sedang Dikerjakan/Diantar` -> `Selesai`).
* **QR Pass Scanner:** Menggunakan kamera HP (`mobile_scanner`) untuk memvalidasi **QR Pass** fasilitas tamu (valid/expired/sudah digunakan) langsung ke API Golang.

### E. Modul Express Folio (Transparansi Tagihan)
* Tamu dapat melihat rincian seluruh pesanan *room service* dan biaya fasilitas berbayar yang menempel pada sesi kamar aktif sebelum melakukan *check-out*.

---

## 5. Di Luar Lingkup (Out of Scope — v1)
Agar proyek selesai terukur dan tidak melebar:
* Integrasi *payment gateway* nyata (cukup simulasi pencatatan tagihan ke *folio* kamar).
* Integrasi perangkat keras kunci pintu fisik (IoT *smart lock*).
* Dukungan multi-cabang/multi-hotel (*multi-tenant*).

---

## 6. Arsitektur & Tech Stack
* **Backend API:** **Golang (Gin Framework)** — RESTful API + WebSocket Hub.
* **Database:** **PostgreSQL** — penyimpanan relasional permanen (`rooms`, `stays`, `menu_items`, `orders`, `order_items`, `facilities`, `facility_bookings`, `staff_users`).
* **Caching & Concurrency:** **Redis** — validasi *active session* QR kamar, *distributed lock* (`SETNX`) untuk booking fasilitas, dan *idempotency key* untuk pesanan.
* **Message Broker:** **RabbitMQ** — *routing* asinkron *event* pesanan ke antrean Dapur (`order.food`) dan Staf Lapangan (`request.housekeeping`).
* **Web & PWA (Tamu, Admin, KDS):** **Next.js (TypeScript)** + Tailwind CSS + TanStack Query.
* **Mobile App (Staf Lapangan):** **Flutter (Dart)** + `dio` (HTTP Client) + `mobile_scanner` (QR Scanner) + `web_socket_channel` (Real-Time Update).
* **Infrastructure:** **Docker & Docker Compose** (menjalankan PostgreSQL, Redis, RabbitMQ, dan Backend Golang dengan satu perintah).

---

## 7. Struktur Monorepo
```text
smart-hotel-hub/
├── docs/
│   └── PRD.md                 # Acuan utama proyek
├── infra/
│   └── docker-compose.yml     # PostgreSQL, Redis, RabbitMQ
├── backend/                   # Golang (Gin) + Clean Architecture
├── web/                       # Next.js (PWA Tamu, Admin, KDS)
├── mobile/                    # Flutter (App Staf Lapangan)
└── README.md
```

---

## 8. Alur Data & Endpoint API Utama (High-Level)

| Aktor | Aksi | Endpoint Utama | Mekanisme Teknis |
| :--- | :--- | :--- | :--- |
| **Admin (Web)** | Check-in Tamu | `POST /api/stays/check-in` | Simpan ke Postgres & set `session:{room_id}` di Redis. |
| **Tamu (PWA)** | Validasi QR Kamar | `GET /api/rooms/:id/session` | Cek token aktif di Redis sebelum membuka katalog. |
| **Tamu (PWA)** | Pesan Makan / Housekeeping | `POST /api/orders` | Cek `Idempotency-Key` di Redis -> Simpan DB -> Publish ke RabbitMQ -> Broadcast WS. |
| **Tamu (PWA)** | Booking Co-Working | `POST /api/facilities/book` | *Acquire* Redis Lock (`SETNX`) -> Cek DB -> Simpan -> Return `qr_pass_token`. |
| **Staf (Flutter)** | Update Status Tugas | `PATCH /api/orders/:id/status` | Update status di DB -> Broadcast WS ke layar tamu & admin. |
| **Staf (Flutter)** | Scan QR Pass Fasilitas | `POST /api/facilities/verify-qr` | Validasi `qr_pass_token` (cek aktif/expired/sudah *check-in*). |
| **Admin (Web)** | Check-out Tamu | `POST /api/stays/check-out` | Hapus `session:{room_id}` di Redis -> Tutup *folio* kamar. |

---

## 9. Strategi Git Branching & Tahapan Implementasi
Menggunakan pola **GitHub Flow** (`main` stabil + branch fitur `feat/<nama-fitur>`):
1. `chore/initial-setup` — Struktur folder monorepo (`backend/`, `web/`, `mobile/`, `infra/`) dan `docker-compose.yml`.
2. `feat/db-schema-migrations` — Skema SQL PostgreSQL + seed data dummy.
3. `feat/room-session-auth` — API `check-in`, `check-out`, dan validasi `session_token` QR kamar di Redis.
4. `feat/room-service-orders` — API order + `Idempotency-Key` (Redis) + RabbitMQ publisher & worker (`order.food` vs `request.housekeeping`).
5. `feat/facility-booking-lock` — API booking co-working/gym + Redis Distributed Lock (`SETNX`) + generate & verifikasi `qr_pass_token`.
6. `feat/realtime-websocket` — WebSocket Hub di Golang untuk broadcast status ke KDS, tamu, dan staf lapangan.
7. `feat/web-admin-kds` — Dashboard Front Office & Kitchen Display System (KDS) di Next.js.
8. `feat/web-guest-pwa` — Tampilan mobile-first PWA untuk tamu (QR kamar, room service, booking, folio).
9. `feat/mobile-staff-flutter` — Aplikasi Flutter untuk staf (login, inbox tugas real-time, update status, QR Pass Scanner).