import React from 'react';
import { XCircle } from 'lucide-react';

const PRESET_AMOUNTS = [
  { label: '+Rp 50rb', value: 50000 },
  { label: '+Rp 100rb', value: 100000 },
  { label: '+Rp 250rb', value: 250000 },
  { label: '+Rp 500rb', value: 500000 },
];

export default function TransactionAmountInput({
  amount = 350000,
  type = 'income',
  onChange,
}) {
  const isIncome = type === 'income';

  const formatNumber = (num) => {
    if (!num) return '';
    return new Intl.NumberFormat('id-ID').format(num);
  };

  const handleInputChange = (e) => {
    const rawValue = e.target.value.replace(/\D/g, '');
    onChange(rawValue ? parseInt(rawValue, 10) : 0);
  };

  const handleAddPreset = (addValue) => {
    onChange((Number(amount) || 0) + addValue);
  };

  return (
    <div
      className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
        isIncome
          ? 'border-orange-200/80 bg-[#FFF8F3]'
          : 'border-rose-200/80 bg-rose-50/50'
      }`}
    >
      {/* Header Nominal + Badge Status */}
      <div className="mb-2.5 flex items-center justify-between">
        <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
          NOMINAL TRANSAKSI (IDR)
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wide uppercase ${
            isIncome
              ? 'bg-emerald-100 text-emerald-700'
              : 'bg-rose-100 text-rose-700'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isIncome ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          {isIncome ? 'KAS MASUK' : 'KAS KELUAR'}
        </span>
      </div>

      {/* Kotak Input Angka Besar */}
      <div className="relative flex items-center rounded-xl border border-orange-200 bg-white px-4 py-3 shadow-2xs focus-within:border-[#E05A1E] focus-within:ring-2 focus-within:ring-orange-500/20">
        <span className="mr-2 text-lg font-bold text-slate-400">Rp</span>
        <input
          type="text"
          inputMode="numeric"
          value={formatNumber(amount)}
          onChange={handleInputChange}
          placeholder="0"
          className="w-full bg-transparent text-2xl font-extrabold tracking-tight text-slate-900 outline-none sm:text-3xl"
        />
        {amount > 0 && (
          <button
            type="button"
            onClick={() => onChange(0)}
            title="Kosongkan nominal"
            className="ml-2 text-slate-300 transition hover:text-slate-500"
          >
            <XCircle className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Baris Preset Cepat */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-slate-500">Preset Cepat:</span>
        {PRESET_AMOUNTS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            onClick={() => handleAddPreset(preset.value)}
            className="rounded-lg border border-slate-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-orange-300 hover:bg-orange-50 hover:text-[#E05A1E]"
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(350000)}
          className="rounded-lg border border-orange-200 bg-orange-100/80 px-2.5 py-1 text-xs font-bold text-[#E05A1E] transition hover:bg-orange-200/70"
        >
          Default 350rb
        </button>
      </div>
    </div>
  );
}