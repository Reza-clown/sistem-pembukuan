from __future__ import annotations

import pandas as pd
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

from data_loader import (
    NAMA_HARI_ID,
    build_monthly_summary,
    format_rp,
    load_default_data,
    load_uploaded_file,
    to_excel_bytes,
)

# --- Pumpkinut Food · Brand & UI Color System ---
PRIMARY_ORANGE = "#F25C10"
DEEP_ORANGE = "#C44106"
HERO_ORANGE = "#FF711F"
WALUH_GOLD = "#F4A236"
BUTTER_CREAM = "#FEF2C8"
SOFT_ORANGE_TINT = "#FFF3EB"
WARM_CARD = "#FFF7F0"
WARM_CANVAS = "#FAF8F5"
PURE_WHITE = "#FFFFFF"
SAND_BORDER = "#E8E1D8"
CHARCOAL_TEXT = "#1A1816"
MUTED_TEXT = "#817D78"
ESPRESSO_INK = "#2C180F"

SUCCESS_TEXT = "#15803D"
SUCCESS_TINT = "#ECFDF3"
SUCCESS_LINE = "#BCEFD0"
DANGER_TEXT = "#B91C1C"
DANGER_TINT = "#FEF2F2"
DANGER_LINE = "#FECACA"
WARNING_TEXT = "#92400E"
WARNING_TINT = "#FFFBEB"
WARNING_LINE = "#FDE68A"
INFO_TEXT = "#1D4ED8"
INFO_TINT = "#EFF6FF"
INFO_LINE = "#BFDBFE"

PALETTE_PRODUK = {
    "Eggroll": PRIMARY_ORANGE,
    "Brownies": ESPRESSO_INK,
    "Kecimpring": WALUH_GOLD,
    "Stik": DEEP_ORANGE,
    "Opak": MUTED_TEXT,
}

PALETTE_WARM_SERIES = [
    PRIMARY_ORANGE,
    ESPRESSO_INK,
    WALUH_GOLD,
    DEEP_ORANGE,
    MUTED_TEXT,
    "#D97706",
]

st.set_page_config(
    page_title="Pumpkinut Finance · Analisis Bisnis",
    page_icon="🟠",
    layout="wide",
    initial_sidebar_state="expanded",
)


def inject_custom_css() -> None:
    """Apply Warm Minimalist Ledger UI styling using Pumpkinut Finance color tokens."""
    st.markdown(
        f"""
        <style>
        @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap');

        html, body, [class*="css"] {{
            font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            color: {CHARCOAL_TEXT};
        }}

        .stApp {{
            background-color: {WARM_CANVAS};
        }}

        .block-container {{
            padding-top: 3.5rem;
            padding-bottom: 2.5rem;
            max-width: 1360px;
        }}

        /* Sidebar styling */
        section[data-testid="stSidebar"] {{
            background-color: {PURE_WHITE};
            border-right: 1px solid {SAND_BORDER};
        }}

        section[data-testid="stSidebar"] .stMarkdown h2,
        section[data-testid="stSidebar"] .stMarkdown h3 {{
            font-size: 0.78rem;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: {MUTED_TEXT};
            font-weight: 700;
            margin-top: 1rem;
            margin-bottom: 0.4rem;
        }}

        /* Header bar */
        .pf-header {{
            display: flex;
            flex-wrap: wrap;
            justify-content: space-between;
            align-items: flex-end;
            gap: 1rem;
            padding-bottom: 1.1rem;
            margin-bottom: 1.25rem;
            border-bottom: 1px solid {SAND_BORDER};
        }}
        .pf-eyebrow {{
            display: inline-block;
            background-color: {SOFT_ORANGE_TINT};
            color: {DEEP_ORANGE};
            border: 1px solid #FAD7C4;
            font-size: 0.72rem;
            font-weight: 700;
            letter-spacing: 0.06em;
            text-transform: uppercase;
            padding: 0.22rem 0.65rem;
            border-radius: 999px;
            margin-bottom: 0.5rem;
        }}
        .pf-title {{
            font-size: 1.65rem;
            font-weight: 700;
            color: {CHARCOAL_TEXT};
            margin: 0;
            line-height: 1.25;
            letter-spacing: -0.02em;
        }}
        .pf-subtitle {{
            font-size: 0.9rem;
            color: {MUTED_TEXT};
            margin: 0.25rem 0 0 0;
        }}
        .pf-period-badge {{
            background-color: {PURE_WHITE};
            border: 1px solid {SAND_BORDER};
            border-radius: 10px;
            padding: 0.55rem 0.9rem;
            text-align: right;
        }}
        .pf-period-label {{
            font-size: 0.7rem;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: {MUTED_TEXT};
            font-weight: 600;
        }}
        .pf-period-value {{
            font-size: 0.88rem;
            font-weight: 600;
            color: {CHARCOAL_TEXT};
            font-variant-numeric: tabular-nums;
        }}

        /* KPI Cards */
        .pf-kpi-grid {{
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 0.9rem;
            margin-bottom: 1.25rem;
        }}
        @media (max-width: 960px) {{
            .pf-kpi-grid {{
                grid-template-columns: repeat(2, minmax(0, 1fr));
            }}
        }}
        @media (max-width: 540px) {{
            .pf-kpi-grid {{
                grid-template-columns: 1fr;
            }}
        }}
        .pf-kpi-card {{
            background-color: {PURE_WHITE};
            border: 1px solid {SAND_BORDER};
            border-radius: 12px;
            padding: 1rem 1.15rem;
        }}
        .pf-kpi-top {{
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 0.5rem;
            margin-bottom: 0.55rem;
        }}
        .pf-kpi-label {{
            font-size: 0.78rem;
            font-weight: 600;
            color: {MUTED_TEXT};
        }}
        .pf-kpi-value {{
            font-size: 1.45rem;
            font-weight: 700;
            color: {CHARCOAL_TEXT};
            font-variant-numeric: tabular-nums;
            letter-spacing: -0.02em;
            line-height: 1.2;
        }}
        .pf-kpi-sub {{
            font-size: 0.78rem;
            color: {MUTED_TEXT};
            margin-top: 0.35rem;
            font-variant-numeric: tabular-nums;
        }}
        .pf-pill {{
            display: inline-block;
            font-size: 0.72rem;
            font-weight: 600;
            padding: 0.14rem 0.5rem;
            border-radius: 999px;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        }}
        .pf-pill-orange {{
            background-color: {SOFT_ORANGE_TINT};
            color: {DEEP_ORANGE};
            border: 1px solid #FAD7C4;
        }}
        .pf-pill-success {{
            background-color: {SUCCESS_TINT};
            color: {SUCCESS_TEXT};
            border: 1px solid {SUCCESS_LINE};
        }}
        .pf-pill-danger {{
            background-color: {DANGER_TINT};
            color: {DANGER_TEXT};
            border: 1px solid {DANGER_LINE};
        }}
        .pf-pill-neutral {{
            background-color: {WARM_CANVAS};
            color: {CHARCOAL_TEXT};
            border: 1px solid {SAND_BORDER};
        }}

        /* Tabs */
        .stTabs [data-baseweb="tab-list"] {{
            gap: 0.35rem;
            border-bottom: 1px solid {SAND_BORDER};
            padding-bottom: 0;
        }}
        .stTabs [data-baseweb="tab"] {{
            background-color: transparent;
            border-radius: 8px 8px 0 0;
            padding: 0.55rem 1rem;
            color: {MUTED_TEXT};
            font-weight: 600;
            font-size: 0.88rem;
        }}
        .stTabs [data-baseweb="tab"]:hover {{
            background-color: {WARM_CARD};
            color: {CHARCOAL_TEXT};
        }}
        .stTabs [aria-selected="true"] {{
            background-color: {SOFT_ORANGE_TINT} !important;
            color: {DEEP_ORANGE} !important;
            border-bottom: 2px solid {PRIMARY_ORANGE} !important;
        }}

        /* Section headers & cards */
        .pf-section-title {{
            font-size: 0.98rem;
            font-weight: 700;
            color: {CHARCOAL_TEXT};
            margin: 0.25rem 0 0.75rem 0;
        }}

        /* Download & primary buttons */
        .stDownloadButton button, .stButton button {{
            background: linear-gradient(135deg, #F56415 0%, #E35513 100%);
            color: {PURE_WHITE};
            border: none;
            border-radius: 8px;
            font-weight: 600;
            padding: 0.48rem 1rem;
        }}
        .stDownloadButton button:hover, .stButton button:hover {{
            background: {DEEP_ORANGE};
            color: {PURE_WHITE};
        }}

        /* Clean dataframe border */
        [data-testid="stDataFrame"] {{
            border: 1px solid {SAND_BORDER};
            border-radius: 10px;
            overflow: hidden;
        }}
        </style>
        """,
        unsafe_allow_html=True,
    )


def style_plotly_figure(
    fig: go.Figure, height: int = 390, show_legend: bool = True
) -> go.Figure:
    """Apply consistent Warm Minimalist Ledger chart styling without overlapping text."""
    bottom_margin = 82 if show_legend else 36
    fig.update_layout(
        paper_bgcolor=PURE_WHITE,
        plot_bgcolor=PURE_WHITE,
        font=dict(
            family="Plus Jakarta Sans, -apple-system, BlinkMacSystemFont, sans-serif",
            color=CHARCOAL_TEXT,
            size=12,
        ),
        title=dict(
            font=dict(size=15, color=CHARCOAL_TEXT),
            x=0.02,
            y=0.96,
            xanchor="left",
            yanchor="top",
        ),
        margin=dict(l=24, r=28, t=58, b=bottom_margin),
        height=height,
        showlegend=show_legend,
        legend=dict(
            title_text="",
            orientation="h",
            yanchor="top",
            y=-0.22,
            xanchor="left",
            x=0,
            bgcolor="rgba(0,0,0,0)",
            font=dict(size=11, color=MUTED_TEXT),
        ),
    )
    fig.update_xaxes(
        showgrid=False,
        automargin=True,
        linecolor=SAND_BORDER,
        tickfont=dict(color=MUTED_TEXT, size=11),
        title_font=dict(color=MUTED_TEXT, size=11),
    )
    fig.update_yaxes(
        showgrid=True,
        automargin=True,
        gridcolor=SAND_BORDER,
        gridwidth=1,
        zeroline=False,
        linecolor=SAND_BORDER,
        tickfont=dict(color=MUTED_TEXT, size=11),
        title_font=dict(color=MUTED_TEXT, size=11),
    )
    return fig


@st.cache_data(show_spinner=False)
def get_default_dataset() -> tuple[pd.DataFrame, str]:
    return load_default_data()


def apply_filters(df: pd.DataFrame) -> pd.DataFrame:
    """Render sidebar filters and return filtered DataFrame."""
    st.sidebar.markdown("## Filter Analisis")

    min_date = df["tanggal"].min().date()
    max_date = df["tanggal"].max().date()
    date_range = st.sidebar.date_input(
        "Rentang Tanggal",
        value=(min_date, max_date),
        min_value=min_date,
        max_value=max_date,
    )

    if isinstance(date_range, tuple) and len(date_range) == 2:
        start_date, end_date = date_range
    else:
        start_date = end_date = date_range[0] if isinstance(date_range, tuple) else date_range

    mask = (df["tanggal"].dt.date >= start_date) & (df["tanggal"].dt.date <= end_date)

    jenis_hari = st.sidebar.radio(
        "Pola Hari",
        options=["Semua Hari", "Hari Kerja (Senin–Jumat)", "Akhir Pekan (Sabtu–Minggu)"],
        index=0,
    )
    if jenis_hari == "Hari Kerja (Senin–Jumat)":
        mask &= ~df["is_akhir_pekan"]
    elif jenis_hari == "Akhir Pekan (Sabtu–Minggu)":
        mask &= df["is_akhir_pekan"]

    produk_opts = sorted(df["produk"].dropna().unique().tolist())
    selected_produk = st.sidebar.multiselect(
        "Produk (Pemasukan)",
        options=produk_opts,
        default=produk_opts,
    )
    if selected_produk and len(selected_produk) < len(produk_opts):
        mask &= (df["jenis"] != "Pemasukan") | (df["produk"].isin(selected_produk))

    channel_opts = sorted(df["channel"].dropna().unique().tolist())
    selected_channel = st.sidebar.multiselect(
        "Channel Penjualan",
        options=channel_opts,
        default=channel_opts,
    )
    if selected_channel and len(selected_channel) < len(channel_opts):
        mask &= (df["jenis"] != "Pemasukan") | (df["channel"].isin(selected_channel))

    metode_opts = sorted(df["metode_bayar"].dropna().unique().tolist())
    selected_metode = st.sidebar.multiselect(
        "Metode Pembayaran",
        options=metode_opts,
        default=metode_opts,
    )
    if selected_metode and len(selected_metode) < len(metode_opts):
        mask &= df["metode_bayar"].isin(selected_metode)

    kategori_keluar_opts = sorted(
        df.loc[df["jenis"] == "Pengeluaran", "kategori"].dropna().unique().tolist()
    )
    selected_kat_keluar = st.sidebar.multiselect(
        "Kategori Pengeluaran",
        options=kategori_keluar_opts,
        default=kategori_keluar_opts,
    )
    if selected_kat_keluar and len(selected_kat_keluar) < len(kategori_keluar_opts):
        mask &= (df["jenis"] != "Pengeluaran") | (df["kategori"].isin(selected_kat_keluar))

    return df.loc[mask].copy()


def render_header(df_filtered: pd.DataFrame, source_label: str) -> None:
    """Render editorial ledger header."""
    if df_filtered.empty:
        period_str = "Tidak ada data"
    else:
        t_min = df_filtered["tanggal"].min().strftime("%d %b %Y")
        t_max = df_filtered["tanggal"].max().strftime("%d %b %Y")
        period_str = f"{t_min} – {t_max}"

    st.markdown(
        f"""
        <div class="pf-header">
            <div>
                <span class="pf-eyebrow">Pumpkinut Finance · Sistem Pembukuan</span>
                <h1 class="pf-title">Dashboard Analisis Bisnis</h1>
                <p class="pf-subtitle">Pemantauan omzet, laba bersih, efektivitas channel, dan struktur biaya operasional UMKM.</p>
            </div>
            <div class="pf-period-badge">
                <div class="pf-period-label">Periode Aktif · {source_label}</div>
                <div class="pf-period-value">{period_str}</div>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_kpis(df: pd.DataFrame) -> None:
    """Display 4 Warm Minimalist Ledger KPI cards."""
    df_masuk = df[df["jenis"] == "Pemasukan"]
    df_keluar = df[df["jenis"] == "Pengeluaran"]

    total_pemasukan = df_masuk["nominal"].sum()
    total_pengeluaran = df_keluar["nominal"].sum()
    total_laba = total_pemasukan - total_pengeluaran
    margin = (total_laba / total_pemasukan * 100) if total_pemasukan > 0 else 0.0
    expense_ratio = (total_pengeluaran / total_pemasukan * 100) if total_pemasukan > 0 else 0.0

    jml_transaksi = len(df_masuk)
    aov = df_masuk["nominal"].mean() if jml_transaksi > 0 else 0.0
    total_qty = int(df_masuk["qty"].fillna(0).sum())

    laba_pill_cls = "pf-pill-success" if total_laba >= 0 else "pf-pill-danger"
    laba_pill_txt = f"Profit {margin:.1f}%" if total_laba >= 0 else f"Rugi {margin:.1f}%"

    st.markdown(
        f"""
        <div class="pf-kpi-grid">
            <div class="pf-kpi-card">
                <div class="pf-kpi-top">
                    <span class="pf-kpi-label">Total Pemasukan</span>
                    <span class="pf-pill pf-pill-orange">{jml_transaksi:,} order</span>
                </div>
                <div class="pf-kpi-value">{format_rp(total_pemasukan)}</div>
                <div class="pf-kpi-sub">Total item terjual: {total_qty:,} pcs</div>
            </div>
            <div class="pf-kpi-card">
                <div class="pf-kpi-top">
                    <span class="pf-kpi-label">Total Pengeluaran</span>
                    <span class="pf-pill pf-pill-danger">{expense_ratio:.1f}% omzet</span>
                </div>
                <div class="pf-kpi-value">{format_rp(total_pengeluaran)}</div>
                <div class="pf-kpi-sub">{len(df_keluar):,} catatan biaya operasional</div>
            </div>
            <div class="pf-kpi-card">
                <div class="pf-kpi-top">
                    <span class="pf-kpi-label">Laba Bersih</span>
                    <span class="pf-pill {laba_pill_cls}">{laba_pill_txt}</span>
                </div>
                <div class="pf-kpi-value">{format_rp(total_laba)}</div>
                <div class="pf-kpi-sub">Selisih pemasukan terhadap biaya</div>
            </div>
            <div class="pf-kpi-card">
                <div class="pf-kpi-top">
                    <span class="pf-kpi-label">Rata-rata Order (AOV)</span>
                    <span class="pf-pill pf-pill-neutral">Per transaksi</span>
                </div>
                <div class="pf-kpi-value">{format_rp(aov)}</div>
                <div class="pf-kpi-sub">Rata-rata {total_qty / jml_transaksi if jml_transaksi else 0:.1f} item / transaksi</div>
            </div>
        </div>
        """,
        unsafe_allow_html=True,
    )


def render_tab_keuangan(df: pd.DataFrame) -> None:
    """Tab 1: Monthly financial trends, YoY comparison, and calendar cashflow."""
    monthly = build_monthly_summary(df)
    if monthly.empty:
        st.info("Tidak ada data untuk rentang filter yang dipilih.")
        return

    fig_trend = go.Figure()
    fig_trend.add_trace(
        go.Bar(
            x=monthly["periode"],
            y=monthly["total_pemasukan"],
            name="Pemasukan",
            marker_color=PRIMARY_ORANGE,
            hovertemplate="Periode %{x}<br>Pemasukan: Rp%{y:,.0f}<extra></extra>",
        )
    )
    fig_trend.add_trace(
        go.Bar(
            x=monthly["periode"],
            y=monthly["total_pengeluaran"],
            name="Pengeluaran",
            marker_color=ESPRESSO_INK,
            hovertemplate="Periode %{x}<br>Pengeluaran: Rp%{y:,.0f}<extra></extra>",
        )
    )
    fig_trend.add_trace(
        go.Scatter(
            x=monthly["periode"],
            y=monthly["laba_rugi"],
            name="Laba Bersih",
            mode="lines+markers",
            line=dict(color=SUCCESS_TEXT, width=2.8),
            marker=dict(size=6, color=SUCCESS_TEXT),
            hovertemplate="Periode %{x}<br>Laba Bersih: Rp%{y:,.0f}<extra></extra>",
        )
    )
    fig_trend.update_layout(
        title="Tren Pemasukan, Pengeluaran & Laba Bersih Bulanan",
        barmode="group",
        xaxis_title="Periode (YYYY-MM)",
        yaxis_title="Nominal (Rp)",
        hovermode="x unified",
    )
    style_plotly_figure(fig_trend, height=410)
    st.plotly_chart(fig_trend, width="stretch")

    col_left, col_right = st.columns(2)

    with col_left:
        df_masuk = df[df["jenis"] == "Pemasukan"]
        if not df_masuk.empty and df_masuk["tahun"].nunique() > 1:
            yoy = df_masuk.groupby(["tahun", "bulan"])["nominal"].sum().reset_index()
            yoy["tahun"] = yoy["tahun"].astype(str)
            fig_yoy = px.line(
                yoy,
                x="bulan",
                y="nominal",
                color="tahun",
                markers=True,
                color_discrete_sequence=[WALUH_GOLD, PRIMARY_ORANGE, ESPRESSO_INK],
                title="Perbandingan Pemasukan Tahun ke Tahun (YoY)",
                labels={"bulan": "Bulan ke-", "nominal": "Pemasukan (Rp)", "tahun": "Tahun"},
            )
            fig_yoy.update_xaxes(dtick=1)
            style_plotly_figure(fig_yoy, height=360)
            st.plotly_chart(fig_yoy, width="stretch")
        else:
            fig_margin = px.area(
                monthly,
                x="periode",
                y="profit_margin_persen",
                title="Tren Profit Margin Bulanan (%)",
                labels={"periode": "Periode", "profit_margin_persen": "Profit Margin (%)"},
                color_discrete_sequence=[SUCCESS_TEXT],
            )
            style_plotly_figure(fig_margin, height=360)
            st.plotly_chart(fig_margin, width="stretch")

    with col_right:
        harian_minggu = (
            df.groupby(["hari_ke", "nama_hari", "jenis"])["nominal"]
            .sum()
            .reset_index()
            .sort_values("hari_ke")
        )
        fig_hari = px.bar(
            harian_minggu,
            x="nama_hari",
            y="nominal",
            color="jenis",
            barmode="group",
            category_orders={"nama_hari": NAMA_HARI_ID},
            color_discrete_map={"Pemasukan": PRIMARY_ORANGE, "Pengeluaran": ESPRESSO_INK},
            title="Arus Kas berdasarkan Hari dalam Minggu",
            labels={"nama_hari": "Hari", "nominal": "Total Nominal (Rp)", "jenis": "Jenis"},
        )
        style_plotly_figure(fig_hari, height=360)
        st.plotly_chart(fig_hari, width="stretch")

    st.markdown('<div class="pf-section-title">Ringkasan Tabel Bulanan</div>', unsafe_allow_html=True)
    display_monthly = monthly.copy()
    display_monthly["total_pemasukan"] = display_monthly["total_pemasukan"].map(format_rp)
    display_monthly["total_pengeluaran"] = display_monthly["total_pengeluaran"].map(format_rp)
    display_monthly["laba_rugi"] = display_monthly["laba_rugi"].map(format_rp)
    display_monthly["profit_margin_persen"] = display_monthly["profit_margin_persen"].map(
        lambda x: f"{x:.2f}%"
    )
    display_monthly.columns = [
        "Periode",
        "Total Pemasukan",
        "Total Pengeluaran",
        "Laba/Rugi",
        "Profit Margin",
        "Jumlah Transaksi Penjualan",
    ]
    st.dataframe(display_monthly, width="stretch", hide_index=True)


def render_tab_produk(df: pd.DataFrame) -> None:
    """Tab 2: Product performance (revenue, volume, contribution, and monthly trend)."""
    df_masuk = df[df["jenis"] == "Pemasukan"].dropna(subset=["produk"])
    if df_masuk.empty:
        st.info("Tidak ada data penjualan produk pada filter saat ini.")
        return

    prod_summary = (
        df_masuk.groupby("produk", as_index=False)
        .agg(
            pendapatan=("nominal", "sum"),
            volume_item=("qty", "sum"),
            jumlah_transaksi=("id_transaksi", "count"),
            harga_rata=("harga_satuan", "mean"),
        )
        .sort_values("pendapatan", ascending=False)
    )
    total_rev = prod_summary["pendapatan"].sum()
    total_vol = prod_summary["volume_item"].sum()
    prod_summary["kontribusi_pendapatan_%"] = (
        prod_summary["pendapatan"] / total_rev * 100
    ).round(1)
    prod_summary["kontribusi_volume_%"] = (
        prod_summary["volume_item"] / total_vol * 100
    ).round(1)

    c1, c2 = st.columns(2)
    with c1:
        fig_rev = px.bar(
            prod_summary,
            x="produk",
            y="pendapatan",
            color="produk",
            text_auto=".3s",
            color_discrete_map=PALETTE_PRODUK,
            title="Pendapatan per Produk (Rp)",
            labels={"produk": "Produk", "pendapatan": "Pendapatan (Rp)"},
        )
        style_plotly_figure(fig_rev, height=380, show_legend=False)
        fig_rev.update_traces(textposition="outside", cliponaxis=False)
        st.plotly_chart(fig_rev, width="stretch")

    with c2:
        fig_share = px.pie(
            prod_summary,
            names="produk",
            values="volume_item",
            hole=0.48,
            color="produk",
            color_discrete_map=PALETTE_PRODUK,
            title="Proporsi Volume Terjual per Produk (Item)",
        )
        fig_share.update_traces(textposition="inside", textinfo="percent+label")
        style_plotly_figure(fig_share, height=380, show_legend=False)
        st.plotly_chart(fig_share, width="stretch")

    prod_monthly = (
        df_masuk.groupby(["periode", "produk"], as_index=False)["nominal"]
        .sum()
        .sort_values("periode")
    )
    fig_prod_trend = px.line(
        prod_monthly,
        x="periode",
        y="nominal",
        color="produk",
        markers=True,
        color_discrete_map=PALETTE_PRODUK,
        title="Tren Pendapatan Bulanan per Produk",
        labels={"periode": "Periode", "nominal": "Pendapatan (Rp)", "produk": "Produk"},
    )
    style_plotly_figure(fig_prod_trend, height=380)
    st.plotly_chart(fig_prod_trend, width="stretch")

    st.markdown('<div class="pf-section-title">Detail Performa Produk</div>', unsafe_allow_html=True)
    tbl = prod_summary.copy()
    tbl["pendapatan"] = tbl["pendapatan"].map(format_rp)
    tbl["harga_rata"] = tbl["harga_rata"].map(format_rp)
    tbl["volume_item"] = tbl["volume_item"].astype(int)
    tbl.columns = [
        "Produk",
        "Pendapatan",
        "Volume (Item)",
        "Jumlah Transaksi",
        "Harga Rata-rata",
        "Kontribusi Pendapatan (%)",
        "Kontribusi Volume (%)",
    ]
    st.dataframe(tbl, width="stretch", hide_index=True)


def render_tab_channel(df: pd.DataFrame) -> None:
    """Tab 3: Sales channel effectiveness & payment methods."""
    df_masuk = df[df["jenis"] == "Pemasukan"]
    if df_masuk.empty:
        st.info("Tidak ada data penjualan pada filter saat ini.")
        return

    df_ch = df_masuk.dropna(subset=["channel"])
    if not df_ch.empty:
        ch_summary = (
            df_ch.groupby("channel", as_index=False)
            .agg(
                total_omzet=("nominal", "sum"),
                jumlah_transaksi=("id_transaksi", "count"),
                aov=("nominal", "mean"),
                total_item=("qty", "sum"),
            )
            .sort_values("total_omzet", ascending=False)
        )

        c1, c2 = st.columns(2)
        with c1:
            fig_ch = px.bar(
                ch_summary,
                x="channel",
                y="total_omzet",
                color="channel",
                text_auto=".3s",
                color_discrete_sequence=[PRIMARY_ORANGE, WALUH_GOLD, ESPRESSO_INK],
                title="Total Omzet per Channel Penjualan",
                labels={"channel": "Channel", "total_omzet": "Total Omzet (Rp)"},
            )
            style_plotly_figure(fig_ch, height=370, show_legend=False)
            fig_ch.update_traces(textposition="outside", cliponaxis=False)
            st.plotly_chart(fig_ch, width="stretch")

        with c2:
            fig_aov = px.bar(
                ch_summary,
                x="channel",
                y="aov",
                color="channel",
                text_auto=",.0f",
                color_discrete_sequence=[PRIMARY_ORANGE, WALUH_GOLD, ESPRESSO_INK],
                title="Rata-rata Nilai Transaksi (AOV) per Channel",
                labels={"channel": "Channel", "aov": "AOV (Rp)"},
            )
            style_plotly_figure(fig_aov, height=370, show_legend=False)
            fig_aov.update_traces(textposition="outside", cliponaxis=False)
            st.plotly_chart(fig_aov, width="stretch")

    c3, c4 = st.columns(2)
    with c3:
        metode_summary = (
            df_masuk.groupby("metode_bayar", as_index=False)["nominal"]
            .sum()
            .sort_values("nominal", ascending=False)
        )
        fig_metode = px.pie(
            metode_summary,
            names="metode_bayar",
            values="nominal",
            hole=0.45,
            color_discrete_sequence=PALETTE_WARM_SERIES,
            title="Distribusi Omzet berdasarkan Metode Pembayaran",
        )
        style_plotly_figure(fig_metode, height=360)
        st.plotly_chart(fig_metode, width="stretch")

    with c4:
        if not df_ch.dropna(subset=["produk"]).empty:
            ch_prod = (
                df_ch.dropna(subset=["produk"])
                .groupby(["channel", "produk"], as_index=False)["nominal"]
                .sum()
            )
            fig_ch_prod = px.bar(
                ch_prod,
                x="channel",
                y="nominal",
                color="produk",
                color_discrete_map=PALETTE_PRODUK,
                title="Komposisi Penjualan Produk di Setiap Channel",
                labels={"channel": "Channel", "nominal": "Omzet (Rp)", "produk": "Produk"},
            )
            style_plotly_figure(fig_ch_prod, height=360)
            st.plotly_chart(fig_ch_prod, width="stretch")


def render_tab_pengeluaran(df: pd.DataFrame) -> None:
    """Tab 4: Cost structure & calendar pattern of expenses vs income."""
    df_keluar = df[df["jenis"] == "Pengeluaran"]
    if df_keluar.empty:
        st.info("Tidak ada data pengeluaran pada filter saat ini.")
        return

    kat_summary = (
        df_keluar.groupby("kategori", as_index=False)
        .agg(total_biaya=("nominal", "sum"), frekuensi=("id_transaksi", "count"))
        .sort_values("total_biaya", ascending=False)
    )
    total_biaya = kat_summary["total_biaya"].sum()
    kat_summary["porsi_%"] = (kat_summary["total_biaya"] / total_biaya * 100).round(1)

    c1, c2 = st.columns(2)
    with c1:
        fig_kat = px.bar(
            kat_summary,
            x="total_biaya",
            y="kategori",
            orientation="h",
            text="porsi_%",
            title="Struktur Biaya berdasarkan Kategori Pengeluaran",
            labels={"total_biaya": "Total Pengeluaran (Rp)", "kategori": "Kategori"},
            color_discrete_sequence=[DEEP_ORANGE],
        )
        fig_kat.update_traces(
            texttemplate="%{text}%", textposition="outside", cliponaxis=False
        )
        style_plotly_figure(fig_kat, height=400, show_legend=False)
        max_biaya = kat_summary["total_biaya"].max()
        fig_kat.update_layout(
            yaxis={"categoryorder": "total ascending"},
            xaxis={"range": [0, max_biaya * 1.18]},
        )
        st.plotly_chart(fig_kat, width="stretch")

    with c2:
        kat_monthly = (
            df_keluar.groupby(["periode", "kategori"], as_index=False)["nominal"]
            .sum()
            .sort_values("periode")
        )
        fig_kat_trend = px.bar(
            kat_monthly,
            x="periode",
            y="nominal",
            color="kategori",
            color_discrete_sequence=PALETTE_WARM_SERIES,
            title="Tren Pengeluaran Bulanan per Kategori",
            labels={"periode": "Periode", "nominal": "Pengeluaran (Rp)", "kategori": "Kategori"},
        )
        style_plotly_figure(fig_kat_trend, height=400, show_legend=True)
        st.plotly_chart(fig_kat_trend, width="stretch")

    pola_tgl = (
        df.groupby(["tanggal_bulan", "jenis"], as_index=False)["nominal"]
        .mean()
        .sort_values("tanggal_bulan")
    )
    fig_tgl = px.line(
        pola_tgl,
        x="tanggal_bulan",
        y="nominal",
        color="jenis",
        markers=True,
        color_discrete_map={"Pemasukan": PRIMARY_ORANGE, "Pengeluaran": ESPRESSO_INK},
        title="Pola Kalender: Rata-rata Pemasukan vs Pengeluaran per Tanggal (1–31)",
        labels={
            "tanggal_bulan": "Tanggal dalam Bulan",
            "nominal": "Rata-rata Nominal (Rp)",
            "jenis": "Jenis",
        },
    )
    fig_tgl.update_xaxes(dtick=1)
    style_plotly_figure(fig_tgl, height=350)
    st.plotly_chart(fig_tgl, width="stretch")


def render_tab_data(df: pd.DataFrame) -> None:
    """Tab 5: Interactive transaction table and CSV/Excel export."""
    search = st.text_input(
        "Cari transaksi (ID, kategori, produk, channel, atau metode bayar)"
    )
    df_view = df.copy()
    if search.strip():
        q = search.strip().lower()
        search_cols = ["id_transaksi", "jenis", "kategori", "produk", "channel", "metode_bayar"]
        mask = pd.Series(False, index=df_view.index)
        for col in search_cols:
            mask |= df_view[col].fillna("").astype(str).str.lower().str.contains(q, regex=False)
        df_view = df_view[mask]

    st.caption(f"Menampilkan {len(df_view):,} dari {len(df):,} baris transaksi terfilter.")

    cols_show = [
        "id_transaksi",
        "tanggal",
        "jenis",
        "kategori",
        "produk",
        "qty",
        "harga_satuan",
        "diskon_rp",
        "nominal",
        "channel",
        "metode_bayar",
        "nama_hari",
    ]
    df_display = df_view[[c for c in cols_show if c in df_view.columns]].copy()
    df_display["tanggal"] = df_display["tanggal"].dt.strftime("%Y-%m-%d")

    st.dataframe(df_display, width="stretch", hide_index=True, height=420)

    c1, c2 = st.columns(2)
    with c1:
        st.download_button(
            label="Unduh Data Terfilter (CSV)",
            data=df_display.to_csv(index=False).encode("utf-8"),
            file_name="transaksi_terfilter.csv",
            mime="text/csv",
        )
    with c2:
        st.download_button(
            label="Unduh Data Terfilter (Excel)",
            data=to_excel_bytes(df_display),
            file_name="transaksi_terfilter.xlsx",
            mime="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        )


def main() -> None:
    inject_custom_css()

    st.sidebar.markdown("## Sumber Data")
    uploaded_file = st.sidebar.file_uploader(
        "Unggah Pembaruan Data (.csv / .xlsx)",
        type=["csv", "xlsx", "xls"],
        help="Mendukung format transaksi_bersih.csv atau Excel DataTransaksi (sheet TransaksiHarian).",
    )

    try:
        if uploaded_file is not None:
            df_all, source_label = load_uploaded_file(uploaded_file)
        else:
            df_all, source_label = get_default_dataset()
    except Exception as exc:
        st.error(f"Gagal memuat data: {exc}")
        st.stop()

    st.sidebar.caption(
        f"Aktif: {source_label} ({len(df_all):,} baris)"
    )

    df_filtered = apply_filters(df_all)

    render_header(df_filtered, source_label)
    render_kpis(df_filtered)

    tab1, tab2, tab3, tab4, tab5 = st.tabs(
        [
            "Ringkasan & Tren Keuangan",
            "Performa Produk",
            "Channel & Pembayaran",
            "Struktur Pengeluaran",
            "Data & Ekspor",
        ]
    )

    with tab1:
        render_tab_keuangan(df_filtered)
    with tab2:
        render_tab_produk(df_filtered)
    with tab3:
        render_tab_channel(df_filtered)
    with tab4:
        render_tab_pengeluaran(df_filtered)
    with tab5:
        render_tab_data(df_filtered)


if __name__ == "__main__":
    main()
