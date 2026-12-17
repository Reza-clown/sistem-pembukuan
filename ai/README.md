# Model AI dan REST API

Pada bagian ini terdapat notebook untuk **melatih** model, dataset sentimen, dan **REST API** (FastAPI) yang menyajikan model serta Smart Summary Gemini. Hasil evaluasi lengkap tiap model ada di [README utama](../README.md#model-1-prediksi-penjualan-harian).

## Tiga fitur AI

| Fitur | Model | Dipakai di | Dijalankan oleh |
| :--- | :--- | :--- | :--- |
| **Prediksi penjualan harian** + saran stok | MLP 2 lapis (Keras), loss Poisson. MAE uji 2,4 pcs | Dashboard → kartu prediksi | Browser (TF.js) dan `POST /predict/demand` |
| **Sentimen ulasan** (positif / netral / negatif) | Bidirectional LSTM (Keras). Akurasi uji 0,826, macro F1 0,770 | Dashboard → cek sentimen | Browser (TF.js) dan `POST /predict/sentiment` |
| **Smart Summary bulanan** | Angka dihitung kode, teks ditulis Gemini | Dashboard → kartu Smart Summary | `POST /summary` (butuh API) |

## Alur kerja

```text
data-science/dataset/transaksi_bersih.csv ──► notebooks/modelling.ipynb ──┐
ai/dataset/smsa/*.tsv ──────────────────────► notebooks/sentimen.ipynb ───┤
                                                                          ▼
                                        public/model/{demand,sentiment}/  (format TF.js)
                                           │                       │
                              browser: src/lib/tfModel.js    api/inference.py (numpy)
                                           │                       │
                                   Dashboard web          REST API /predict/*
```

1. **Notebook** melatih model, mengujinya di data uji yang disisihkan, lalu mengekspor model ke `public/model/`. Hasil evaluasinya ditulis otomatis ke README utama.
2. **Browser** memuat model itu dengan TensorFlow.js, jadi prediksi penjualan dan sentimen tetap jalan tanpa server.
3. **API** memuat file model yang **sama** dan menjalankannya dengan numpy. Server jadi ringan (tanpa TensorFlow) dan muat di hosting gratis.
4. **Test parity** memastikan ketiganya (Keras, TF.js, numpy) memberi hasil yang sama.

## Isi folder

| Path | Untuk apa |
| :--- | :--- |
| `notebooks/modelling.ipynb` | Model utama: prediksi unit terjual per produk per hari. Data dari `data-science/dataset/`, dibandingkan dengan 3 baseline (MAE, RMSE, Bias), plus rentang prediksi untuk saran stok |
| `notebooks/sentimen.ipynb` | Model sentimen: tokenisasi + gabung kata negasi, tuning BiGRU vs BiLSTM, evaluasi per kelas |
| `notebooks/ml_utils.py` | Helper notebook: ekspor model ke format TF.js dan menulis blok hasil ke README |
| `notebooks/requirements.txt` | Library untuk melatih (TensorFlow, pandas, scikit-learn, ...) |
| `dataset/smsa/` | Dataset SmSA (IndoNLU): ulasan berbahasa Indonesia berlabel, sudah dibagi train/valid/test |
| `api/main.py` | Aplikasi FastAPI: endpoint, validasi input, format error, CORS, dan cek login Supabase untuk `/summary` |
| `api/inference.py` | Menjalankan model hasil ekspor dengan numpy (Embedding, Dense, Bidirectional LSTM/GRU), plus fitur prediksi penjualan yang sama persis dengan notebook |
| `api/summary.py` | Smart Summary: `compute_metrics` menghitung angka bulanan, `ask_gemini` meminta Gemini menuliskan ringkasan + saran |
| `api/test_api.py` | Test API: endpoint, error, hasil numpy = hasil Keras, dan angka Smart Summary = rekap bulanan tim DS |
| `api/.env.example` | Contoh konfigurasi API. Salin ke `api/.env` (tidak ikut di-commit) |
| `api/requirements.txt` | Library API (FastAPI, uvicorn, numpy) |

File lain di luar folder ini yang terkait:

| Path | Untuk apa |
| :--- | :--- |
| `public/model/demand/`, `public/model/sentiment/` | Model hasil ekspor (`model.json`, bobot `.bin`, `meta.json` berisi kosakata/fitur) |
| `src/services/demandForecastService.js`, `sentimentService.js`, `smartSummaryService.js` | Pemanggil fitur AI dari dashboard |
| `src/utils/demandForecast.js`, `sentiment.js` | Preprocessing di browser, harus sama dengan notebook (diuji oleh `*.test.js` + `*.fixture.json`) |
| `docs/API_CONTRACT.md` | Kontrak lengkap: endpoint, format input/output, kode error |

## Endpoint API

| Endpoint | Isi |
| :--- | :--- |
| `GET /health` | Cek server hidup |
| `POST /predict/demand` | Riwayat penjualan → prediksi unit terjual + rentang per produk |
| `POST /predict/sentiment` | Satu ulasan → label + probabilitas tiap kelas |
| `POST /summary` | Transaksi satu bulan → angka bulan itu + ringkasan Gemini (pengguna harus login) |

Dokumentasi interaktif (Swagger) ada di <http://localhost:8000/docs> saat API berjalan.

## Menjalankan

API (dari root repository):

```bash
uv pip install -p .venv/bin/python -r ai/api/requirements.txt
cp ai/api/.env.example ai/api/.env      # isi GEMINI_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY
cd ai/api && ../../.venv/bin/uvicorn main:app --reload --port 8000
```

Melatih ulang model (Python 3.10–3.12):

```bash
uv pip install -p .venv/bin/python -r ai/notebooks/requirements.txt
```

Buka notebook, pilih kernel `.venv`, lalu **Run All**. Model di `public/model/`, fixture test di `src/utils/`, dan blok hasil di README utama akan diperbarui otomatis.

Test setelah melatih ulang:

```bash
node --test src/utils/                            # browser (TF.js) = Python
cd ai/api && ../../.venv/bin/pytest -q && cd -    # API (numpy) = Python
```

## Catatan

- GRU harus memakai `reset_after=False`, karena TF.js belum mendukung `reset_after=True` (bawaan Keras).
- Kalau menambah jenis layer baru ke model, `api/inference.py` juga harus bisa menjalankannya. Kalau belum, API akan menolak memuat model dengan pesan `layer ... is not supported`.
- Kunci Gemini HANYA ada di `api/.env` (server)
