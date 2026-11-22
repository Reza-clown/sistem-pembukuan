import React from 'react';
import { ShoppingBag, ShoppingCart, ChevronRight } from 'lucide-react';

const DEFAULT_RECENT = [
  {
    id: 1,
    title: '3 Pie Labu & Kopi Botol',
    time: '15:42 WIB',
    method: 'Tunai',
    amount: 215000,
    type: 'income',
    tag: 'Penjualan',
  },
  {
    id: 2,
    title: 'Bahan Telur Ayam & Msn',
    time: '14:15 WIB',
    method: 'Tunai Toko',
    amount: 180000,
    type: 'expense',
    tag: 'Bahan Baku',
  },
  {
    id: 3,
    title: 'Bolu Gulung Labu Cokelat',
    time: '13:30 WIB',
    method: 'QRIS BCA',
    amount: 170000,
    type: 'income',
    tag: 'Penjualan',
  },
];

export default function RecentTransactions({
  transactions = DEFAULT_RECENT,
  totalSessionCount = 31,
  onViewAll,
}) {
  const formatRp = (num) => new Intl.NumberFormat('id-ID').format(num);

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Transaksi Terakhir</h3>
          <p className="text-xs text-slate-400">Baru saja dicatat kasir</p>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="inline-flex items-center gap-0.5 text-xs font-bold text-[#E05A1E] hover:underline"
        >
          Lihat Semua
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Daftar Item */}
      <div className="mt-4 space-y-2.5">
        {transactions.map((item) => {
          const isIncome = item.type === 'income';
          return (
            <div
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition hover:bg-slate-50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    isIncome
                      ? 'bg-emerald-100/80 text-emerald-600'
                      : 'bg-rose-100/80 text-rose-600'
                  }`}
                >
                  {isIncome ? (
                    <ShoppingBag className="h-4 w-4" />
                  ) : (
                    <ShoppingCart className="h-4 w-4" />
                  )}
                </div>

                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-slate-800">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {item.time} • {item.method}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p
                  className={`text-xs font-extrabold ${
                    isIncome ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {isIncome ? '+Rp ' : '-Rp '}
                  {formatRp(item.amount)}
                </p>
                <span
                  className={`mt-1 inline-block rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                    isIncome
                      ? 'bg-emerald-100/80 text-emerald-700'
                      : 'bg-rose-100/80 text-rose-700'
                  }`}
                >
                  {item.tag}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
        <span className="text-slate-400">Akumulasi sesi kasir ini:</span>
        <span className="font-bold text-slate-800">
          {totalSessionCount} Transaksi
        </span>
      </div>
    </div>
  );
}