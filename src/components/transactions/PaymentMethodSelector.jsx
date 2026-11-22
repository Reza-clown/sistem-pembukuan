import React from 'react';
import { Banknote, QrCode } from 'lucide-react';

export default function PaymentMethodSelector({ value = 'cash', onChange }) {
  const methods = [
    {
      id: 'cash',
      title: 'Tunai (Laci Kasir)',
      subtitle: 'Uang fisik langsung masuk kas',
      icon: Banknote,
    },
    {
      id: 'transfer_qris',
      title: 'Transfer Bank / QRIS',
      subtitle: 'BCA / Mandiri / QRIS Dinamis',
      icon: QrCode,
    },
  ];

  return (
    <div>
      <label className="mb-2 block text-xs font-bold text-slate-700">
        Metode Pembayaran
      </label>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {methods.map((method) => {
          const Icon = method.icon;
          const isSelected = value === method.id;

          return (
            <button
              key={method.id}
              type="button"
              onClick={() => onChange(method.id)}
              className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                isSelected
                  ? 'border-[#E05A1E] bg-orange-50/40 ring-1 ring-[#E05A1E]'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
              }`}
            >
              {/* Radio Indicator */}
              <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-white">
                {isSelected && (
                  <div className="h-2.5 w-2.5 rounded-full bg-[#E05A1E]" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isSelected ? 'text-[#E05A1E]' : 'text-slate-500'
                    }`}
                  />
                  <span className="truncate text-sm font-bold text-slate-900">
                    {method.title}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{method.subtitle}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}