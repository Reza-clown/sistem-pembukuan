import React from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';

export default function TransactionTypeSelector({ value = 'income', onChange }) {
  const isIncome = value === 'income';

  return (
    <div>
      <label className="mb-2.5 block text-[11px] font-bold tracking-wider text-slate-400 uppercase">
        JENIS ARUS KAS
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Tombol Pemasukan */}
        <button
          type="button"
          onClick={() => onChange('income')}
          className={`flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-bold transition-all ${
            isIncome
              ? 'bg-[#E05A1E] text-white shadow-md shadow-orange-500/25 ring-2 ring-[#E05A1E] ring-offset-1'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ArrowDownLeft
            className={`h-4 w-4 ${isIncome ? 'text-white' : 'text-emerald-600'}`}
          />
          <span>Pemasukan (Uang Masuk / Penjualan)</span>
        </button>

        {/* Tombol Pengeluaran */}
        <button
          type="button"
          onClick={() => onChange('expense')}
          className={`flex items-center justify-center gap-2.5 rounded-2xl px-4 py-3.5 text-sm font-bold transition-all ${
            !isIncome
              ? 'bg-rose-600 text-white shadow-md shadow-rose-500/25 ring-2 ring-rose-600 ring-offset-1'
              : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <ArrowUpRight
            className={`h-4 w-4 ${!isIncome ? 'text-white' : 'text-slate-500'}`}
          />
          <span>Pengeluaran (Beban Toko)</span>
        </button>
      </div>
    </div>
  );
}