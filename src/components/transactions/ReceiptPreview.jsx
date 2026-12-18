import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bluetooth,
  Check,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Pencil,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import { BrandLogoMark } from '../common/BrandLogo';
import { OUTLET_CASHIER_SESSION } from '../../constants/transactionData';
import { useOutletSettings } from '../../hooks/useOutletSettings';
import { supabase, translateErrorMessage } from '../../lib/supabaseClient';
import {
  mapCustomerFromDb,
  mapSellerFromDb,
  mapTransactionFromDb,
} from '../../lib/supabaseMappers';
import { DATA_SYNC_EVENT, dbState, emitDataSync } from '../../lib/workspaceSync';
import { updateCustomer } from '../../services/customerService';
import { updateSeller } from '../../services/sellerService';
import { formatRupiah } from '../../utils/currency';
import {
  exportReceiptAsPng,
  shareReceiptImageToWhatsApp,
} from '../../utils/receiptImageExport';
import {
  detectPrinterCapabilities,
  getConnectedPrinterInfo,
  printReceiptThermal,
  subscribePrinterConnection,
} from '../../services/bluetoothPrinterService';
import {
  buildReceiptModel,
  formatDisplayWaNumber,
  normalizeIndonesianWaNumber,
} from '../../utils/whatsappReceipt';

function isSavedTransactionId(id) {
  const clean = String(id || '').trim();
  if (!clean) return false;
  const upper = clean.toUpperCase();
  return (
    upper !== 'AUTO' &&
    !upper.startsWith('AUTO-') &&
    !upper.startsWith('TMP-')
  );
}

function readCachedParty(partyType, partyId) {
  if (!partyId) return null;
  const list = partyType === 'seller' ? dbState.sellers : dbState.customers;
  return Array.isArray(list)
    ? list.find((item) => item?.id === partyId) || null
    : null;
}

export default function ReceiptPreview(props) {
  const rawReceipt = props.receiptData || props.transaction || null;
  if (!rawReceipt) return null;

  const dialogKey = `${rawReceipt.id || 'draft'}-${rawReceipt.customerId || rawReceipt.sellerId || 'general'}`;
  return <ReceiptPreviewDialog key={dialogKey} {...props} rawReceipt={rawReceipt} />;
}

function ReceiptPreviewDialog({
  rawReceipt,
  isDraft = false,
  categoryLabel = '',
  outletSettings: propOutletSettings = null,
  autoPrint = false,
  onClose,
  lang = 'ID',
}) {
  const isId = lang !== 'EN';

  const { settings: liveOutletSettings, refresh: refreshOutletSettings } =
    useOutletSettings({ autoFetch: true });

  const rawTxId = rawReceipt?.id || null;
  const rawTxType = rawReceipt?.type || 'income';
  const rawPartyType = rawTxType === 'expense' ? 'seller' : 'customer';
  const rawPartyId =
    rawPartyType === 'seller'
      ? rawReceipt?.sellerId || null
      : rawReceipt?.customerId || null;

  const [liveReceipt, setLiveReceipt] = useState(() => rawReceipt);
  const [liveParty, setLiveParty] = useState(() =>
    readCachedParty(rawPartyType, rawPartyId),
  );
  const [isEditingPhone, setIsEditingPhone] = useState(false);
  const [phoneInput, setPhoneInput] = useState('');
  const [savePhoneToMaster, setSavePhoneToMaster] = useState(() =>
    Boolean(rawPartyId),
  );
  const [waError, setWaError] = useState('');
  const [waStatusNote, setWaStatusNote] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [isExportingPng, setIsExportingPng] = useState(false);
  const [isSendingWa, setIsSendingWa] = useState(false);
  const [isPrintingThermal, setIsPrintingThermal] = useState(false);
  const [connectedPrinter, setConnectedPrinter] = useState(() =>
    getConnectedPrinterInfo(),
  );
  const printerCaps = useMemo(() => detectPrinterCapabilities(), []);

  useEffect(() => {
    return subscribePrinterConnection(setConnectedPrinter);
  }, []);

  const phoneInputRef = useRef(null);
  const hasAutoPrintedRef = useRef(false);

  // Trigger browser print automatically when Pengaturan Toko "autoPrintOnSave" is enabled
  useEffect(() => {
    if (!autoPrint || isDraft || hasAutoPrintedRef.current) return undefined;
    hasAutoPrintedRef.current = true;
    const timer = window.setTimeout(() => {
      window.print();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [autoPrint, isDraft]);

  // Body print class & Escape key handler while modal is open
  useEffect(() => {
    document.body.classList.add('has-receipt-preview');
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.classList.remove('has-receipt-preview');
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Fetch latest customer/seller phone, transaction, and store settings from Supabase
  useEffect(() => {
    let active = true;

    const fetchFreshParty = async () => {
      if (!supabase || !rawPartyId) return;
      const table = rawPartyType === 'seller' ? 'sellers' : 'customers';
      const { data, error } = await supabase
        .from(table)
        .select('*')
        .eq('id', rawPartyId)
        .maybeSingle();

      if (!active || error || !data) return;
      const mapped =
        rawPartyType === 'seller'
          ? mapSellerFromDb(data)
          : mapCustomerFromDb(data);
      if (!mapped) return;

      setLiveParty(mapped);
      if (rawPartyType === 'seller') {
        const list = Array.isArray(dbState.sellers) ? dbState.sellers : [];
        const exists = list.some((s) => s.id === mapped.id);
        dbState.sellers = exists
          ? list.map((s) => (s.id === mapped.id ? mapped : s))
          : [mapped, ...list];
        emitDataSync('sellers');
      } else {
        const list = Array.isArray(dbState.customers) ? dbState.customers : [];
        const exists = list.some((c) => c.id === mapped.id);
        dbState.customers = exists
          ? list.map((c) => (c.id === mapped.id ? mapped : c))
          : [mapped, ...list];
        emitDataSync('customers');
      }
    };

    const fetchFreshTransaction = async () => {
      if (!supabase || isDraft || !isSavedTransactionId(rawTxId)) return;
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('id', rawTxId)
        .maybeSingle();

      if (!active || error || !data) return;
      const mapped = mapTransactionFromDb(data);
      if (mapped) {
        setLiveReceipt(mapped);
      }
    };

    void fetchFreshParty();
    void fetchFreshTransaction();

    const handleWorkspaceSync = (event) => {
      if (!active) return;
      const scope = event?.detail?.scope;
      if (
        !scope ||
        scope === 'all' ||
        scope === 'customers' ||
        scope === 'sellers'
      ) {
        const latest = readCachedParty(rawPartyType, rawPartyId);
        if (latest) {
          setLiveParty(latest);
        }
      }
    };
    window.addEventListener(DATA_SYNC_EVENT, handleWorkspaceSync);

    let channel = null;
    if (supabase) {
      const channelName = `receipt-live-${rawPartyType}-${rawPartyId || 'general'}-${rawTxId || 'draft'}`;
      channel = supabase.channel(channelName).on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_settings' },
        () => {
          if (active) {
            void refreshOutletSettings().catch(() => {});
          }
        },
      );

      if (rawPartyId) {
        const partyTable = rawPartyType === 'seller' ? 'sellers' : 'customers';
        channel = channel.on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: partyTable,
            filter: `id=eq.${rawPartyId}`,
          },
          (payload) => {
            if (!active) return;
            if (payload?.eventType === 'DELETE') {
              setLiveParty(null);
              return;
            }
            if (payload?.new) {
              const mapped =
                rawPartyType === 'seller'
                  ? mapSellerFromDb(payload.new)
                  : mapCustomerFromDb(payload.new);
              if (mapped) {
                setLiveParty(mapped);
              }
            }
          },
        );
      }

      if (!isDraft && isSavedTransactionId(rawTxId)) {
        channel = channel.on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'transactions',
            filter: `id=eq.${rawTxId}`,
          },
          (payload) => {
            if (!active || !payload?.new) return;
            const mapped = mapTransactionFromDb(payload.new);
            if (mapped) {
              setLiveReceipt(mapped);
            }
          },
        );
      }

      channel.subscribe();
    }

    return () => {
      active = false;
      window.removeEventListener(DATA_SYNC_EVENT, handleWorkspaceSync);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [isDraft, rawTxId, rawPartyId, rawPartyType, refreshOutletSettings]);

  const effectiveSettings = liveOutletSettings || propOutletSettings;
  const effectiveReceipt = liveReceipt || rawReceipt;

  const model = useMemo(
    () =>
      buildReceiptModel({
        receiptData: effectiveReceipt,
        outletSettings: effectiveSettings,
        liveParty,
        isDraft,
        categoryLabel,
        lang,
      }),
    [effectiveReceipt, effectiveSettings, liveParty, isDraft, categoryLabel, lang],
  );

  if (!model) return null;

  const savedNormalizedPhone = normalizeIndonesianWaNumber(model.partyPhone);
  const hasSavedPhone = Boolean(savedNormalizedPhone);
  const showPhoneInputBar = !hasSavedPhone || isEditingPhone;

  const badgeClass =
    model.badgeTone === 'success'
      ? 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
      : model.badgeTone === 'expense'
        ? 'border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
        : model.badgeTone === 'danger'
          ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
          : 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]';

  const isBluetoothMode =
    effectiveSettings?.hardware?.printerConnection === 'bluetooth' ||
    connectedPrinter.connected;

  const handlePrint = async (preferredMode = 'auto') => {
    if (isPrintingThermal) return;
    if (!isBluetoothMode && preferredMode === 'auto') {
      window.print();
      return;
    }

    setIsPrintingThermal(true);
    setWaError('');
    setWaStatusNote('');
    try {
      const result = await printReceiptThermal(
        model,
        effectiveSettings?.hardware || {},
        { preferredMode },
      );
      if (result.mode === 'ble' || result.mode === 'serial') {
        setWaStatusNote(
          isId
            ? `Struk berhasil dicetak ke ${result.deviceName}.`
            : `Receipt printed to ${result.deviceName}.`,
        );
      } else if (result.mode === 'rawbt') {
        setWaStatusNote(
          isId
            ? 'Struk dikirim ke aplikasi RawBT.'
            : 'Receipt sent to RawBT app.',
        );
      } else if (result.mode === 'ios-share') {
        setWaStatusNote(
          isId
            ? 'Pilih aplikasi printer Bluetooth untuk mencetak struk.'
            : 'Choose your Bluetooth printer app to print.',
        );
      }
    } catch (err) {
      setWaError(
        err?.message ||
          (isId
            ? 'Gagal mencetak ke printer Bluetooth. Anda tetap bisa klik "Cetak Browser".'
            : 'Bluetooth print failed. You can still use "Browser Print".'),
      );
    } finally {
      setIsPrintingThermal(false);
    }
  };

  const handleExportPng = async () => {
    if (isExportingPng) return;
    setIsExportingPng(true);
    setWaError('');
    try {
      await exportReceiptAsPng(model);
      setWaStatusNote(
        isId ? 'Gambar nota berhasil diunduh.' : 'Receipt image downloaded.',
      );
    } catch (err) {
      setWaError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyimpan gambar nota.',
          context: 'Receipt Export PNG',
        }),
      );
    } finally {
      setIsExportingPng(false);
    }
  };

  const handleOpenEditPhone = () => {
    setWaError('');
    setWaStatusNote('');
    setPhoneInput(model.partyPhone || '');
    setSavePhoneToMaster(false);
    setIsEditingPhone(true);
    window.setTimeout(() => {
      phoneInputRef.current?.focus();
    }, 30);
  };

  const handleCancelEditPhone = () => {
    setIsEditingPhone(false);
    setPhoneInput('');
    setWaError('');
  };

  const sendReceiptImageViaWa = async (normalizedTarget = '') => {
    if (isSendingWa) return;
    setIsSendingWa(true);
    setWaError('');
    setWaStatusNote('');
    try {
      const result = await shareReceiptImageToWhatsApp(model, normalizedTarget);
      if (result.mode === 'shared') {
        setWaStatusNote(
          isId
            ? 'Gambar struk siap dikirim lewat WhatsApp.'
            : 'Receipt image shared to WhatsApp.',
        );
      } else if (result.mode === 'clipboard') {
        setWaStatusNote(
          isId
            ? 'Gambar struk disalin ke clipboard & WA dibuka. Tekan Ctrl+V di chat WA untuk mengirim gambar.'
            : 'Receipt image copied & WA opened. Press Ctrl+V in WA chat to send.',
        );
      } else if (result.mode === 'download') {
        setWaStatusNote(
          isId
            ? 'Gambar struk diunduh & WA dibuka. Lampirkan file gambar struk di chat WA.'
            : 'Receipt image downloaded & WA opened. Attach the image in WA chat.',
        );
      }
    } catch (err) {
      setWaError(
        translateErrorMessage(err, {
          fallback: 'Gagal menyiapkan gambar struk untuk WhatsApp.',
          context: 'Send Receipt Image WA',
        }),
      );
    } finally {
      setIsSendingWa(false);
    }
  };

  const handlePickContactInWa = () => {
    void sendReceiptImageViaWa('');
  };

  const persistPartyPhone = async (cleanPhone) => {
    if (!model.partyId || !savePhoneToMaster) return;
    const trimmedPhone = String(cleanPhone || '').trim();
    if (!trimmedPhone || trimmedPhone === String(model.partyPhone || '').trim()) {
      return;
    }

    setIsSavingPhone(true);
    try {
      if (model.isExpense) {
        const currentSeller =
          liveParty ||
          (dbState.sellers || []).find((s) => s.id === model.partyId) ||
          {};
        const updated = await updateSeller(
          model.partyId,
          {
            name: currentSeller.name || model.partyName,
            phone: trimmedPhone,
            email: currentSeller.email || '',
            address: currentSeller.address || '',
            notes: currentSeller.notes || '',
            isActive: currentSeller.isActive !== false,
          },
          lang,
        );
        setLiveParty(updated);
        setIsEditingPhone(false);
        setWaStatusNote(
          isId
            ? 'Nomor WA tersimpan ke data seller.'
            : 'WhatsApp number saved to seller.',
        );
      } else {
        const currentCustomer =
          liveParty ||
          (dbState.customers || []).find((c) => c.id === model.partyId) ||
          {};
        const updated = await updateCustomer(
          model.partyId,
          {
            name: currentCustomer.name || model.partyName,
            phone: trimmedPhone,
            email: currentCustomer.email || '',
            customerType: currentCustomer.customerType || 'Reguler',
            address: currentCustomer.address || '',
            notes: currentCustomer.notes || '',
            isActive: currentCustomer.isActive !== false,
          },
          lang,
        );
        setLiveParty(updated);
        setIsEditingPhone(false);
        setWaStatusNote(
          isId
            ? 'Nomor WA tersimpan ke data pelanggan.'
            : 'WhatsApp number saved to customer.',
        );
      }
    } catch (err) {
      setWaError(
        translateErrorMessage(err, {
          fallback: 'WA dibuka, namun gagal menyimpan nomor ke data.',
          context: 'Receipt Save WA Phone',
        }),
      );
    } finally {
      setIsSavingPhone(false);
    }
  };

  const handleSendWhatsApp = async () => {
    setWaError('');
    setWaStatusNote('');

    const candidatePhone = showPhoneInputBar ? phoneInput : model.partyPhone;
    const trimmedCandidate = String(candidatePhone || '').trim();

    if (!trimmedCandidate) {
      setWaError(
        isId
          ? 'Ketik nomor WA tujuan atau klik "Pilih Kontak di WA".'
          : 'Enter a WhatsApp number or click "Pick Contact in WA".',
      );
      phoneInputRef.current?.focus();
      return;
    }

    const normalized = normalizeIndonesianWaNumber(trimmedCandidate);
    if (!normalized) {
      setWaError(
        isId
          ? 'Nomor WA minimal 8 digit angka (contoh: 081234567890).'
          : 'Enter a valid WhatsApp number (at least 8 digits).',
      );
      phoneInputRef.current?.focus();
      return;
    }

    await sendReceiptImageViaWa(normalized);

    if (showPhoneInputBar && model.partyId && savePhoneToMaster) {
      void persistPartyPhone(trimmedCandidate);
    }
  };

  return (
    <div
      className="receipt-modal-root fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-preview-title"
    >
      <div
        className="no-print anim-backdrop-in fixed inset-0 bg-[var(--app-overlay-bg)] backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="receipt-modal-shell anim-modal-in relative z-10 w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-4 shadow-2xl sm:p-6">
        {/* Modal Header */}
        <div className="no-print mb-4 flex items-center justify-between gap-3 border-b border-[var(--app-divider)] pb-3">
          <div className="flex items-center gap-2">
            <Receipt
              className="h-4 w-4 text-[var(--app-primary-accent)]"
              aria-hidden="true"
            />
            <h3
              id="receipt-preview-title"
              className="text-sm font-extrabold text-[var(--app-text-primary)]"
            >
              {isId ? 'Nota Transaksi' : 'Transaction Receipt'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup nota transaksi' : 'Close transaction receipt'}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--app-text-secondary)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Printable Thermal Receipt Area */}
        <div
          data-paper-width={model.isNarrow58 ? '58mm' : '80mm'}
          className={`print-receipt-area mx-auto rounded-2xl border border-dashed border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-4 text-[var(--app-text-primary)] sm:p-5 ${
            model.isNarrow58 ? 'max-w-[260px]' : 'max-w-[360px] w-full'
          }`}
        >
          {/* Adaptive Status Badge (hidden for normal paid/LUNAS receipts) */}
          {model.badgeTone !== 'success' && (
            <div
              className={`mb-4 rounded-xl border px-3 py-1.5 text-center text-[11px] font-extrabold tracking-wider ${badgeClass}`}
            >
              {model.badgeText}
            </div>
          )}

          {/* Store Identity Header */}
          <div className="border-b border-dashed border-[var(--app-border)] pb-3.5 text-center">
            {model.showLogo && (
              <BrandLogoMark
                size="md"
                animated={false}
                className="mx-auto mb-2 shadow-none"
              />
            )}
            <p className="break-words text-sm font-extrabold tracking-tight">
              {model.storeDisplayName}
            </p>
            {model.storeAddress && (
              <p className="mt-0.5 break-words text-[10px] leading-snug text-[var(--app-text-secondary)]">
                {model.storeAddress}
              </p>
            )}
            {model.storePhone && (
              <p className="mt-0.5 text-[10px] text-[var(--app-text-secondary)]">
                Telp/WA: {model.storePhone}
              </p>
            )}
            {model.headerNote && (
              <p className="mt-1 break-words text-[10px] italic text-[var(--app-text-secondary)]">
                {model.headerNote}
              </p>
            )}
          </div>

          {/* Core Info Rows (No "Jenis Arus Kas") */}
          <dl className="my-3.5 space-y-2 border-b border-dashed border-[var(--app-border)] pb-3.5 text-xs">
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-[var(--app-text-secondary)]">
                {isId ? 'No. Nota' : 'Receipt No.'}
              </dt>
              <dd className="text-right font-bold tabular-nums">
                {model.docNumber}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-[var(--app-text-secondary)]">
                {isId ? 'Tanggal' : 'Date'}
              </dt>
              <dd className="text-right font-medium tabular-nums">
                {model.formattedDate}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-[var(--app-text-secondary)]">
                {model.partyRoleLabel}
              </dt>
              <dd className="text-right font-bold">{model.partyName}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="shrink-0 text-[var(--app-text-secondary)]">
                {isId ? 'Pembayaran' : 'Payment'}
              </dt>
              <dd className="text-right font-semibold">
                {model.paymentDisplay}
              </dd>
            </div>
            {model.showCashierName && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-[var(--app-text-secondary)]">
                  {isId ? 'Kasir' : 'Cashier'}
                </dt>
                <dd className="text-right font-semibold">{model.cashierName}</dd>
              </div>
            )}
            {model.isExpense && model.expenseDescription && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-[var(--app-text-secondary)]">
                  {isId ? 'Keterangan' : 'Description'}
                </dt>
                <dd className="text-right font-medium leading-snug">
                  {model.expenseDescription}
                </dd>
              </div>
            )}
            {model.isExpense && model.notesText && (
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-[var(--app-text-secondary)]">
                  {isId ? 'Catatan' : 'Notes'}
                </dt>
                <dd className="text-right font-medium leading-snug">
                  {model.notesText}
                </dd>
              </div>
            )}
          </dl>

          {/* Items Section (Product Sales only) */}
          {!model.isExpense && (
            <div className="border-b border-dashed border-[var(--app-border)] pb-3.5 text-xs">
              {model.itemizedLines.length > 0 ? (
                <>
                  <p className="mb-2 text-[11px] font-bold text-[var(--app-text-secondary)]">
                    {isId ? 'Rincian Item' : 'Order Items'}
                  </p>
                  <div className="space-y-2 font-mono tabular-nums">
                    {model.itemizedLines.map((line) => (
                      <div key={line.key}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="min-w-0 truncate font-sans text-xs font-bold text-[var(--app-text-primary)]">
                            {line.productName}
                          </span>
                          <span className="shrink-0 text-xs font-semibold text-[var(--app-text-primary)]">
                            {formatRupiah(line.lineSubtotal, false)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-secondary)]">
                          {line.quantity} × {formatRupiah(line.unitPrice, false)}
                        </p>
                        {line.itemNote && (
                          <p className="mt-0.5 font-sans text-[10px] italic text-[var(--app-text-muted)]">
                            {isId ? 'Catatan:' : 'Note:'} {line.itemNote}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div>
                  <p className="text-[11px] text-[var(--app-text-secondary)]">
                    {isId ? 'Keterangan' : 'Description'}
                  </p>
                  <p className="mt-1 font-semibold leading-snug">
                    {model.fallbackIncomeDescription || '-'}
                  </p>
                </div>
              )}

              {model.notesText && (
                <p className="mt-2.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] p-2 text-[11px] text-[var(--app-text-secondary)]">
                  {model.notesText}
                </p>
              )}
            </div>
          )}

          {/* Discount / Tax Breakdown (only shown when > 0) */}
          {model.showSubtotalBreakdown && (
            <div className="mt-3 space-y-1.5 border-b border-dashed border-[var(--app-border)] pb-3 font-mono text-xs tabular-nums">
              <div className="flex items-baseline justify-between gap-2 text-[var(--app-text-secondary)]">
                <span className="shrink-0">Subtotal</span>
                <span className="shrink-0 font-semibold text-[var(--app-text-primary)]">
                  {formatRupiah(model.subtotalAmt, false)}
                </span>
              </div>
              {model.hasDiscount && (
                <div className="flex items-baseline justify-between gap-2 text-[var(--app-primary-accent)]">
                  <span
                    className="min-w-0 truncate"
                    title={model.discountLabel}
                  >
                    {model.discountLabel}
                  </span>
                  <span className="shrink-0 font-bold">
                    -{formatRupiah(model.discountAmt, false)}
                  </span>
                </div>
              )}
              {model.hasTax && (
                <div className="flex items-baseline justify-between gap-2 text-[var(--app-text-secondary)]">
                  <span className="min-w-0 truncate">
                    {model.taxRateVal > 0
                      ? `PPN (${model.taxRateVal}%)`
                      : 'PPN / Pajak'}
                  </span>
                  <span className="shrink-0 font-semibold text-[var(--app-text-primary)]">
                    {formatRupiah(model.taxAmt, false)}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* TOTAL (always clean without minus sign) */}
          <div className="mt-3.5 flex items-baseline justify-between gap-2 font-mono">
            <span className="shrink-0 text-xs font-extrabold uppercase tracking-wider text-[var(--app-text-primary)]">
              TOTAL
            </span>
            <span className="shrink-0 text-lg font-extrabold tabular-nums">
              {formatRupiah(model.finalAmt, false)}
            </span>
          </div>

          {/* Cash Paid & Change (Tunai income only) */}
          {model.showCashTendered && (
            <div className="mt-2.5 space-y-1 border-t border-dashed border-[var(--app-border)] pt-2.5 font-mono text-[11px] tabular-nums">
              <div className="flex items-baseline justify-between gap-2 text-[var(--app-text-secondary)]">
                <span>{isId ? 'Dibayar' : 'Paid'}</span>
                <span className="font-bold text-[var(--app-text-primary)]">
                  {formatRupiah(model.amountPaidVal, false)}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 text-[var(--app-text-secondary)]">
                <span>{isId ? 'Kembalian' : 'Change'}</span>
                <span className="font-bold text-[var(--app-text-primary)]">
                  {formatRupiah(model.changeAmountVal, false)}
                </span>
              </div>
            </div>
          )}

          {/* Receipt Footer */}
          <div className="mt-4 border-t border-dashed border-[var(--app-border)] pt-3 text-center">
            <p className="text-[10.5px] leading-relaxed text-[var(--app-text-secondary)]">
              {model.footerPrimary}
            </p>
            {model.footerInstagram && (
              <p className="mt-1 break-words text-[10.5px] font-bold text-[var(--app-text-primary)]">
                {model.footerInstagram}
              </p>
            )}
          </div>
        </div>

        {/* Realtime WhatsApp Target Bar */}
        <div className="no-print mt-4 space-y-2">
          {!showPhoneInputBar ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-3.5 py-2.5 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <MessageCircle
                  className="h-4 w-4 shrink-0 text-[var(--app-success-text)]"
                  aria-hidden="true"
                />
                <p className="truncate font-semibold text-[var(--app-text-primary)]">
                  <span className="text-[var(--app-text-secondary)]">
                    {isId ? 'Tujuan WA:' : 'WA Target:'}{' '}
                  </span>
                  <span className="font-bold">{model.partyName}</span>{' '}
                  <span className="font-mono text-[11px] text-[var(--app-success-text)] tabular-nums">
                    ({formatDisplayWaNumber(model.partyPhone)})
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={handleOpenEditPhone}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[var(--app-primary-accent)] transition-colors hover:bg-[var(--app-card-bg)]"
              >
                <Pencil className="h-3 w-3" aria-hidden="true" />
                <span>{isId ? 'Ubah' : 'Change'}</span>
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <label
                  htmlFor="receipt-wa-phone-input"
                  className="text-[11px] font-bold text-[var(--app-text-secondary)]"
                >
                  {isEditingPhone
                    ? isId
                      ? `Ubah No. WA (${model.partyName})`
                      : `Edit WA (${model.partyName})`
                    : model.partyId
                      ? isId
                        ? `No. WA ${model.partyName} belum tersimpan`
                        : `${model.partyName} has no saved WA number`
                      : isId
                        ? 'Kirim nota ke WhatsApp'
                        : 'Send receipt via WhatsApp'}
                </label>
                {isEditingPhone && (
                  <button
                    type="button"
                    onClick={handleCancelEditPhone}
                    className="text-[11px] font-bold text-[var(--app-text-muted)] hover:text-[var(--app-text-primary)]"
                  >
                    {isId ? 'Batal' : 'Cancel'}
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  ref={phoneInputRef}
                  id="receipt-wa-phone-input"
                  type="tel"
                  inputMode="tel"
                  maxLength={24}
                  value={phoneInput}
                  onChange={(e) => {
                    setPhoneInput(e.target.value);
                    if (waError) setWaError('');
                  }}
                  placeholder={
                    isId
                      ? 'No. WA tujuan (misal 0812...)'
                      : 'Target WA no. (e.g. 0812...)'
                  }
                  className="h-9 w-full min-w-0 flex-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={handlePickContactInWa}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 text-[11px] font-bold text-[var(--app-text-primary)] transition-colors hover:border-[var(--app-success-border)] hover:text-[var(--app-success-text)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isId ? 'Pilih Kontak di WA' : 'Pick WA Contact'}</span>
                </button>
              </div>

              {model.partyId && (
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[var(--app-text-secondary)] select-none">
                  <input
                    type="checkbox"
                    checked={savePhoneToMaster}
                    onChange={(e) => setSavePhoneToMaster(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-[var(--app-border)] accent-[var(--app-success-solid)]"
                  />
                  <span>
                    {model.isExpense
                      ? isId
                        ? 'Simpan ke data seller'
                        : 'Save to seller profile'
                      : isId
                        ? 'Simpan ke data pelanggan'
                        : 'Save to customer profile'}
                  </span>
                  {isSavingPhone && (
                    <Loader2
                      className="h-3 w-3 animate-spin text-[var(--app-text-muted)]"
                      aria-hidden="true"
                    />
                  )}
                </label>
              )}
            </div>
          )}

          {waError && (
            <p
              role="alert"
              className="px-1 text-[11px] font-semibold text-[var(--app-danger-text)]"
            >
              {waError}
            </p>
          )}
          {waStatusNote && !waError && (
            <p
              role="status"
              className="flex items-center gap-1 px-1 text-[11px] font-semibold text-[var(--app-success-text)]"
            >
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{waStatusNote}</span>
            </p>
          )}
        </div>

        {/* Clean Proportional Action Footer */}
        <div className="no-print mt-4 grid grid-cols-2 gap-2 border-t border-[var(--app-divider)] pt-4 sm:flex sm:items-center sm:justify-between">
          <div className="contents sm:flex sm:items-center sm:gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)]"
            >
              {isId ? 'Tutup' : 'Close'}
            </button>
            <button
              type="button"
              disabled={isExportingPng}
              onClick={handleExportPng}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-soft)] disabled:opacity-60"
            >
              {isExportingPng ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isId ? 'Simpan Gambar' : 'Save Image'}</span>
            </button>
          </div>

          <div className="contents sm:flex sm:items-center sm:gap-2">
            {isBluetoothMode && (
              <button
                type="button"
                disabled={isPrintingThermal}
                onClick={() =>
                  void handlePrint(
                    printerCaps.isAndroid ? 'rawbt' : 'browser-print',
                  )
                }
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-secondary)] disabled:opacity-60"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {printerCaps.isAndroid
                    ? 'RawBT'
                    : isId
                      ? 'Cetak Browser'
                      : 'Browser Print'}
                </span>
              </button>
            )}
            <button
              type="button"
              disabled={isSendingWa}
              onClick={handleSendWhatsApp}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#16A34A] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#15803D] disabled:opacity-60"
            >
              {isSendingWa ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <MessageCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{isId ? 'Kirim WA' : 'Send WA'}</span>
            </button>
            <button
              type="button"
              disabled={isPrintingThermal}
              onClick={() => void handlePrint('auto')}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
            >
              {isPrintingThermal ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : isBluetoothMode ? (
                <Bluetooth className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isBluetoothMode
                  ? isId
                    ? 'Cetak Bluetooth'
                    : 'Bluetooth Print'
                  : isId
                    ? 'Cetak Struk'
                    : 'Print Receipt'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
