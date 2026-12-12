import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translateErrorMessage } from '../lib/supabaseClient.js';
import {
  buildRealtimeStockPopupPayload,
  buildSessionSummaryStockAlert,
  classifyProductStockAlert,
  cleanNotificationCopy,
  evaluateRealtimeProductStockEvent,
} from './stockNotifications.js';

test('classifyProductStockAlert classifies empty, low, safe, and ignored products', () => {
  assert.equal(
    classifyProductStockAlert({ stock: 0, min_stock: 10, is_active: true }),
    'empty',
  );
  assert.equal(
    classifyProductStockAlert({ stock: 5, min_stock: 15, is_active: true }),
    'low',
  );
  assert.equal(
    classifyProductStockAlert({ stock: 15, min_stock: 15, is_active: true }),
    'low',
  );
  assert.equal(
    classifyProductStockAlert({ stock: 16, min_stock: 15, is_active: true }),
    'safe',
  );
  assert.equal(
    classifyProductStockAlert({ stock: 0, min_stock: 15, is_active: false }),
    null,
  );
  assert.equal(
    classifyProductStockAlert({ stock: 2, min_stock: 0, is_active: true }),
    null,
  );
  assert.equal(classifyProductStockAlert(null), null);
});

test('evaluateRealtimeProductStockEvent prevents spam and resolves on restock', () => {
  // Drop across threshold -> trigger low
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 16,
      nextRow: { id: 'MNU-1', stock: 10, min_stock: 10, is_active: true },
    }),
    { trigger: true, resolve: false, severity: 'low' },
  );

  // Drop further while already low -> trigger updated low
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 10,
      nextRow: { id: 'MNU-1', stock: 4, min_stock: 10, is_active: true },
    }),
    { trigger: true, resolve: false, severity: 'low' },
  );

  // Drop to zero -> trigger empty
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 4,
      nextRow: { id: 'MNU-1', stock: 0, min_stock: 10, is_active: true },
    }),
    { trigger: true, resolve: false, severity: 'empty' },
  );

  // Unchanged stock (e.g. price edit) -> NO trigger
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 4,
      nextRow: { id: 'MNU-1', stock: 4, min_stock: 10, is_active: true },
    }),
    { trigger: false, resolve: false, severity: 'low' },
  );

  // Partial restock still below min -> NO spam trigger
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 4,
      nextRow: { id: 'MNU-1', stock: 8, min_stock: 10, is_active: true },
    }),
    { trigger: false, resolve: false, severity: 'low' },
  );

  // Full restock above min -> resolve
  assert.deepEqual(
    evaluateRealtimeProductStockEvent({
      eventType: 'UPDATE',
      prevStock: 8,
      nextRow: { id: 'MNU-1', stock: 25, min_stock: 10, is_active: true },
    }),
    { trigger: false, resolve: true, severity: 'safe' },
  );
});

test('buildRealtimeStockPopupPayload formats concise owner-friendly popup', () => {
  const lowPayload = buildRealtimeStockPopupPayload({
    id: 'MNU-1',
    name: 'Eggroll',
    stock: 5,
    min_stock: 15,
    unit: 'pcs',
    is_active: true,
  });
  assert.equal(lowPayload.title, 'Stok Menipis');
  assert.equal(lowPayload.productName, 'Eggroll');
  assert.equal(lowPayload.detailText, 'Sisa 5 pcs (Min 15)');
  assert.equal(lowPayload.severity, 'low');

  const emptyPayload = buildRealtimeStockPopupPayload({
    id: 'MNU-2',
    name: 'Brownies',
    stock: 0,
    min_stock: 10,
    unit: 'pcs',
    is_active: true,
  });
  assert.equal(emptyPayload.title, 'Stok Habis');
  assert.equal(emptyPayload.severity, 'empty');
});

test('buildSessionSummaryStockAlert produces at most 1 summary toast', () => {
  assert.equal(
    buildSessionSummaryStockAlert([
      { id: '1', name: 'Eggroll', stock: 20, min_stock: 10, is_active: true },
    ]),
    null,
  );

  const single = buildSessionSummaryStockAlert([
    { id: '1', name: 'Eggroll', stock: 5, min_stock: 15, unit: 'pcs', is_active: true },
    { id: '2', name: 'Brownies', stock: 25, min_stock: 10, unit: 'pcs', is_active: true },
  ]);
  assert.equal(single.isSummary, false);
  assert.equal(single.productId, '1');
  assert.equal(single.title, 'Stok Menipis');

  const multi = buildSessionSummaryStockAlert([
    { id: '1', name: 'Eggroll', stock: 5, min_stock: 15, unit: 'pcs', is_active: true },
    { id: '2', name: 'Brownies', stock: 0, min_stock: 10, unit: 'pcs', is_active: true },
    { id: '3', name: 'Kecimpring', stock: 3, min_stock: 10, unit: 'pcs', is_active: true },
  ]);
  assert.equal(multi.isSummary, true);
  assert.equal(multi.count, 3);
  assert.equal(multi.severity, 'empty');
  assert.match(multi.detailText, /Brownies \(0 pcs\), Kecimpring \(3 pcs\), \+1 lainnya/);
});

test('cleanNotificationCopy removes (Laci Kasir) and condenses legacy income messages', () => {
  const cleaned = cleanNotificationCopy({
    title: 'Transaksi Tercatat',
    message:
      'Dana pemasukan sebesar Rp 18.000 via Tunai (Laci Kasir) (INV-20261210-0004) telah tercatat.',
  });
  assert.equal(cleaned.title, 'Transaksi Tercatat');
  assert.equal(
    cleaned.message,
    'Penjualan Rp 18.000 • Tunai (INV-20261210-0004)',
  );
});

test('translateErrorMessage maps JS runtime, network, RLS, JWT, duplicate, and Indonesian messages', () => {
  assert.equal(
    translateErrorMessage(new ReferenceError('inventoryDeduction is not defined')),
    'Terjadi kendala pada sistem saat memproses data. Silakan muat ulang halaman lalu coba lagi.',
  );
  assert.equal(
    translateErrorMessage(new TypeError("Cannot read properties of undefined (reading 'stock')")),
    'Terjadi kendala pada sistem saat memproses data. Silakan muat ulang halaman lalu coba lagi.',
  );
  assert.equal(
    translateErrorMessage(new Error('Failed to fetch')),
    'Koneksi internet bermasalah atau terlalu lambat. Periksa jaringan lalu coba lagi.',
  );
  assert.equal(
    translateErrorMessage({ code: '42501', message: 'new row violates row-level security policy' }),
    'Anda tidak memiliki izin untuk melakukan tindakan ini.',
  );
  assert.equal(
    translateErrorMessage({ message: 'JWT expired' }),
    'Sesi login sudah berakhir. Silakan masuk kembali.',
  );
  assert.equal(
    translateErrorMessage({ code: '23505', message: 'duplicate key value violates unique constraint' }),
    'Data sudah ada atau masih terhubung dengan transaksi lain.',
  );
  assert.equal(
    translateErrorMessage(new Error('Stok Kecimpring tidak mencukupi (tersisa 5 pcs).')),
    'Stok Kecimpring tidak mencukupi (tersisa 5 pcs).',
  );
  assert.equal(
    translateErrorMessage(new Error('Unexpected database syntax error at relation foo')),
    'Gagal memproses permintaan. Silakan coba beberapa saat lagi.',
  );
});
