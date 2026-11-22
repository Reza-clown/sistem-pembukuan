import React from 'react';
import { Wallet, CheckCircle2, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

export default function CashRegisterSummary({
  balance = 4820000,
  initialCash = 500000,
  totalIncome = 5240000,
  incomeCount = 28,
  totalExpense = 420000,
  expenseCount = 3,
  shiftCloseTime = '21:00',
  onOpenOpname,
}) {
  const formatRp = (num) =>
    new Intl.NumberFormat('id-ID').format(num);

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
      {/* Header Kartu */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-[#E05A1E]">
            <Wallet className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">Kas Fisik Laci</h3>
        </div>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold tracking-wide text-emerald-700 uppercase">
          SHIFT SEIMBANG
        </span>
      </div>

      {/* Saldo Riil */}
      <div className="mt-4">
        <p className="text-xs text-slate-400">Saldo Riil Terverifikasi</p>
        <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">
          Rp {formatRp(balance)}
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-600">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          Sesuai hitungan kas awal Rp {initialCash / 1000}rb
        </p>
      </div>

      {/* Grid Pemasukan vs Pengeluaran */}
      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <ArrowDownLeft className="h-3 w-3 text-emerald-600" />
            PEMASUKAN
          </p>
          <p className="mt-1 text-sm font-extrabold text-emerald-600">
            +Rp {formatRp(totalIncome)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {incomeCount} transaksi hari ini
          </p>
        </div>

        <div className="rounded-2xl bg-slate-50 p-3">
          <p className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            <ArrowUpRight className="h-3 w-3 text-rose-600" />
            PENGELUARAN
          </p>
          <p className="mt-1 text-sm font-extrabold text-rose-600">
            -Rp {formatRp(totalExpense)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {expenseCount} transaksi dapur
          </p>
        </div>
      </div>

      {/* Footer Opname */}
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
        <span className="text-slate-400">Tutup shift pukul {shiftCloseTime}</span>
        <button
          type="button"
          onClick={onOpenOpname}
          className="text-right font-bold text-[#E05A1E] transition hover:underline"
        >
          Hitung Fisik (Kas Opname)
        </button>
      </div>
    </div>
  );
}