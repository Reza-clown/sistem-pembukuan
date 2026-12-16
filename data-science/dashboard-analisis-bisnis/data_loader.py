from __future__ import annotations

from io import BytesIO
from pathlib import Path
from typing import Optional

import numpy as np
import pandas as pd

NAMA_HARI_ID = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]

DEFAULT_CSV_PATH = (
    Path(__file__).resolve().parent.parent / "dataset" / "transaksi_bersih.csv"
)
DEFAULT_XLSX_PATH = (
    Path(__file__).resolve().parent.parent / "dataset" / "DataTransaksi22Bln.xlsx"
)

REQUIRED_COLUMNS = {"tanggal", "jenis", "kategori", "nominal", "metode_bayar"}


def format_rp(nilai: float | int) -> str:
    """Format numeric value into Indonesian Rupiah string."""
    if pd.isna(nilai):
        return "Rp0"
    neg = nilai < 0
    angka = abs(round(nilai))
    formatted = f"Rp{angka:,.0f}".replace(",", ".")
    return f"-{formatted}" if neg else formatted


def standardize_transactions(df_raw: pd.DataFrame) -> pd.DataFrame:
    """Normalize and enrich either transaksi_bersih or raw TransaksiHarian data."""
    df = df_raw.copy()
    df.columns = [str(c).strip().lower() for c in df.columns]

    missing = REQUIRED_COLUMNS - set(df.columns)
    if missing:
        raise ValueError(
            f"Kolom wajib tidak ditemukan: {', '.join(sorted(missing))}. "
            f"Kolom wajib: {', '.join(sorted(REQUIRED_COLUMNS))}."
        )

    if "diskon" in df.columns and "diskon_rp" not in df.columns:
        df = df.rename(columns={"diskon": "diskon_rp"})
    if "diskon_rp" not in df.columns:
        df["diskon_rp"] = 0

    for optional_col in ["produk", "channel"]:
        if optional_col not in df.columns:
            df[optional_col] = np.nan

    for num_col in ["qty", "harga_satuan", "diskon_rp", "nominal"]:
        if num_col not in df.columns:
            df[num_col] = np.nan
        df[num_col] = pd.to_numeric(df[num_col], errors="coerce")

    df["tanggal"] = pd.to_datetime(df["tanggal"], errors="coerce")
    df = df.dropna(subset=["tanggal", "jenis", "nominal"]).copy()

    for str_col in ["jenis", "kategori", "produk", "channel", "metode_bayar"]:
        df[str_col] = df[str_col].where(df[str_col].isna(), df[str_col].astype(str).str.strip())

    df["channel"] = df["channel"].replace({"-": np.nan, "": np.nan, "nan": np.nan})
    df["produk"] = df["produk"].replace({"-": np.nan, "": np.nan, "nan": np.nan})

    df = df.sort_values("tanggal", kind="stable").reset_index(drop=True)

    if "id_transaksi" not in df.columns:
        df.insert(0, "id_transaksi", [f"TRX{i + 1:05d}" for i in df.index])

    df["tahun"] = df["tanggal"].dt.year
    df["bulan"] = df["tanggal"].dt.month
    df["tanggal_bulan"] = df["tanggal"].dt.day
    df["periode"] = df["tanggal"].dt.strftime("%Y-%m")
    df["hari_ke"] = df["tanggal"].dt.dayofweek
    df["nama_hari"] = df["hari_ke"].map(dict(enumerate(NAMA_HARI_ID)))
    df["is_akhir_pekan"] = df["hari_ke"] >= 5

    return df


def load_default_data() -> tuple[pd.DataFrame, str]:
    """Load primary UMKM dataset from data-science/dataset."""
    if DEFAULT_CSV_PATH.exists():
        df = pd.read_csv(DEFAULT_CSV_PATH)
        return standardize_transactions(df), f"Data Primer UMKM ({DEFAULT_CSV_PATH.name})"
    if DEFAULT_XLSX_PATH.exists():
        df = pd.read_excel(DEFAULT_XLSX_PATH, sheet_name="TransaksiHarian")
        return standardize_transactions(df), f"Data Primer UMKM ({DEFAULT_XLSX_PATH.name})"
    raise FileNotFoundError(
        "Dataset default tidak ditemukan di folder data-science/dataset/."
    )


def load_uploaded_file(uploaded_file) -> tuple[pd.DataFrame, str]:
    """Load and validate an uploaded CSV or Excel transaction file."""
    filename = uploaded_file.name
    lower_name = filename.lower()
    raw_bytes = uploaded_file.getvalue()

    if lower_name.endswith(".csv"):
        df = pd.read_csv(BytesIO(raw_bytes))
    elif lower_name.endswith((".xlsx", ".xls")):
        excel = pd.ExcelFile(BytesIO(raw_bytes))
        sheet = "TransaksiHarian" if "TransaksiHarian" in excel.sheet_names else excel.sheet_names[0]
        df = pd.read_excel(BytesIO(raw_bytes), sheet_name=sheet)
    else:
        raise ValueError("Format file tidak didukung. Gunakan file .csv atau .xlsx.")

    return standardize_transactions(df), f"Unggahan Pengguna ({filename})"


def build_monthly_summary(df: pd.DataFrame) -> pd.DataFrame:
    """Aggregate monthly revenue, expenses, profit, margin, and order count."""
    if df.empty:
        return pd.DataFrame(
            columns=[
                "periode",
                "total_pemasukan",
                "total_pengeluaran",
                "laba_rugi",
                "profit_margin_persen",
                "jumlah_transaksi_penjualan",
            ]
        )

    monthly = (
        df.groupby(["periode", "jenis"])["nominal"]
        .sum()
        .unstack(fill_value=0)
        .rename(columns={"Pemasukan": "total_pemasukan", "Pengeluaran": "total_pengeluaran"})
    )
    for col in ["total_pemasukan", "total_pengeluaran"]:
        if col not in monthly.columns:
            monthly[col] = 0

    monthly["laba_rugi"] = monthly["total_pemasukan"] - monthly["total_pengeluaran"]
    monthly["profit_margin_persen"] = np.where(
        monthly["total_pemasukan"] > 0,
        (monthly["laba_rugi"] / monthly["total_pemasukan"] * 100).round(2),
        0.0,
    )

    sales_count = df[df["jenis"] == "Pemasukan"].groupby("periode").size()
    monthly["jumlah_transaksi_penjualan"] = sales_count.reindex(monthly.index, fill_value=0)

    return monthly.reset_index().sort_values("periode")


def to_excel_bytes(df: pd.DataFrame) -> bytes:
    """Serialize DataFrame to Excel bytes for download."""
    buffer = BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, index=False, sheet_name="Transaksi")
    return buffer.getvalue()
