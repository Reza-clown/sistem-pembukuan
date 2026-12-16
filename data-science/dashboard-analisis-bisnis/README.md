# Dashboard Analisis Bisnis UMKM (Streamlit)

Dasbor interaktif berbasis **Streamlit** dan **Plotly** untuk memantau kinerja bisnis UMKM (**Pumpkinutfood**) dari data transaksi primer.

## Fitur Utama
- **Pembaruan Data Fleksibel**: Secara default memuat data primer UMKM (`../dataset/transaksi_bersih.csv`), serta menyediakan fitur unggah file `.csv` atau `.xlsx` melalui sidebar.
- **Indikator Bisnis (KPI)**: Total Pemasukan, Total Pengeluaran, Laba Bersih, Profit Margin (%), Jumlah Transaksi, Total Item Terjual, dan Rata-rata Nilai Transaksi (AOV).
- **Filter Interaktif**: Rentang tanggal, pola hari (hari kerja vs akhir pekan), produk, channel penjualan, metode pembayaran, dan kategori pengeluaran.
- **Visualisasi Multi-Tab**:
  1. **Ringkasan & Tren Keuangan**: Tren bulanan, perbandingan Year-over-Year (YoY), arus kas per hari dalam minggu, dan tabel rekap bulanan.
  2. **Performa Produk**: Pendapatan per produk, proporsi volume terjual, dan tren bulanan per produk.
  3. **Channel & Pembayaran**: Omzet dan AOV per channel (*Toko Fisik, Shopee, WhatsApp*), distribusi metode pembayaran, serta komposisi produk per channel.
  4. **Struktur Pengeluaran**: Komposisi kategori pengeluaran, tren bulanan biaya, dan pola kalender tanggal 1–31.
  5. **Data & Ekspor**: Pencarian tabel transaksi dan ekspor ke CSV/Excel.

## Cara Menjalankan

```bash
cd data-science/dashboard-analisis-bisnis
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
streamlit run app.py
```
