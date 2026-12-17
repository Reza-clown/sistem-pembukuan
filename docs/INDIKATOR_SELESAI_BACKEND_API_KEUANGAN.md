# Indikator Selesai (Definition of Done) — Pengembangan Backend RESTful API Layanan Data Keuangan

Dokumen ini menjadi acuan **indikator selesai (Definition of Done / DoD)** untuk pengembangan layanan backend RESTful API berbasis **Node.js + Express** dengan pola URL berversi **`/api/v1/...`** pada modul **Layanan Data Keuangan** Sistem Pembukuan UMKM Pumpkinut Food.

Sebuah fitur atau rilis backend dinyatakan **SELESAI** apabila seluruh kriteria wajib di bawah ini telah terpenuhi dan dapat diverifikasi.

---

## 1. Arsitektur, Struktur Proyek, & Versioning URL

- [ ] Server dibangun menggunakan **Node.js** dan **Express** dengan pemisahan layer yang jelas: `routes/`, `controllers/`, `services/`, `repositories/` (atau akses DB), `middlewares/`, dan `validators/`.
- [ ] Seluruh endpoint publik menggunakan prefix versi **`/api/v1/`** secara konsisten (contoh: `/api/v1/transactions`, `/api/v1/finance/summary`).
- [ ] Tersedia endpoint pemeriksaan kesehatan server: `GET /api/v1/health` yang mengembalikan status aplikasi, koneksi database, dan versi API (`200 OK` jika sehat, `503 Service Unavailable` jika DB bermasalah).
- [ ] Konfigurasi lingkungan dipisahkan melalui `.env` (port, koneksi database/Supabase, CORS origin, JWT secret/JWKS) dan dilengkapi `.env.example` tanpa nilai rahasia.

---

## 2. Cakupan Endpoint Layanan Data Keuangan (`/api/v1/...`)

Seluruh kebutuhan operasional dan pelaporan keuangan terpenuhi melalui endpoint RESTful yang jelas:

| Domain | Method & Endpoint | Fungsi Utama |
|---|---|---|
| **Health** | `GET /api/v1/health` | Cek status server & koneksi database |
| **Transaksi** | `GET /api/v1/transactions` | Daftar transaksi (filter periode, jenis, metode, pencarian, urutan, pagination) |
| **Transaksi** | `GET /api/v1/transactions/:id` | Detail 1 transaksi beserta item & info pembayaran |
| **Transaksi** | `POST /api/v1/transactions` | Catat transaksi baru (`income` / `expense`) + potong stok otomatis untuk penjualan |
| **Transaksi** | `PATCH /api/v1/transactions/:id` | Edit data transaksi aktif (mencatat jejak audit) |
| **Transaksi** | `POST /api/v1/transactions/:id/void` | Membatalkan transaksi (*Void*) dengan alasan wajib (tanpa menghapus permanen) |
| **Ringkasan & Laba Rugi** | `GET /api/v1/finance/summary` | Total pendapatan, pengeluaran, profit, margin %, dan perbandingan periode |
| **Pos Keuangan** | `GET /api/v1/finance/accounts` | Daftar pos keuangan (pemasukan & pengeluaran seller) teragregasi per periode |
| **Detail Pos** | `GET /api/v1/finance/accounts/:id` | Ringkasan pos, transaksi sumber, dan status rekonsiliasi |
| **Jurnal Koreksi** | `POST /api/v1/finance/adjustments` | Menambah/mengurangi koreksi nominal akun dengan nomor bukti & alasan wajib |
| **Valuasi Stok** | `GET /api/v1/finance/inventory-valuation` | Total stok tersedia, nilai aset modal, potensi pendapatan, & status menipis/habis |
| **Analitik Pelanggan** | `GET /api/v1/finance/customer-analytics` | Komposisi omzet pelanggan terdaftar vs umum & Top 5 pelanggan periode aktif |
| **Ekspor Laporan** | `GET /api/v1/finance/export` | Ekspor data keuangan terfilter (`format=csv\|xlsx\|pdf`) |

- [ ] Seluruh endpoint di atas aktif, merespons sesuai kontrak, dan mendukung filter periode berbasis **WIB (`Asia/Jakarta`)** (`all`, `day`, `month`, `year`, `custom` dengan `start_date` & `end_date`).

---

## 3. Standar Request, Response, & Penanganan Error

- [ ] **Format respons sukses konsisten**, termasuk metadata pagination pada endpoint daftar:
  ```json
  {
    "success": true,
    "data": {},
    "meta": {
      "page": 1,
      "limit": 10,
      "total": 125,
      "totalPages": 13
    }
  }
  ```
- [ ] **Format respons error seragam** di seluruh endpoint (tidak pernah membocorkan stack trace ke klien di mode produksi):
  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Nominal transaksi harus lebih besar dari 0.",
      "details": [{ "field": "amount", "issue": "must be > 0" }]
    }
  }
  ```
- [ ] **HTTP Status Code digunakan secara tepat:**
  - `200 OK` — baca/ubah/void berhasil
  - `201 Created` — pembuatan transaksi atau jurnal koreksi berhasil
  - `400 Bad Request` — format/validasi input salah
  - `401 Unauthorized` — token tidak ada, tidak valid, atau kedaluwarsa
  - `403 Forbidden` — role/izin pengguna tidak mencukupi
  - `404 Not Found` — ID transaksi/pos tidak ditemukan
  - `409 Conflict` — konflik status (mis. mencoba me-void transaksi yang sudah void, atau stok tidak cukup)
  - `422 Unprocessable Entity` — pelanggaran aturan bisnis
  - `500 Internal Server Error` — kegagalan tak terduga di server
- [ ] Setiap payload (`body`, `query`, `params`) divalidasi di layer middleware menggunakan schema validator (mis. **Zod**, **Joi**, atau **express-validator**) sebelum masuk ke controller/service.
- [ ] Tersedia global error-handling middleware dan handler `404` untuk route yang tidak dikenal.

---

## 4. Integritas Data Keuangan & Database

- [ ] **Akurasi perhitungan:** Seluruh nominal Rupiah disimpan dan dihitung secara presisi (integer Rupiah / `NUMERIC` database), tanpa galat pembulatan *floating-point*.
- [ ] **Aturan Laba Rugi konsisten:** `Profit = Total Pendapatan - Total Pengeluaran`; transaksi berstatus `cancelled` / `void` **tidak pernah** masuk perhitungan pendapatan, pengeluaran, maupun profit.
- [ ] **Transaksi atomik (ACID):** Pencatatan penjualan, pengurangan stok, dan pencatatan mutasi stok dijalankan dalam satu transaksi database — jika salah satu gagal, seluruh perubahan di-*rollback*.
- [ ] **Jejak Audit (Audit Trail):** Setiap aksi *edit*, *void*, dan *jurnal koreksi* mencatat `actor_id`, `timestamp (WIB)`, `reason`, serta nilai sebelum & sesudah perubahan.
- [ ] **Idempotensi & anti-duplikasi:** Pencegahan input ganda untuk transaksi kasir/koreksi (mis. lewat validasi nomor nota unik atau header `Idempotency-Key` bila diterapkan).

---

## 5. Autentikasi, Otorisasi (RBAC), & Keamanan

- [ ] Semua endpoint `/api/v1/finance/*` dan `/api/v1/transactions/*` dilindungi autentikasi **Bearer JWT** (terintegrasi dengan Supabase Auth atau penyedia auth sistem).
- [ ] **Otorisasi berbasis peran & izin (RBAC)** ditegakkan di sisi server (bukan hanya di frontend):
  - `owner`: akses penuh ke seluruh endpoint keuangan, koreksi, void, dan ekspor.
  - `cashier`: hanya boleh akses endpoint sesuai izin aktif (`create` & `view` transaksi; **ditolak `403`** pada laporan keuangan, koreksi, atau ekspor bila izin tidak diaktifkan).
- [ ] Middleware keamanan aktif: `helmet` (HTTP security headers), `cors` (whitelist origin frontend), batas ukuran body JSON (`express.json({ limit: '1mb' })`), dan `rate-limit` pada endpoint sensitif.
- [ ] Query database menggunakan *parameterized queries* / ORM / query builder (bebas SQL Injection).

---

## 6. Pengujian Otomatis (Testing & Verifikasi)

- [ ] Tersedia test otomatis (menggunakan **Jest** / **Vitest** / `node:test` + **Supertest**) yang dapat dijalankan dengan satu perintah (mis. `npm test`).
- [ ] **Unit test** mencakup logika inti perhitungan keuangan: total pendapatan, pengeluaran, profit, margin %, filter periode WIB, dan pengecualian transaksi *void*.
- [ ] **Integration test** mencakup minimal skenario berikut untuk setiap endpoint utama:
  - [ ] Happy path (`200` / `201`) dengan verifikasi struktur JSON & nilai kalkulasi.
  - [ ] Validasi gagal (`400`) untuk nominal negatif/nol, tanggal tidak valid, atau field wajib kosong.
  - [ ] Keamanan akses: tanpa token (`401`) dan role tidak berwenang (`403`).
  - [ ] Edge case: data kosong, ID tidak ditemukan (`404`), dan void transaksi ganda (`409`).
- [ ] Seluruh test lulus **100%** (0 failed) dan hasil perhitungan agregat bulanan cocok dengan data acuan pembukuan (selisih **Rp 0**).

---

## 7. Dokumentasi API & Observabilitas

- [ ] Spesifikasi **OpenAPI 3.0** (`openapi.yaml` / `swagger.json`) tersedia dan dapat diakses interaktif via **Swagger UI** (mis. `GET /api/v1/docs`).
- [ ] Dokumentasi memuat contoh request, contoh response sukses, daftar kode error, dan cara menyertakan header `Authorization: Bearer <token>`.
- [ ] **Structured logging** aktif (mis. `pino` / `winston` + `morgan`) mencatat `requestId`, method, path, status code, durasi respons (ms), dan error (tanpa mencatat password atau token rahasia).

---

## 8. Kesiapan Integrasi Frontend & Deployment

- [ ] Lulus linting/formatting tanpa error (`npm run lint`).
- [ ] Server dapat dijalankan secara lokal dengan instruksi jelas di `README.md` (`npm install` &rarr; salin `.env.example` &rarr; `npm run dev`).
- [ ] Teruji terhubung end-to-end dengan frontend React (`VITE_API_URL`) untuk halaman **Dashboard**, **Catat Transaksi**, **Riwayat Transaksi**, dan **Laporan Keuangan**.
- [ ] Siap di-deploy ke lingkungan staging/produksi (graceful shutdown saat `SIGINT`/`SIGTERM`, variabel environment terdokumentasi, tanpa kredensial hardcode di repositori).

---

## Ringkasan Checklist Cepat (Sign-Off)

| Kategori | Status | Bukti Verifikasi |
|---|---|---|
| Versioning `/api/v1/...` & Healthcheck | [ ] | `GET /api/v1/health` &rarr; `200 OK` |
| Endpoint CRUD Transaksi, Void, & Laporan | [ ] | Seluruh endpoint berjalan sesuai tabel Bagian 2 |
| Validasi & Error Envelope Seragam | [ ] | Response `400`/`401`/`403`/`404`/`409` konsisten |
| Integritas Data & Audit Trail | [ ] | Kalkulasi Laba Rugi selisih Rp 0 & void tercatat |
| Auth JWT & RBAC (`owner` vs `cashier`) | [ ] | Test `401` & `403` lulus |
| Unit & Integration Test | [ ] | `npm test` lulus 100% |
| Dokumentasi OpenAPI / Swagger UI | [ ] | Dapat dibuka & dicoba di `/api/v1/docs` |
| Integrasi Frontend & Siap Deploy | [ ] | Teruji dari UI & lulus `npm run lint` |
