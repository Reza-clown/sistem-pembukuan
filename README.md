<div align="center">
  <img src="public/logo-pumpkinut.png" alt="Logo Pumpkinut Food" width="96" />
  <h1>Sistem Pembukuan UMKM Pumpkinut Food</h1>
  <p><strong>Aplikasi pembukuan dengan prediksi penjualan, analisis sentimen, dan ringkasan AI untuk pemilik usaha</strong><br/>Capstone Asah 2026 · Tim A26-CS100</p>
  <p>
    <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
    <img src="https://img.shields.io/badge/TensorFlow.js-4-FF6F00?logo=tensorflow&logoColor=white" alt="TensorFlow.js 4" />
    <img src="https://img.shields.io/badge/FastAPI-Python-009688?logo=fastapi&logoColor=white" alt="FastAPI" />
    <img src="https://img.shields.io/badge/Gemini-Smart%20Summary-8E75B2?logo=googlegemini&logoColor=white" alt="Gemini" />
    <img src="https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white" alt="Supabase" />
  </p>
  <p>
    <a href="#permasalahan">Permasalahan</a> ·
    <a href="#fitur">Fitur</a> ·
    <a href="#tech-stack">Tech Stack</a> ·
    <a href="#struktur-folder">Struktur</a> ·
    <a href="#instalasi">Instalasi</a> ·
    <a href="#testing">Testing</a> ·
    <a href="#data-science-analisis-bisnis">Data Science</a> ·
    <a href="#model-1-prediksi-penjualan-harian">Model AI</a> ·
    <a href="#tim">Tim</a>
  </p>
</div>

---

## Permasalahan

Pumpkinut Food menjual oleh-oleh (Brownies, Eggroll, Kecimpring, Opak, Stik) lewat toko fisik, Shopee, dan WhatsApp. Selama ini pemilik mencatat transaksi dan merekap bulanan secara manual, sehingga:

1. **Stok sering ditebak.** Penjualan harian naik-turun tajam (Sabtu bisa 2,4× Selasa, Maret melonjak saat musim Lebaran), dan pemilik tidak punya perkiraan berapa yang akan terjual hari ini.
2. **Angka ada, makna tidak.** Rekap laba-rugi bulanan tidak langsung menjawab "produk dan channel mana yang paling menguntungkan" atau "biaya mana yang membengkak".
3. **Masukan pelanggan tersebar.** Ulasan Shopee dan pesan WhatsApp tidak dipilah, jadi keluhan mudah terlewat.

Solusi AI di aplikasi ini:

- **Prediksi penjualan harian per produk** (`ai/notebooks/modelling.ipynb`, model utama): perkiraan unit terjual hari ini untuk tiap produk, dilatih dari data transaksi Pumpkinut, supaya pemilik bisa menyiapkan stok.
- **Smart Summary bulanan** (`ai/api/summary.py`, Gemini, Side Quest): angka bulan itu dihitung dari transaksi, lalu Gemini menuliskannya sebagai ringkasan singkat + saran untuk pemilik.
- **Klasifikasi sentimen ulasan pelanggan** (`ai/notebooks/sentimen.ipynb`, model tambahan): ulasan dikelompokkan jadi positif, netral, atau negatif.

Semuanya tampil di halaman **Dashboard**. Model juga disajikan lewat REST API FastAPI (`ai/api/`).

<table>
  <tr>
    <td align="center" width="33%"><h3>±2,4 pcs</h3>rata-rata selisih prediksi penjualan harian per produk<br/><sub>MAE data uji, lebih kecil dari 3 pembanding</sub></td>
    <td align="center" width="33%"><h3>0,755</h3>macro F1 sentimen ulasan<br/><sub>500 ulasan uji, akurasi 0,818</sub></td>
    <td align="center" width="33%"><h3>22 / 22</h3>bulan angka Smart Summary cocok dengan rekap tim DS<br/><sub>Gemini hanya menulis teksnya</sub></td>
  </tr>
</table>

---

## Fitur

| Menu | Isi |
| :--- | :--- |
| **Ringkasan Usaha** (Dashboard) | KPI pemasukan, pengeluaran, dan laba; menu terlaris; transaksi terbaru; serta tiga fitur AI: prediksi penjualan + saran stok, cek sentimen ulasan, dan Smart Summary bulanan |
| **Catat Transaksi** | Input pemasukan/pengeluaran dengan metode bayar, pratinjau struk, dan ringkasan kas shift |
| **Riwayat Transaksi** | Daftar transaksi dengan filter, detail, dan KPI buku besar |
| **Laporan Keuangan** | Laba-rugi, arus kas, HPP, jurnal penyesuaian, dan ekspor laporan |
| **Menu & Stok Bahan** | Produk, bahan baku, resep + simulasi HPP, penyesuaian stok, dan saran restock |
| **Pengaturan Toko** | Profil toko, struk POS, pajak & pembukuan, printer & notifikasi, serta backup data |
| **Hak Akses Akun** | Akun pengguna, matriks hak akses per peran, dan log audit |
| **Pusat Bantuan** | Panduan, FAQ, tiket dukungan, dan asisten bantuan |

---

## Tech Stack

| Lapisan | Teknologi |
| :--- | :--- |
| **Web (SPA)** | React 19 · Vite 8 · React Router 7 · Tailwind CSS 4 · lucide-react |
| **AI di browser** | TensorFlow.js 4 (model dimuat dari `public/model/`) |
| **REST API AI** (`ai/api/`) | Python · FastAPI · uvicorn · numpy (tanpa TensorFlow) · Google Gemini API |
| **Training model** (`ai/notebooks/`) | TensorFlow / tf-keras · pandas · scikit-learn · matplotlib (Python 3.10–3.12) |
| **Database & Auth** | Supabase (PostgreSQL, Auth, Edge Functions) |
| **Testing & Tooling** | `node --test` · pytest · oxlint · GitHub Actions → Vercel |

---

## Struktur folder

```text
PMPKNF/
├── src/                     # Aplikasi web React
│   ├── pages/               # Satu file per halaman/menu
│   ├── components/          # Komponen per fitur (dashboard, inventory, finance, ...) + auth/, common/
│   ├── services/            # Akses data Supabase + layanan AI (demand, sentimen, Smart Summary)
│   ├── utils/               # Fungsi murni + test parity (*.test.js, *.fixture.json)
│   ├── lib/                 # Klien Supabase, loader model TF.js, cache
│   ├── context/ hooks/      # State global & React hooks
│   └── constants/           # Data menu, peran, dan konfigurasi
├── ai/
│   ├── api/                 # REST API FastAPI: /predict/demand, /predict/sentiment, /summary
│   ├── notebooks/           # modelling.ipynb, sentimen.ipynb, ml_utils.py, requirements.txt
│   └── dataset/smsa/        # Dataset sentimen SmSA (IndoNLU)
├── data-science/
│   ├── dataset/             # Data transaksi Pumpkinut: Excel asli + CSV bersih (dipakai juga oleh ai/)
│   ├── exploratory-data-analysis/  # EDA dan pembersihan data (analisis_transaksi_pumpkinutfood.ipynb)
│   ├── dashboard-analisis-bisnis/  # Dashboard analisis bisnis (Streamlit + Plotly)
│   └── dokumen-analysis/           # Dokumen analisis (PDF) dan versi Excel-nya
├── public/model/            # Model hasil ekspor notebook (dibaca browser dan API)
├── supabase/                # schema.sql, demo_forecast_seed.sql, edge functions
├── docs/                    # Kontrak API (API_CONTRACT.md)
└── .github/workflows/       # Deploy ke Vercel
```

---

## Instalasi

### Konfigurasi environment

| File | Variabel | Keterangan |
| :--- | :--- | :--- |
| `.env` (dari `.env.example`) | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Proyek Supabase untuk data dan login |
| | `VITE_API_URL` | Alamat REST API AI, misalnya `http://localhost:8000` |
| `ai/api/.env` (dari `ai/api/.env.example`) | `GEMINI_API_KEY` | Kunci Gemini untuk Smart Summary (gratis di <https://aistudio.google.com/apikey>) |
| | `GEMINI_MODEL` | Opsional, default `gemini-flash-lite-latest` |
| | `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Sama dengan nilai `VITE_` di atas; membatasi `/summary` untuk pengguna yang login |
| | `ALLOWED_ORIGINS` | Opsional, default `http://localhost:5173` (pisahkan dengan koma) |
| | `MODEL_DIR` | Opsional, default `public/model/` |

### Menjalankan web

```bash
npm install
cp .env.example .env   # isi VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL
npm run dev
```

### Menjalankan API (FastAPI)

```bash
uv pip install -p .venv/bin/python -r ai/api/requirements.txt
cp ai/api/.env.example ai/api/.env   # isi GEMINI_API_KEY (gratis di https://aistudio.google.com/apikey)
cd ai/api && ../../.venv/bin/uvicorn main:app --reload --port 8000
```

Dokumentasi interaktif (Swagger) ada di <http://localhost:8000/docs>, bisa langsung dicoba dari browser. Test: `cd ai/api && ../../.venv/bin/pytest -q`.

API tidak butuh TensorFlow: bobot model hasil notebook dijalankan dengan numpy (`ai/api/inference.py`), dan test memastikan hasilnya sama dengan prediksi Keras di notebook. Server jadi ringan dan muat di hosting gratis.

### Menjalankan notebook (melatih ulang model)

<details>
<summary>Langkah melatih ulang model (opsional, model hasil latih sudah ada di <code>public/model/</code>)</summary>

TensorFlow butuh Python 3.10–3.12.

```bash
uv venv -p 3.12 .venv            # atau: python3.12 -m venv .venv
uv pip install -p .venv/bin/python -r ai/notebooks/requirements.txt
```

Buka notebook, pilih kernel `.venv`, lalu **Run All**. Tiap notebook akan:

1. melatih model dan mengujinya di data uji yang disisihkan,
2. mengekspor model ke `public/model/<nama>/` (format TensorFlow.js),
3. menulis hasil evaluasi ke bagian README di bawah.

Setelah itu jalankan `node --test src/utils/` untuk memastikan fitur, tokenisasi, dan prediksi di JavaScript sama persis dengan di Python.

</details>

---

## Testing

```bash
node --test src/utils/                          # parity JS vs Python: fitur, tokenisasi, prediksi TF.js, KPI
cd ai/api && ../../.venv/bin/pytest -q && cd -  # REST API, inference numpy vs Keras, Smart Summary vs rekap tervalidasi
npm run lint                                    # oxlint
npm run build                                   # build produksi (target Vercel)
```

---

## Data Science: analisis bisnis

Dikerjakan tim Data Science (Muhamad Solihin, Firly Fahriza Rafi Wicaksono). Hasil pembersihan datanya menjadi dasar semua model AI di bawah.

| Hasil | Lokasi | Isi |
| :--- | :--- | :--- |
| **Dataset bersih** | `data-science/dataset/` | `DataTransaksi22Bln.xlsx` (data asli pemilik) dibersihkan jadi `transaksi_bersih.csv` (4.431 transaksi), `agregat_harian.csv` (669 hari), dan `agregat_bulanan.csv` (22 bulan). Arti tiap kolom ada di `data_dictionary.csv`. |
| **EDA** | `data-science/exploratory-data-analysis/analisis_transaksi_pumpkinutfood.ipynb` | Data gathering, assessing, cleaning & feature engineering, validasi terhadap rekap manual pemilik, lalu EDA untuk 4 pertanyaan bisnis |
| **Dashboard analisis bisnis** | `data-science/dashboard-analisis-bisnis/` | Streamlit + Plotly: KPI, filter interaktif, 5 tab (tren keuangan, produk, channel & pembayaran, pengeluaran, ekspor data) |
| **Dokumen analisis** | `data-science/dokumen-analysis/` | Laporan temuan dan rekomendasi bisnis (PDF) beserta versi Excel |

Menjalankan dashboard:

```bash
cd data-science/dashboard-analisis-bisnis
pip install -r requirements.txt
streamlit run app.py
```

---

## Model 1: Prediksi penjualan harian

**Data:** `data-science/dataset/transaksi_bersih.csv` (hasil pembersihan tim Data Science), transaksi Januari 2025 s/d Oktober 2026. Baris *Pemasukan* dijumlahkan menjadi unit terjual per produk per hari, dan hari tanpa penjualan diisi 0.

**Fitur:** penjualan kemarin, 7 dan 14 hari lalu, rata-rata 7 hari terakhir, hari dalam minggu, musim (bulan), dan produk. Semua fitur hanya melihat ke belakang.

**Split:** berdasarkan waktu, bukan acak: latih s/d April 2026, validasi Mei–Juli 2026, uji Agustus–Oktober 2026.

**Keseimbangan data:** model ini regresi, jadi tidak ada kelas yang bisa timpang. Notebook tetap mengecek jumlah baris per produk (sama, satu per hari) dan porsi hari tanpa penjualan.

**Model:** MLP 2 lapis (Keras), output `softplus` (tidak pernah negatif), loss Poisson (cocok untuk data hitungan). Hyperparameter (jumlah neuron, dropout, learning rate) dipilih lewat grid search di data validasi.

### Hasil

<!-- demand-results:start -->
Data uji: 2026-08-01 s/d 2026-10-31 (460 baris produk-hari). MAE dan RMSE dalam unit (pcs), makin kecil makin baik. Bias = rata-rata prediksi dikurangi aktual (negatif = menebak terlalu rendah).

|                                    |   MAE |   RMSE |   Bias |
|:-----------------------------------|------:|-------:|-------:|
| Model TensorFlow                   | 2.397 |  3.386 |  0.161 |
| Baseline lag_7 (minggu lalu)       | 3.209 |  4.795 |  0.1   |
| Baseline roll_7 (rata-rata 7 hari) | 2.641 |  3.724 |  0.008 |
| Baseline rata-rata hari yang sama  | 2.493 |  3.398 |  0.473 |

**Rentang prediksi** (persentil 10%–90%, binomial negatif dengan k = 1.506 dari data validasi): penjualan aktual masuk rentang di 87.8% produk-hari data uji (rentang Poisson hanya 66.7%). Batas atas rentang ditampilkan di dashboard sebagai **saran stok**; menyiapkan sebanyak itu cukup di 88.9% produk-hari data uji.

**Hyperparameter tuning** (12 kombinasi, dinilai dengan loss validasi poisson):

|   units |   dropout |    lr |   val_loss |   val_mae |   epoch_terbaik |
|--------:|----------:|------:|-----------:|----------:|----------------:|
|     128 |       0.2 | 0.003 |    -0.6187 |    2.4646 |               8 |
|     128 |       0.4 | 0.003 |    -0.6106 |    2.4755 |               8 |
|      64 |       0.4 | 0.003 |    -0.6097 |    2.4677 |               8 |
|      32 |       0.4 | 0.001 |    -0.6081 |    2.4869 |              71 |
|      32 |       0.4 | 0.003 |    -0.6069 |    2.4658 |              40 |

Konfigurasi awal (64 neuron, dropout 0.2, lr 0.001) mendapat val loss -0.5947. Konfigurasi terbaik (128 neuron, dropout 0.2, lr 0.003) mendapat -0.6187, dan yang terburuk -0.5947.
<!-- demand-results:end -->

> [!TIP]
> **Kenapa model ini dipilih:** keempat pembanding di tabel atas diukur dengan metrik yang sama (MAE, RMSE, Bias) di data uji yang sama. Model TensorFlow punya MAE dan RMSE paling kecil, jadi rata-rata salah tebaknya paling sedikit. Di antara 12 konfigurasi tuning, yang dipakai adalah yang loss validasinya paling rendah. Loss validasi dipakai (bukan MAE) karena memilih dengan MAE membuat model rata-rata menebak 18% terlalu rendah, padahal pemilik butuh perkiraan yang tidak kekurangan stok.

## Model 2: Sentimen ulasan pelanggan

**Data:** [SmSA](https://github.com/IndoNLP/indonlu/tree/master/dataset/smsa_doc-sentiment-prosa) dari benchmark IndoNLU (Prosa.ai), disimpan di `ai/dataset/smsa/`. Berisi 12.760 ulasan dan komentar berbahasa Indonesia, banyak tentang makanan dan tempat makan, dengan 3 kelas: positif, netral, negatif. Pembagian train/valid/test bawaan dataset dipakai apa adanya, setelah membuang duplikat dan teks latih yang juga muncul di data uji.

**Keseimbangan kelas:** data latih timpang (positif jauh lebih banyak dari netral). Ditangani dengan **class weight**: semua data tetap dipakai, tetapi kesalahan di kelas kecil diberi bobot lebih besar. Oversampling tidak dipilih karena teks yang diulang membuat model mudah overfit, dan undersampling membuang ribuan data. Pengaruhnya diukur langsung dengan melatih tiap kombinasi tuning dengan dan tanpa class weight.

**Model:** `Embedding → GlobalAveragePooling1D → Dense → softmax` (Keras). Ringan untuk browser, dan semua layer-nya didukung TF.js. Karena model merata-ratakan semua kata, urutan kata hilang, jadi saat tokenisasi kata negasi (`tidak`, `tak`, `gak`, `bukan`, `kurang`, ...) digabung dengan kata sesudahnya: `tidak jelek` → `tidak_jelek`. Hyperparameter (ukuran embedding, dropout, class weight) dipilih dengan **macro F1** di data validasi.

**Metrik uji:** precision, recall, dan F1 per kelas, serta macro F1, yang menghitung kelas kecil setara dengan kelas besar.

### Hasil

<!-- sentiment-results:start -->
Data: SmSA (IndoNLU). Setelah membuang duplikat dan teks yang bocor ke data uji: 10919 latih, 1260 validasi, 500 uji.

**Keseimbangan kelas** (persentase per split):

| label    | train   | valid   | test   |
|:---------|:--------|:--------|:-------|
| negative | 31.2%   | 31.3%   | 40.8%  |
| neutral  | 10.4%   | 10.4%   | 17.6%  |
| positive | 58.4%   | 58.3%   | 41.6%  |

Data latih timpang (`positive` 58.4% vs `neutral` 10.4%). Ditangani dengan **class weight** negative 1.07, neutral 3.20, positive 0.57, sehingga semua data tetap dipakai. Rata-rata di semua kombinasi tuning: tanpa class weight macro F1 validasi 0.858 (F1 neutral 0.771); dengan class weight 0.846 (F1 neutral 0.752).

**Hyperparameter tuning** (8 kombinasi, dinilai dengan macro F1 validasi):

|   embed_dim |   dropout | class_weight   |   val_macro_f1 |   val_f1_neutral |
|------------:|----------:|:---------------|---------------:|-----------------:|
|          64 |       0.2 | False          |         0.8643 |           0.7886 |
|          64 |       0.5 | False          |         0.8615 |           0.7886 |
|          32 |       0.2 | False          |         0.854  |           0.7549 |
|          32 |       0.5 | True           |         0.8521 |           0.7626 |
|          64 |       0.5 | True           |         0.8515 |           0.7658 |
|          32 |       0.5 | False          |         0.8505 |           0.75   |
|          64 |       0.2 | True           |         0.842  |           0.7423 |
|          32 |       0.2 | True           |         0.8388 |           0.7368 |

Terpilih: embedding 64, dropout 0.2, class weight tidak.

**Hasil di data uji** (500 ulasan, tidak dipakai saat latih maupun tuning):

|              |   precision |   recall |   f1-score |   support |
|:-------------|------------:|---------:|-----------:|----------:|
| negative     |       0.808 |    0.946 |      0.871 |       204 |
| neutral      |       0.771 |    0.42  |      0.544 |        88 |
| positive     |       0.84  |    0.861 |      0.85  |       208 |
| macro avg    |       0.806 |    0.742 |      0.755 |       500 |
| weighted avg |       0.815 |    0.818 |      0.805 |       500 |

Macro F1 **0.755**, akurasi 0.818. Baseline yang selalu menebak kelas terbanyak: macro F1 0.196.
<!-- sentiment-results:end -->

> [!TIP]
> **Kenapa model ini dipilih:** dari 8 konfigurasi di tabel tuning, yang dipakai adalah yang macro F1 validasinya paling tinggi. Macro F1 dipakai karena kelas `neutral` kecil, dan akurasi biasa akan menutupi kesalahan di kelas itu.

**Peningkatan kinerja: penggabungan kata negasi.** Model versi awal membaca "sangat bagus dan tidak jelek sama sekali" sebagai negatif (82%), karena "tidak" dan "jelek" masing-masing condong negatif. Setelah negasi digabung lalu model dilatih ulang dengan grid tuning yang sama:

| | Tanpa gabung negasi | Dengan gabung negasi |
|---|---:|---:|
| Macro F1 (uji) | 0.735 | **0.755** |
| Akurasi (uji) | 0.786 | **0.818** |
| F1 neutral (uji) | 0.563 | 0.544 |
| "sangat bagus dan tidak jelek sama sekali" | negatif 82% | **positif 83%** |

> [!NOTE]
> **Keterbatasan:** negasi hanya menempel ke satu kata sesudahnya ("tidak terlalu manis" → `tidak_terlalu` + `manis`).

## Fitur Generative AI: Smart Summary (Side Quest)

> [!IMPORTANT]
> Fitur pelengkap di luar model utama. Gemini hanya menulis teks; semua angka dihitung oleh kode tim.

Kartu **Smart Summary Bulanan** di Dashboard: pemilik memilih bulan, lalu aplikasi mengirim transaksi bulan itu ke `POST /summary`.

1. **Angka dihitung di server, bukan oleh LLM** (`compute_metrics` di `ai/api/summary.py`): pemasukan, pengeluaran, laba, margin, pendapatan per produk dan channel, pengeluaran per kategori, dan porsi bahan baku. Hasilnya diuji terhadap rekap bulanan tervalidasi dari tim Data Science (`data-science/dataset/agregat_bulanan.csv`): ke-22 bulan cocok persis.
2. **Gemini hanya menuliskan ringkasannya.** Prompt terstruktur: system instruction (peran, aturan "pakai hanya angka dari data", gaya bahasa santai-sopan), satu contoh *few-shot*, lalu data JSON bulan itu. Format jawaban tetap: 1 kalimat laba, 3 temuan, 2 saran.
3. **Aturan bisnis dari analisis tim DS:** porsi bahan baku di atas 46% ditandai dan wajib disebut Gemini.

> [!WARNING]
> Kalau Gemini gagal (kunci belum diisi, kuota habis, lebih dari 20 detik), API mengembalikan kode error yang jelas **beserta angka bulan itu**, jadi kartu tetap menampilkan angkanya.

Model Gemini diatur lewat `GEMINI_MODEL` (default `gemini-flash-lite-latest`). Isi juga `SUPABASE_URL` dan `SUPABASE_ANON_KEY` di `ai/api/.env` (nilainya sama dengan `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di `.env`) supaya `/summary` hanya bisa dipakai pengguna yang login.

## Sumber data dan pustaka

| Item | Sumber |
|---|---|
| `data-science/dataset/` (`transaksi_bersih.csv`, `agregat_harian.csv`, `agregat_bulanan.csv`, `data_dictionary.csv`) | Data transaksi asli pemilik Pumpkinut Food (`DataTransaksi22Bln.xlsx`, 1 Jan 2025 – 31 Okt 2026), dibersihkan dan divalidasi tim Data Science A26-CS100 (Muhamad Solihin, Firly Fahriza Rafi Wicaksono). Total bulanan cocok dengan rekap manual pemilik (selisih Rp0). |
| `ai/dataset/smsa/` | SmSA, IndoNLU benchmark (Prosa.ai): <https://github.com/IndoNLP/indonlu> |
| Model | TensorFlow / tf-keras (pelatihan), TensorFlow.js (browser), scikit-learn (metrik, class weight), pandas, numpy, matplotlib |
| API | FastAPI, uvicorn, Google Gemini API (<https://ai.google.dev/>) |
| Web | React, Vite, Tailwind CSS, Supabase, lucide-react |

## Integrasi web & penanganan error

Kontrak lengkap (endpoint REST API, file model, format input/output, kode error) ada di [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md).

- REST API (`ai/api/`) memakai format error yang sama untuk semua endpoint: `{"error": {"code", "message"}}`. Body yang salah format → `INPUT_INVALID`; kegagalan Gemini → `GENAI_NOT_CONFIGURED`, `GENAI_QUOTA`, `GENAI_TIMEOUT`, atau `GENAI_FAILED`.

- Model dan TensorFlow.js baru diunduh saat bagian AI di dashboard dibuka, jadi halaman lain tidak ikut melambat.

- Input divalidasi sebelum masuk model (ulasan kosong, kurang dari 2 kata, atau lebih dari 1000 karakter), dengan pesan yang jelas untuk pengguna.

- Kegagalan layanan AI punya kode error sendiri (`MODEL_TIMEOUT` setelah 20 detik, `MODEL_LOAD_FAILED`, `DATA_FETCH_FAILED`, `PREDICTION_FAILED`). Masing-masing tampil sebagai pesan yang bisa dipahami dan tombol "Coba lagi", bukan error teknis.

- Ulasan yang sebagian besar katanya tidak dikenal model tetap dianalisis, tetapi diberi peringatan bahwa hasilnya kurang bisa dipercaya.

---

## Tim

Dikembangkan dalam **Asah 2026, Tim A26-CS100**:

<!-- TODO: lengkapi nama lengkap dan peran tiap anggota -->
| Nama | Peran |
| :--- | :--- |
| Muhamad Solihin | Data Science |
| Firly Fahriza Rafi Wicaksono | Data Science |
| Alfareza Lail Ramadhan | AI Full Stack Engineer |
| Ilham Wahyu Jatmiko | AI Full Stack Engineer |
| Raychell Eka Nugroho | Next Gen-AI Engineer|
