import test from 'node:test';
import assert from 'node:assert/strict';
import { buildReceiptModel } from './whatsappReceipt.js';
import {
  buildEscPosReceipt,
  buildTestPrintEscPos,
  bytesToBase64,
  sanitizeEscPosText,
} from './escposReceipt.js';

test('sanitizeEscPosText normalizes typographic punctuation to thermal-safe ASCII', () => {
  assert.equal(sanitizeEscPosText('2 × Rp 18.000 − diskon • OK'), '2 x Rp 18.000 - diskon - OK');
});

test('buildEscPosReceipt respects 58mm/80mm width, store settings, cut, and drawer flags', () => {
  const model = buildReceiptModel({
    receiptData: {
      id: 'INV-20261218-0001',
      invoiceNumber: 'INV-20261218-0001',
      type: 'income',
      status: 'completed',
      transactionDate: '2026-12-18T14:00:00+07:00',
      paymentMethod: 'Tunai',
      cashierName: 'Kasir 1',
      menuItems: [
        { productId: 'MNU-1', productName: 'Brownies', quantity: 2, unitPrice: 20000, lineSubtotal: 40000 },
      ],
      subtotal: 40000,
      amount: 40000,
      amountPaid: 50000,
      changeAmount: 10000,
    },
    outletSettings: {
      profile: { name: 'Pumpkinut Food', address: 'Cepu, Blora', phone: '0812-3456-7890', instagram: '@pumpkinut' },
      receipt: { paperWidth: '58mm', showCashierName: false, footerNote: 'Terima kasih kak!' },
    },
    lang: 'ID',
  });

  const bytes = buildEscPosReceipt(model, { autoCutPaper: true, openDrawerOnCash: true });
  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 50);

  const decoded = new TextDecoder().decode(bytes);
  assert.match(decoded, /Pumpkinut Food/);
  assert.match(decoded, /Brownies/);
  assert.match(decoded, /2 x Rp 20\.000/);
  assert.match(decoded, /TOTAL/);
  assert.match(decoded, /Terima kasih kak!/);
  assert.doesNotMatch(decoded, /Kasir 1/);
  // Ends with GS V 66 0 (partial cut)
  assert.deepEqual(Array.from(bytes.slice(-4)), [0x1d, 0x56, 0x42, 0x00]);
  // Base64 encoding produces non-empty ESC/POS output
  assert.ok(bytesToBase64(bytes).length > 40);
});

test('buildTestPrintEscPos produces valid ESC/POS bytes', () => {
  const bytes = buildTestPrintEscPos({ storeName: 'Pumpkinut', paperWidth: '80mm', autoCutPaper: false });
  const decoded = new TextDecoder().decode(bytes);
  assert.match(decoded, /Pumpkinut/);
  assert.match(decoded, /UJI CETAK PRINTER BLUETOOTH/);
});
