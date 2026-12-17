# Postman Collections — Sistem Pembukuan UMKM Pumpkinut Food

Folder ini berisi koleksi **Postman Collection v2.1** dan **Environment** resmi yang selaras dengan:
- [docs/API_CONTRACT.md](../API_CONTRACT.md) (`api/main.py` — FastAPI AI)
- [docs/INDIKATOR_SELESAI_BACKEND_API_KEUANGAN.md](../INDIKATOR_SELESAI_BACKEND_API_KEUANGAN.md) (Node.js/Express `/api/v1/...`)

## Daftar File

| File | Isi |
|---|---|
| `pumpkinut-ai-api.postman_collection.json` | Healthcheck, Demand Forecast, Sentiment Analysis, Smart Summary, & Auth Helper Supabase (+ seluruh negative cases `422`) |
| `pumpkinut-finance-v1.postman_collection.json` | 13 endpoint `/api/v1/...` Layanan Data Keuangan + Auth Helper Owner/Kasir + negative cases (`400`, `401`, `403`, `404`, `409`) |
| `pumpkinut-local.postman_environment.json` | Variabel server lokal (`127.0.0.1:8000` & `127.0.0.1:3000`) |
| `pumpkinut-production.postman_environment.json` | Template variabel deployment produksi / Vercel |

---

## Cara Memasukkan ke Aplikasi Postman Anda

### Opsi A — Import Langsung di Aplikasi Postman (Tercepat, 1 Klik)
1. Buka aplikasi **Postman** Anda.
2. Klik tombol **Import** di pojok kiri atas.
3. Pilih atau tarik (drag & drop) seluruh file `.json` dari folder `docs/postman/`.
4. Pilih Environment **Pumpkinut Food — Local** (atau **Production**) di pojok kanan atas Postman.
5. Jika menguji endpoint yang membutuhkan login (`POST /summary` dengan `SUPABASE_URL` aktif atau `/api/v1/...`), isi variabel `supabase_url`, `supabase_anon_key`, `owner_email`, `owner_password` di Environment, lalu jalankan request **0. Auth Helper → Login** (token otomatis tersimpan ke `access_token`).

### Opsi B — Push Otomatis ke Akun Postman via Postman API Key (PowerShell)
Jika ingin langsung mengunggah collection ke workspace Postman Cloud Anda dari terminal:

```powershell
$env:POSTMAN_API_KEY = "PMAK-xxxxxxxx"
$body = @{ collection = (Get-Content "docs/postman/pumpkinut-ai-api.postman_collection.json" -Raw | ConvertFrom-Json) } | ConvertTo-Json -Depth 50
Invoke-RestMethod -Method Post -Uri "https://api.getpostman.com/collections" -Headers @{ "X-Api-Key" = $env:POSTMAN_API_KEY; "Content-Type" = "application/json" } -Body $body
```

Ulangi dengan `pumpkinut-finance-v1.postman_collection.json` untuk mengunggah koleksi Finance v1.

---

## Menjalankan Uji Otomatis via Newman (CLI)

Pastikan server API AI (`api/main.py`) sedang berjalan di `http://127.0.0.1:8000`, lalu jalankan:

```powershell
# Jalankan folder 1–4 (tanpa Auth Helper jika SUPABASE_URL tidak diisi di lokal)
newman run docs/postman/pumpkinut-ai-api.postman_collection.json `
  -e docs/postman/pumpkinut-local.postman_environment.json `
  --folder "1. Health Check" `
  --folder "2. Demand Forecast (/predict/demand)" `
  --folder "3. Sentiment Analysis (/predict/sentiment)" `
  --folder "4. Smart Summary (/summary)"
```

Untuk koleksi Finance v1 (setelah server Node.js/Express berjalan di `http://127.0.0.1:3000`):

```powershell
newman run docs/postman/pumpkinut-finance-v1.postman_collection.json `
  -e docs/postman/pumpkinut-local.postman_environment.json
```
