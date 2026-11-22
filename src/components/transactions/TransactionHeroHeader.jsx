import React from 'react';
import { History, X, Store } from 'lucide-react';

export default function TransactionHeroHeader({
  cashierCode = 'KASIR AKTIF #01',
  outletName = 'Pumpkinutfood Gerai Pusat',
  onCancel,
  onViewHistory,
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
      {/* Bagian Kiri: Badge Shift & Judul Hero */}
      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2.5 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 font-bold tracking-wide text-[#E05A1E]">
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E05A1E]" />
            {cashierCode}
          </span>
          <span className="text-slate-300">•</span>
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <Store className="h-3.5 w-3.5 text-slate-400" />
            {outletName}
          </span>
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Catat Transaksi Baru
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Formulir pencatatan penjualan harian dan pengeluaran operasional toko.
        </p>
      </div>

      {/* Bagian Kanan: Tombol Aksi */}
      <div className="flex items-center gap-3 self-start sm:self-center">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 active:scale-[0.99]"
        >
          <X className="h-4 w-4 text-slate-400" />
          Batal
        </button>

        <button
          type="button"
          onClick={onViewHistory}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-orange-200 bg-orange-50/80 px-4 py-2.5 text-sm font-semibold text-[#E05A1E] transition hover:bg-orange-100/80 active:scale-[0.99]"
        >
          <History className="h-4 w-4" />
          Lihat Riwayat
        </button>
      </div>
    </div>
  );
}