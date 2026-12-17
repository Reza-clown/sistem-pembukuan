# Kontrak API Model AI

Kontrak antara tim Data Science / AI (notebook, `ai/api/`) dan tim Full-stack (web) untuk fitur AI di dashboard Pumpkinut.

Model tersedia lewat dua jalur yang memakai file model yang sama (`public/model/`):

- **REST API FastAPI** (`ai/api/`, bagian 5): `POST /predict/demand`, `POST /predict/sentiment`, `POST /summary` (Smart Summary, Gemini). Swagger UI di `/docs`.
- **Di browser** dengan TensorFlow.js (bagian 1–3): file statis yang di-deploy bersama web dan dua fungsi service yang dipanggil komponen React.

Kalau notebook mengubah fitur atau format, kontrak ini, test di `src/utils/*.test.js`, dan `ai/api/test_api.py` ikut diubah.

## 1. Endpoint file model (GET, statis)

| Endpoint | Isi | Dibuat oleh |
|---|---|---|
| `GET /model/demand/model.json` | Topologi + manifest bobot (format TF.js *layers-model*) | `ai/notebooks/modelling.ipynb` |
| `GET /model/demand/group1-shard1of1.bin` | Bobot float32 little-endian | `ai/notebooks/modelling.ipynb` |
| `GET /model/demand/meta.json` | Metadata fitur (lihat 1a) | `ai/notebooks/modelling.ipynb` |
| `GET /model/sentiment/model.json` | Topologi + manifest bobot | `ai/notebooks/sentimen.ipynb` |
| `GET /model/sentiment/group1-shard1of1.bin` | Bobot float32 little-endian | `ai/notebooks/sentimen.ipynb` |
| `GET /model/sentiment/meta.json` | Metadata tokenisasi (lihat 1b) | `ai/notebooks/sentimen.ipynb` |

### 1a. `demand/meta.json`

```json
{
  "products": ["Brownies", "Eggroll", "Kecimpring", "Opak", "Stik"],
  "mean": [3.1, 3.1, 3.1, 3.1],
  "std": [2.4, 2.4, 2.4, 2.4],
  "testMae": 1.6,
  "dispersion": 1.5,
  "rangeQuantiles": [0.1, 0.9],
  "rangeCoverage": 0.88,
  "stockCoverage": 0.89
}
```

`products` urut abjad dan menentukan urutan one-hot produk. `mean`/`std` untuk `[lag_1, lag_7, lag_14, roll_7]`. `dispersion` = `k` binomial negatif (varians = rata-rata + rata-rata² / k), `rangeQuantiles` = persentil bawah dan atas rentang, `rangeCoverage` = porsi produk-hari data uji yang masuk rentang, `stockCoverage` = porsi produk-hari data uji yang penjualannya tidak melebihi batas atas (saran stok cukup). Angka di atas hanya contoh bentuk; nilai asli ditulis notebook.

**Input model:** tensor `float32 [n, 18]`, satu baris per produk:

| Kolom | Isi |
|---|---|
| 0–3 | `lag_1`, `lag_7`, `lag_14`, `roll_7` (unit terjual), dinormalisasi `(x - mean) / std` |
| 4–10 | hari dalam minggu, one-hot, Senin = 0 |
| 11–12 | `sin(2π·bulan/12)`, `cos(2π·bulan/12)` |
| 13–17 | produk, one-hot sesuai urutan `products` |

**Output model:** `float32 [n, 1]`, perkiraan unit terjual (≥ 0).

### 1b. `sentiment/meta.json`

```json
{
  "labels": ["negative", "neutral", "positive"],
  "maxLen": 100,
  "negators": ["tidak", "tak", "..."],
  "testMacroF1": 0.8,
  "vocab": ["<pad>", "<unk>", "yang", "tidak_ada", "..."]
}
```

**Input model:** tensor `int32 [n, maxLen]`. Teks → huruf kecil → karakter selain `a-z0-9` jadi spasi → pecah per kata → kata di `negators` digabung dengan kata sesudahnya (`tidak jelek` → `tidak_jelek`) → indeks di `vocab` (tidak ada = 1) → potong/pad dengan 0 di akhir sampai `maxLen`.

**Output model:** `float32 [n, 3]`, probabilitas softmax sesuai urutan `labels`.

## 2. Fungsi service (dipanggil komponen web)

### `fetchDemandForecast()` → `src/services/demandForecastService.js`

Request: tanpa argumen. Mengambil penjualan 15 hari terakhir dari tabel Supabase `transactions` (`type = 'income'`, `status != 'cancelled'`) lalu memprediksi **hari ini (WIB)**.

Response (resolve):

```json
{
  "date": "2026-12-05",
  "testMae": 1.6,
  "rangeCoverage": 0.88,
  "stockCoverage": 0.89,
  "hasHistory": true,
  "items": [{ "name": "Brownies", "qty": 3.4, "low": 0, "high": 8 }]
}
```

`hasHistory: false` berarti tidak ada penjualan dalam 14 hari terakhir. Prediksi tetap dikembalikan, tetapi UI memberi peringatan.

`low`/`high` = rentang unit terjual (persentil `rangeQuantiles` binomial negatif dengan rata-rata `qty` dan `k = dispersion`). `high` dipakai UI sebagai saran stok. Keduanya tidak ada kalau `meta.json` belum punya `dispersion`.

### `predictSentiment(text)` → `src/services/sentimentService.js`

Request: `text` (string, 1–1000 karakter, minimal 2 kata).

Response (resolve):

```json
{
  "label": "positive",
  "confidence": 0.91,
  "probabilities": { "negative": 0.04, "neutral": 0.05, "positive": 0.91 },
  "unknownRatio": 0.1,
  "testMacroF1": 0.8
}
```

`unknownRatio` = porsi kata yang tidak ada di kosakata. Di atas 0.5, UI memberi tahu bahwa hasilnya kurang bisa dipercaya.

## 3. Kode error

Kedua fungsi menolak (reject) dengan `ModelError` (`src/lib/tfModel.js`) yang punya `err.code`. Pesan untuk pengguna diambil dari `getModelErrorMessage(err, 'ID' | 'EN')`, jadi komponen tidak pernah menampilkan pesan teknis mentah.

| Kode | Kapan | Pesan ke pengguna (ID) | Bisa dicoba lagi |
|---|---|---|---|
| `INPUT_EMPTY` | Teks kosong / hanya spasi | Tulis ulasannya dulu. | Tidak, perbaiki input |
| `INPUT_TOO_SHORT` | Kurang dari 2 kata (mis. hanya emoji) | Ulasan terlalu pendek. Tulis minimal 2 kata. | Tidak, perbaiki input |
| `INPUT_TOO_LONG` | Lebih dari 1000 karakter | Ulasan terlalu panjang. Maksimal 1000 karakter. | Tidak, perbaiki input |
| `MODEL_TIMEOUT` | File model belum selesai dimuat dalam 20 detik (koneksi lambat) | Model AI terlalu lama dimuat. Periksa koneksi internet lalu coba lagi. | Ya |
| `MODEL_LOAD_FAILED` | `model.json`/`meta.json`/bobot gagal diunduh atau rusak | Model AI gagal dimuat. Coba lagi beberapa saat lagi. | Ya |
| `DATA_FETCH_FAILED` | Query Supabase gagal (jaringan, RLS) | Data penjualan gagal diambil dari database. Coba lagi. | Ya |
| `PREDICTION_FAILED` | Model melempar error atau menghasilkan NaN/Infinity | Model AI gagal memproses data. Coba lagi. | Ya |

Kegagalan muat model **tidak di-cache**: memanggil fungsi lagi (tombol "Coba lagi") benar-benar mengunduh ulang.

## 4. Menjaga kontrak tetap sinkron

`node --test src/utils/` menjalankan test parity. Notebook menulis contoh input + output Python ke `src/utils/*.fixture.json`, dan test memastikan fitur, tokenisasi, dan prediksi TF.js di JavaScript sama dengan di Python. Kalau salah satu sisi berubah tanpa yang lain, test ini gagal.

## 5. REST API (FastAPI, `ai/api/main.py`)

Base URL lokal: `http://localhost:8000`. Frontend membaca alamatnya dari `VITE_API_URL`. Semua request/response JSON. Dokumentasi interaktif (OpenAPI/Swagger): `GET /docs`, skema mentah: `GET /openapi.json`.

### `GET /health`

```json
{ "status": "ok", "genai_configured": true }
```

### `POST /predict/demand`

Request: `date` opsional (kosong = hari ini WIB), `sales` = penjualan 14 hari sebelumnya, boleh per transaksi (dijumlahkan per produk per hari).

```json
{ "date": "2026-11-01", "sales": [{ "date": "2026-10-31", "product": "Eggroll", "qty": 4 }] }
```

Response 200: sama dengan `fetchDemandForecast()` di bagian 2.

### `POST /predict/sentiment`

Request: `{ "text": "brownies nya enak banget" }`. Response 200: sama dengan `predictSentiment()` di bagian 2. Aturan validasi dan kode `INPUT_*` sama dengan bagian 3.

### `POST /summary` (Smart Summary, Gemini)

Request: `period` (`YYYY-MM`) dan transaksi bulan itu (tanpa yang dibatalkan dan tanpa data demo). Transaksi di luar `period` diabaikan.

Header `Authorization: Bearer <access token Supabase>` wajib kalau server mengisi `SUPABASE_URL` (endpoint ini memakai kuota Gemini, jadi hanya pengguna yang login). Token dicek ke `{SUPABASE_URL}/auth/v1/user`. Token kosong atau tidak valid → `401 AUTH_REQUIRED`; Supabase tidak bisa dihubungi → `503 AUTH_UNAVAILABLE`. Tanpa `SUPABASE_URL` (test, pengembangan lokal) pengecekan dilewati.

```json
{
  "period": "2026-10",
  "transactions": [
    { "date": "2026-10-31", "type": "income", "category": "Penjualan Eggroll", "product": "Eggroll", "qty": 4, "amount": 72000, "channel": "Shopee" },
    { "date": "2026-10-25", "type": "expense", "category": "Bahan Baku", "amount": 572600 }
  ]
}
```

Response 200:

```json
{
  "period": "2026-10",
  "summary": "Oktober 2026 untung Rp3,1 juta ...\nTemuan:\n- ...\nSaran:\n- ...",
  "model": "gemini-flash-lite-latest",
  "metrics": {
    "total_income": 7612000, "total_expense": 4528650, "profit": 3083350, "profit_margin_pct": 40.51,
    "sales_transactions": 165,
    "products": { "Eggroll": { "revenue": 3420000, "qty": 190 } },
    "channels": { "Toko Fisik": { "revenue": 3300000, "transactions": 90, "avg_per_transaction": 36667 } },
    "expense_categories": { "Bahan Baku": { "amount": 2100000 } },
    "revenue_by_weekday": { "Senin": 512000 },
    "raw_material_share_pct": 46.4, "raw_material_alert": true
  }
}
```

Angka di contoh hanya bentuk. `metrics` dihitung server (bukan oleh Gemini). Bulan tanpa transaksi langsung dijawab tanpa memanggil Gemini.

### Kode error REST API

Semua error: `{ "error": { "code": "...", "message": "pesan untuk pengguna" } }`. Error Gemini di `/summary` juga membawa `metrics`, jadi UI tetap bisa menampilkan angka.

| HTTP | Kode | Kapan |
|---|---|---|
| 401 | `AUTH_REQUIRED` | `/summary` tanpa token login Supabase yang valid (hanya kalau `SUPABASE_URL` diisi) |
| 503 | `AUTH_UNAVAILABLE` | `/summary`: Supabase tidak bisa dihubungi untuk mengecek token |
| 422 | `INPUT_INVALID` | Body tidak sesuai skema (tanggal salah, qty negatif, `period` bukan `YYYY-MM`) |
| 422 | `INPUT_EMPTY` / `INPUT_TOO_SHORT` / `INPUT_TOO_LONG` | Teks ulasan tidak valid (bagian 3) |
| 500 | `PREDICTION_FAILED` | Model menghasilkan NaN/Infinity |
| 503 | `GENAI_NOT_CONFIGURED` | `GEMINI_API_KEY` belum diisi di server |
| 503 | `GENAI_QUOTA` | Gemini membalas 429 (kuota gratis habis) |
| 504 | `GENAI_TIMEOUT` | Gemini tidak menjawab dalam 20 detik |
| 502 | `GENAI_FAILED` | Error lain dari Gemini, atau jawaban kosong/diblokir filter |

Kode tambahan di sisi web (`src/services/smartSummaryService.js`): `API_NOT_CONFIGURED` (`VITE_API_URL` kosong), `API_UNREACHABLE` (server mati/CORS), `API_TIMEOUT` (lebih dari 30 detik), `DATA_FETCH_FAILED`.
