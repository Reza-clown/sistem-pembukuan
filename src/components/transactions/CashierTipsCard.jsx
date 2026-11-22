import React from 'react';
import { Lightbulb, ArrowRight } from 'lucide-react';

export default function CashierTipsCard({ onOpenSop }) {
  return (
    <div className="rounded-3xl border border-orange-200/80 bg-[#FFF8F3] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-100 text-[#E05A1E]">
          <Lightbulb className="h-4 w-4" />
        </div>

        <div>
          <h4 className="text-xs font-bold text-slate-900">Tips Kasir UMKM</h4>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Simpan nota pembelian fisik bahan baku langsung di laci khusus B3.
            Jika transaksi lewat QRIS, pastikan status &ldquo;Berhasil&rdquo; muncul di
            handphone kasir sebelum menyerahkan kantong belanja.
          </p>
          <button
            type="button"
            onClick={onOpenSop}
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#E05A1E] transition hover:underline"
          >
            Buka SOP Kasir Lengkap
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}