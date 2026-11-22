import React, { useState } from 'react';
import {
  Calendar,
  Store,
  FileText,
  Hash,
  User,
  RotateCcw,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import TransactionTypeSelector from './TransactionTypeSelector';
import TransactionAmountInput from './TransactionAmountInput';
import PaymentMethodSelector from './PaymentMethodSelector';

const INCOME_CATEGORIES = [
  'Penjualan Bolu Gulung & Pie Labu',
  'Penjualan Minuman & Kopi Botol',
  'Pesanan Hampers & Catering',
  'Pemasukan Lain-lain',
];

const EXPENSE_CATEGORIES = [
  'Pembelian Bahan Baku Dapur',
  'Kemasan & Kardus Hampers',
  'Operasional & Listrik Gerai',
  'Biaya Pengiriman / Kurir',
];

const createInitialFormData = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());

  return {
    type: 'income',
    amount: 0,
    dateTime: date.toISOString().slice(0, 16),
    category: INCOME_CATEGORIES[0],
    description: '',
    paymentMethod: 'cash',
    receiptNumber: '',
    customerName: '',
    notes: '',
  };
};

export default function TransactionForm({ onSubmitTransaction, onPrintSlip }) {
  const [formData, setFormData] = useState(createInitialFormData);
  const [formError, setFormError] = useState('');

  const handleTypeChange = (newType) => {
    const defaultCat =
      newType === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0];
    setFormData((prev) => ({
      ...prev,
      type: newType,
      category: defaultCat,
    }));
  };

  const handleReset = () => {
    setFormData(createInitialFormData());
    setFormError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.amount || formData.amount <= 0) {
      setFormError('Masukkan nominal transaksi yang lebih besar dari Rp 0.');
      return;
    }

    onSubmitTransaction?.(formData);
    setFormError('');
    setFormData(createInitialFormData());
  };

  const categories =
    formData.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-7"
    >
      <div className="space-y-6">
        {/* 1. Jenis Arus Kas */}
        <TransactionTypeSelector
          value={formData.type}
          onChange={handleTypeChange}
        />

        {/* 2. Nominal Transaksi */}
        <TransactionAmountInput
          amount={formData.amount}
          type={formData.type}
          onChange={(val) => setFormData((prev) => ({ ...prev, amount: val }))}
        />

        {/* 3. Tanggal & Kategori */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Tanggal & Waktu Transaksi
            </label>
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="datetime-local"
                value={formData.dateTime}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, dateTime: e.target.value }))
                }
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3.5 pl-10 text-sm font-semibold text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white focus:ring-2 focus:ring-orange-500/15"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Sesuai waktu shift laci kasir berjalan
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Kategori Transaksi
            </label>
            <div className="relative flex items-center">
              <Store className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData((prev) => ({ ...prev, category: e.target.value }))
                }
                className="w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-8 pl-10 text-sm font-semibold text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white focus:ring-2 focus:ring-orange-500/15"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Pos pembukuan otomatis terupdate
            </p>
          </div>
        </div>

        {/* 4. Deskripsi Transaksi */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Deskripsi Transaksi
          </label>
          <div className="relative flex items-center">
            <FileText className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={formData.description}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
              placeholder="Contoh: Penjualan 5 box Pie Labu Madu Special"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-4 pl-10 text-sm font-medium text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white focus:ring-2 focus:ring-orange-500/15"
            />
          </div>
        </div>

        {/* 5. Metode Pembayaran */}
        <PaymentMethodSelector
          value={formData.paymentMethod}
          onChange={(method) =>
            setFormData((prev) => ({ ...prev, paymentMethod: method }))
          }
        />

        {/* 6. Nomor Nota & Nama Pembeli (Opsional) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Nomor Nota / Struk Fisik{' '}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <div className="relative flex items-center">
              <Hash className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={formData.receiptNumber}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    receiptNumber: e.target.value,
                  }))
                }
                placeholder="Misal: STR-202410-098"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-4 pl-10 text-sm text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-slate-700">
              Nama Pembeli / Rekanan{' '}
              <span className="font-normal text-slate-400">(Opsional)</span>
            </label>
            <div className="relative flex items-center">
              <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={formData.customerName}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    customerName: e.target.value,
                  }))
                }
                placeholder="Misal: Ibu Maya (Kantor Pos)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-4 pl-10 text-sm text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* 7. Catatan Tambahan */}
        <div>
          <label className="mb-1.5 block text-xs font-bold text-slate-700">
            Catatan Tambahan
          </label>
          <textarea
            rows={3}
            value={formData.notes}
            onChange={(e) =>
              setFormData((prev) => ({ ...prev, notes: e.target.value }))
            }
            placeholder="Catatan internal kasir (contoh: kemasan kardus cokelat edisi hampers khusus pita emas)..."
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-sm text-slate-800 transition outline-none focus:border-[#E05A1E] focus:bg-white focus:ring-2 focus:ring-orange-500/15"
          />
        </div>
      </div>

      {formError && (
        <p role="alert" className="mt-4 text-sm font-medium text-rose-600">
          {formError}
        </p>
      )}

      {/* Footer Tombol Form */}
      <div className="mt-7 flex flex-col-reverse items-center justify-between gap-3 border-t border-slate-100 pt-5 sm:flex-row">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 sm:w-auto"
        >
          <RotateCcw className="h-4 w-4" />
          Reset Formulir
        </button>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <button
            type="button"
            onClick={() => onPrintSlip?.(formData)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Printer className="h-4 w-4 text-slate-500" />
            Cetak Slip
          </button>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#E05A1E] px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/25 transition hover:bg-[#c94e17] active:scale-[0.99]"
          >
            <CheckCircle2 className="h-4 w-4" />
            + Simpan Transaksi
          </button>
        </div>
      </div>
    </form>
  );
}