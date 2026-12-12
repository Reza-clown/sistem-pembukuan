import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildReceiptModel,
  buildReceiptWhatsAppMessage,
  buildWhatsAppReceiptUrl,
  formatDisplayWaNumber,
  normalizeIndonesianWaNumber,
} from './whatsappReceipt.js';

const SAMPLE_STORE_SETTINGS = {
  profile: {
    name: 'Pumpkinut Food',
    address: 'Jl. Giyanti 40, Cepu, Blora',
    phone: '0812-8899-2341',
    instagram: '@pumpkinutfood.cepu',
  },
  receipt: {
    paperWidth: '80mm',
  },
  owner: {
    name: 'Admin Kasir',
  },
};

test('normalizeIndonesianWaNumber handles 08, +62, 8, spaces, and dashes', () => {
  assert.equal(normalizeIndonesianWaNumber('0812-8899-2341'), '6281288992341');
  assert.equal(normalizeIndonesianWaNumber('+62 812 8899 2341'), '6281288992341');
  assert.equal(normalizeIndonesianWaNumber('8123456789'), '628123456789');
  assert.equal(normalizeIndonesianWaNumber('00628123456789'), '628123456789');
  assert.equal(normalizeIndonesianWaNumber('6208123456789'), '628123456789');
  assert.equal(normalizeIndonesianWaNumber('12345'), '');
  assert.equal(normalizeIndonesianWaNumber(''), '');
});

test('formatDisplayWaNumber formats stored numbers cleanly', () => {
  assert.equal(formatDisplayWaNumber('0812-8899-2341'), '0812-8899-2341');
  assert.equal(formatDisplayWaNumber('6281288992341'), '0812-8899-2341');
});

test('buildWhatsAppReceiptUrl generates targeted or contact-picker URL', () => {
  const targeted = buildWhatsAppReceiptUrl('0812-8899-2341', 'Halo *Nota*');
  assert.equal(
    targeted,
    'https://wa.me/6281288992341?text=Halo%20*Nota*',
  );

  const picker = buildWhatsAppReceiptUrl('', 'Halo *Nota*');
  assert.equal(picker, 'https://wa.me/?text=Halo%20*Nota*');
});

test('buildReceiptModel & WA message for Penjualan Produk (registered customer, cash)', () => {
  const model = buildReceiptModel({
    receiptData: {
      id: 'INV-20261210-0004',
      invoiceNumber: 'INV-20261210-0004',
      type: 'income',
      status: 'completed',
      transactionDate: '2026-12-10T09:55:00+07:00',
      customerId: 'cust-1',
      customerName: 'Budi Lama',
      paymentMethod: 'Tunai',
      cashierName: 'Owner Toko',
      menuItems: [
        {
          productId: 'PRD-001',
          productName: 'Eggroll',
          quantity: 2,
          unitPrice: 18000,
          lineSubtotal: 36000,
        },
      ],
      subtotal: 36000,
      discountAmount: 0,
      amount: 36000,
      amountPaid: 50000,
      changeAmount: 14000,
    },
    outletSettings: SAMPLE_STORE_SETTINGS,
    liveParty: {
      id: 'cust-1',
      name: 'Budi Santoso',
      phone: '0812-1111-2222',
    },
    isDraft: false,
    lang: 'ID',
  });

  assert.equal(model.badgeText, 'LUNAS');
  assert.equal(model.partyName, 'Budi Santoso');
  assert.equal(model.partyPhone, '0812-1111-2222');
  assert.equal(model.showSubtotalBreakdown, false);
  assert.equal(model.showCashTendered, true);

  const msg = buildReceiptWhatsAppMessage(model);
  assert.match(msg, /\*PUMPKINUT FOOD\*/);
  assert.match(msg, /\*NOTA TRANSAKSI \(LUNAS\)\*/);
  assert.match(msg, /No\. Nota : INV-20261210-0004/);
  assert.match(msg, /Pelanggan: Budi Santoso/);
  assert.match(msg, /Bayar    : Tunai/);
  assert.match(msg, /• Eggroll \(2 × Rp 18\.000\) = Rp 36\.000/);
  assert.match(msg, /\*TOTAL    : Rp 36\.000\*/);
  assert.match(msg, /Dibayar  : Rp 50\.000/);
  assert.match(msg, /Kembalian: Rp 14\.000/);
  assert.match(msg, /Terima kasih telah berbelanja di Pumpkinut Food!/);
  assert.match(msg, /IG: @pumpkinutfood\.cepu/);
  assert.doesNotMatch(msg, /Jenis Arus Kas/);
});

test('buildReceiptModel & WA message for Penjualan Produk with discount and QRIS omits cash lines', () => {
  const model = buildReceiptModel({
    receiptData: {
      id: 'INV-20261210-0005',
      type: 'income',
      status: 'completed',
      transactionDate: '2026-12-10T10:00:00+07:00',
      customerId: null,
      customerName: 'Pelanggan Umum',
      paymentMethod: 'QRIS',
      menuItems: [
        {
          productId: 'PRD-001',
          productName: 'Eggroll',
          quantity: 2,
          unitPrice: 18000,
          lineSubtotal: 36000,
        },
      ],
      subtotal: 36000,
      discountAmount: 3600,
      discountLabel: 'Promo 10%',
      amount: 32400,
      amountPaid: 32400,
      changeAmount: 0,
    },
    outletSettings: SAMPLE_STORE_SETTINGS,
    isDraft: false,
    lang: 'ID',
  });

  assert.equal(model.isWalkIn, true);
  assert.equal(model.partyPhone, '');
  assert.equal(model.showSubtotalBreakdown, true);
  assert.equal(model.showCashTendered, false);

  const msg = buildReceiptWhatsAppMessage(model);
  assert.match(msg, /Pelanggan: Pelanggan Umum/);
  assert.match(msg, /Bayar    : QRIS/);
  assert.match(msg, /Subtotal : Rp 36\.000/);
  assert.match(msg, /Diskon \(Promo 10%\) : -Rp 3\.600/);
  assert.match(msg, /\*TOTAL    : Rp 32\.400\*/);
  assert.doesNotMatch(msg, /Dibayar/);
  assert.doesNotMatch(msg, /Kembalian/);
});

test('buildReceiptModel & WA message for Pengeluaran Seller has no minus sign and neutral footer', () => {
  const model = buildReceiptModel({
    receiptData: {
      id: 'EXP-20261211-0001',
      invoiceNumber: 'EXP-20261211-0001',
      type: 'expense',
      status: 'completed',
      transactionDate: '2026-12-11T21:14:00+07:00',
      sellerId: 'sel-1',
      sellerName: 'Toko Tepung Jaya',
      paymentMethod: 'Tunai',
      cashierName: 'admin',
      description: 'Pengeluaran - tepung',
      notes: 'Tepung terigu 10 kg',
      amount: 100000,
    },
    outletSettings: SAMPLE_STORE_SETTINGS,
    liveParty: {
      id: 'sel-1',
      name: 'Toko Tepung Jaya Baru',
      phone: '0856-9988-7766',
    },
    isDraft: false,
    lang: 'ID',
  });

  assert.equal(model.badgeText, 'PENGELUARAN TERCATAT');
  assert.equal(model.partyRoleLabel, 'Seller');
  assert.equal(model.partyName, 'Toko Tepung Jaya Baru');
  assert.equal(model.partyPhone, '0856-9988-7766');

  const msg = buildReceiptWhatsAppMessage(model);
  assert.match(msg, /\*BUKTI BAYAR SELLER \(TERCATAT\)\*/);
  assert.match(msg, /Seller   : Toko Tepung Jaya Baru/);
  assert.match(msg, /Catatan  : Tepung terigu 10 kg/);
  assert.match(msg, /\*TOTAL    : Rp 100\.000\*/);
  assert.doesNotMatch(msg, /-Rp 100\.000/);
  assert.match(msg, /Simpan bukti transaksi ini sebagai arsip\./);
  assert.doesNotMatch(msg, /Terima kasih telah berkunjung/);
  assert.doesNotMatch(msg, /Jenis Arus Kas/);
});
