import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  ChevronDown,
  Coffee,
  Coins,
  FileText,
  Hash,
  Loader2,
  Minus,
  Package,
  Plus,
  Printer,
  Receipt,
  RotateCcw,
  ShoppingCart,
  Smartphone,
  Store,
  Tag,
  Truck,
  User,
  Users,
  UtensilsCrossed,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import TransactionTypeSelector from './TransactionTypeSelector';
import TransactionAmountInput from './TransactionAmountInput';
import PaymentMethodSelector from './PaymentMethodSelector';
import {
  formatWibDateTimeDisplay,
  getCurrentWibDateTimeLocal,
  validateTransactionForm,
} from '../../utils/transactionValidation';
import { QUICK_TRANSACTION_TEMPLATES } from '../../constants/transactionData';
import {
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../../services/productService';
import { formatRupiah } from '../../utils/currency';
import { calculateTransactionTaxBreakdown } from '../../utils/taxCalculations';

const CATEGORY_ICON_MAP = {
  UtensilsCrossed,
  Coffee,
  Package,
  Smartphone,
  Coins,
  ShoppingCart,
  Users,
  Store,
  Zap,
  Truck,
  Wrench,
  Building2,
  FileText,
  Tag,
  Receipt,
};

function formatCompactDateBadge(dateTimeLocal, lang = 'ID') {
  const full = formatWibDateTimeDisplay(dateTimeLocal || getCurrentWibDateTimeLocal(), lang);
  if (!full || full === '-') return '-';
  // "27 Nov 2026, 00:45 WIB" -> "27 Nov, 00:45 WIB"
  return full.replace(/\s+\d{4},/, ',');
}

export default function TransactionForm({
  formData,
  onChangeFormData,
  categories,
  onAddCategory,
  existingTransactions,
  onSubmitTransaction,
  onPreviewReceipt,
  onRequestReset,
  isSubmitting,
  submitError,
  onClearSubmitError,
  taxSettings = null,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [errors, setErrors] = useState({});
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [liveWibDateTime, setLiveWibDateTime] = useState(() =>
    getCurrentWibDateTimeLocal(),
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryAddError, setCategoryAddError] = useState('');
  const [optionalDetailsOpen, setOptionalDetailsOpen] = useState(() =>
    Boolean(formData.receiptNumber || formData.customerName || formData.notes),
  );
  const [tabSlideDir, setTabSlideDir] = useState(null);

  const categoryDropdownRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const notesTextareaRef = useRef(null);
  const submitLockRef = useRef(false);
  const slideRafRef = useRef(null);

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat.id === formData.category) || categories[0],
    [categories, formData.category],
  );

  // Close category dropdown on Escape or outside click.
  useEffect(() => {
    if (!categoryMenuOpen) return undefined;
    const handleClickOutside = (event) => {
      if (
        categoryDropdownRef.current &&
        !categoryDropdownRef.current.contains(event.target)
      ) {
        setCategoryMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setCategoryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [categoryMenuOpen]);

  // Keep WIB clock indicator synchronized automatically with Asia/Jakarta time.
  useEffect(() => {
    const syncClock = () => {
      const next = getCurrentWibDateTimeLocal();
      setLiveWibDateTime((prev) => (prev === next ? prev : next));
    };
    syncClock();
    const timer = setInterval(syncClock, 15000);
    window.addEventListener('focus', syncClock);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', syncClock);
      if (slideRafRef.current !== null) {
        window.cancelAnimationFrame(slideRafRef.current);
      }
    };
  }, []);

  // Auto-resize additional notes textarea up to 160px.
  useEffect(() => {
    const el = notesTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 80), 160)}px`;
  }, [formData.notes]);

  const clearFieldError = (field) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) onClearSubmitError();
  };

  const handleFlowTypeChange = (nextType) => {
    if (nextType === formData.type) return;
    if (slideRafRef.current !== null) {
      window.cancelAnimationFrame(slideRafRef.current);
    }
    setTabSlideDir(null);
    onChangeFormData({ type: nextType });
    setErrors({});
    setCategoryMenuOpen(false);
    if (submitError) onClearSubmitError();
    slideRafRef.current = window.requestAnimationFrame(() => {
      slideRafRef.current = null;
      setTabSlideDir(nextType === 'expense' ? 'to-expense' : 'to-income');
    });
  };

  const handleAddCustomCategorySubmit = () => {
    setCategoryAddError('');
    try {
      const created = onAddCategory(formData.type, newCategoryName);
      onChangeFormData({ category: created.id });
      setNewCategoryName('');
      setCategoryMenuOpen(false);
      clearFieldError('category');
    } catch (err) {
      setCategoryAddError(
        err?.message ||
          (isId ? 'Gagal menambahkan kategori.' : 'Unable to add category.'),
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const currentWib = getCurrentWibDateTimeLocal();
    setLiveWibDateTime(currentWib);

    const validation = validateTransactionForm(
      {
        ...formData,
        transactionDate: currentWib,
      },
      categories,
      existingTransactions,
      lang,
    );

    if (!validation.isValid) {
      setErrors(validation.errors);
      if (validation.errors.receiptNumber || validation.errors.notes) {
        setOptionalDetailsOpen(true);
      }
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 0);
      return;
    }

    setErrors({});
    submitLockRef.current = true;
    try {
      await onSubmitTransaction();
    } finally {
      submitLockRef.current = false;
    }
  };

  const errorEntries = Object.entries(errors);
  const fieldTargetMap = {
    type: '#cash-flow-type-label',
    amount: '#transaction-amount-input',
    category: '#transaction-category-button',
    description: '#transaction-description-input',
    paymentAccountId: '#payment-account-select',
    receiptNumber: '#transaction-receipt-input',
    notes: '#transaction-notes-input',
  };

  const SelectedCategoryIcon =
    CATEGORY_ICON_MAP[selectedCategory?.icon] || Store;
  const compactDateLabel = formatCompactDateBadge(liveWibDateTime, lang);
  const notesLength = (formData.notes || '').length;
  const quickTemplates = QUICK_TRANSACTION_TEMPLATES[formData.type] || [];

  const [catalogProducts, setCatalogProducts] = useState(() => getProducts());

  useEffect(() => {
    const syncProducts = (event) => {
      setCatalogProducts(
        Array.isArray(event?.detail) ? event.detail : getProducts(),
      );
    };
    window.addEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    return () => {
      window.removeEventListener(PRODUCTS_UPDATED_EVENT, syncProducts);
    };
  }, []);

  const activeCatalogMenus = useMemo(
    () =>
      catalogProducts.filter(
        (p) => p.isActive !== false && p.salesType !== 'inactive',
      ),
    [catalogProducts],
  );
  const [selectedCatalogMenuId, setSelectedCatalogMenuId] = useState(
    () => activeCatalogMenus[0]?.id || '',
  );
  const [selectedCatalogQty, setSelectedCatalogQty] = useState(1);

  const selectedCatalogProduct = useMemo(
    () =>
      activeCatalogMenus.find((p) => p.id === selectedCatalogMenuId) ||
      activeCatalogMenus[0] ||
      null,
    [activeCatalogMenus, selectedCatalogMenuId],
  );

  const applyCatalogSelection = (product, qtyInput) => {
    if (!product) return;
    const qty = Math.max(1, Math.min(50, Math.round(Number(qtyInput) || 1)));
    const mappedCategory =
      product.categoryId === 'minuman'
        ? 'beverage_sales'
        : product.categoryId === 'paket_hamper'
          ? 'package_sales'
          : 'food_sales';
    onChangeFormData({
      category: mappedCategory,
      amount: product.sellingPrice * qty,
      description: qty > 1 ? `${product.name} x${qty}` : product.name,
      menuItems: [
        {
          productId: product.id,
          productName: product.name,
          quantity: qty,
          unitPrice: product.sellingPrice,
        },
      ],
    });
    setErrors({});
    if (submitError) onClearSubmitError();
  };

  const handleCatalogMenuChange = (nextId) => {
    setSelectedCatalogMenuId(nextId);
    const nextProduct = activeCatalogMenus.find((p) => p.id === nextId);
    if (nextProduct) {
      applyCatalogSelection(nextProduct, selectedCatalogQty);
    }
  };

  const handleCatalogQtyStep = (delta) => {
    const nextQty = Math.max(1, Math.min(50, (Number(selectedCatalogQty) || 1) + delta));
    setSelectedCatalogQty(nextQty);
    if (selectedCatalogProduct) {
      applyCatalogSelection(selectedCatalogProduct, nextQty);
    }
  };

  const handleApplyTemplate = (tpl) => {
    onChangeFormData({
      category: tpl.category,
      amount: tpl.amount,
      description: isId ? tpl.descriptionId : tpl.descriptionEn,
      customerName: isId ? tpl.customerNameId : tpl.customerNameEn,
      paymentMethod: tpl.paymentMethod,
      paymentAccountId: tpl.paymentAccountId,
      menuItems: [],
    });
    setErrors({});
    if (submitError) onClearSubmitError();
  };

  const showCatalogPicker =
    formData.type === 'income' && activeCatalogMenus.length > 0;
  const tabSlideClass =
    tabSlideDir === 'to-expense'
      ? 'tx-tab-slide-right'
      : tabSlideDir === 'to-income'
        ? 'tx-tab-slide-left'
        : '';

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="surface-card rounded-2xl p-5 transition-colors sm:p-6"
    >
      {/* Validation Error Summary */}
      {errorEntries.length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="form-error-summary-title"
          className="mb-4 rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-3.5 text-[var(--tx-danger-text)] focus:outline-2 focus:outline-[var(--tx-danger-text)]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--tx-danger-text)]"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <h2
                id="form-error-summary-title"
                className="text-xs font-bold text-[var(--tx-danger-text)]"
              >
                {copy.errorSummaryTitle}
              </h2>
              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
                {errorEntries.map(([field, message]) => (
                  <li key={field}>
                    <a
                      href={fieldTargetMap[field] || '#transaction-amount-input'}
                      className="font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                      {message}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Submission Error */}
      {submitError && (
        <div
          role="alert"
          className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-3.5 text-xs font-semibold text-[var(--tx-danger-text)]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
          <button
            type="button"
            onClick={onClearSubmitError}
            aria-label={isId ? 'Tutup pesan error' : 'Dismiss error'}
            className="rounded-lg p-1 hover:bg-[var(--tx-surface-secondary)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="space-y-4">
        {/* Top Row: Flow Type Pill + Automatic WIB Clock Indicator (Read-only) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <TransactionTypeSelector
            value={formData.type}
            onChange={handleFlowTypeChange}
            copy={copy}
          />

          <div
            aria-label={
              isId
                ? `Penanda waktu otomatis WIB: ${compactDateLabel}`
                : `Automatic WIB timestamp: ${compactDateLabel}`
            }
            title={
              isId
                ? 'Waktu Indonesia Barat (WIB • otomatis)'
                : 'Western Indonesian Time (WIB • automatic)'
            }
            className="inline-flex min-h-[38px] cursor-default select-none items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-3 py-1.5 text-xs font-semibold text-[var(--tx-text-primary)] tabular-nums"
          >
            <Calendar className="h-3.5 w-3.5 text-[var(--tx-text-secondary)]" aria-hidden="true" />
            <span>{compactDateLabel}</span>
          </div>
        </div>

        {/* Transitioning Form Content (preserves input state without remounting) */}
        <div
          onAnimationEnd={(event) => {
            if (
              event.animationName === 'tx-slide-from-right' ||
              event.animationName === 'tx-slide-from-left'
            ) {
              setTabSlideDir(null);
            }
          }}
          className={`space-y-4 overflow-x-clip ${tabSlideClass}`}
        >
        {/* Warm Recessed Box: Nominal + Quick Presets + Menu Katalog + Kategori */}
        <div className="space-y-4 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-4 sm:p-5">
          <TransactionAmountInput
            amount={formData.amount}
            onChangeAmount={(nextAmount) => {
              onChangeFormData({ amount: nextAmount });
              clearFieldError('amount');
            }}
            flowType={formData.type}
            error={errors.amount}
            lang={lang}
            copy={copy}
          />

          <div
            className={`grid grid-cols-1 gap-3.5 ${
              showCatalogPicker ? 'md:grid-cols-2' : ''
            }`}
          >
            {/* Pilih Menu Katalog (Income only) */}
            {showCatalogPicker && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="catalog-menu-select"
                    className="text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'Pilih Menu Katalog' : 'Catalog Menu'}
                  </label>
                  {formData.menuItems?.length > 0 && (
                    <span className="rounded-full bg-[var(--tx-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-success-text)]">
                      {isId ? 'Resep terhubung' : 'Recipe linked'}
                    </span>
                  )}
                </div>

                <div className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 py-1 focus-within:border-[var(--tx-primary-accent)]">
                  <select
                    id="catalog-menu-select"
                    aria-label={isId ? 'Pilih menu katalog' : 'Select catalog menu'}
                    value={selectedCatalogProduct?.id || selectedCatalogMenuId}
                    onChange={(e) => handleCatalogMenuChange(e.target.value)}
                    className="h-8 min-w-0 flex-1 bg-transparent text-xs font-semibold text-[var(--tx-text-primary)] focus:outline-none"
                  >
                    {activeCatalogMenus.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.name} — {formatRupiah(prod.sellingPrice, true)}
                      </option>
                    ))}
                  </select>

                  <div className="flex shrink-0 items-center rounded-lg border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]">
                    <button
                      type="button"
                      onClick={() => handleCatalogQtyStep(-1)}
                      aria-label={isId ? 'Kurangi porsi' : 'Decrease qty'}
                      className="flex h-7 w-7 items-center justify-center text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]"
                    >
                      <Minus className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <span className="min-w-[22px] text-center text-xs font-bold text-[var(--tx-text-primary)] tabular-nums">
                      {selectedCatalogQty}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCatalogQtyStep(1)}
                      aria-label={isId ? 'Tambah porsi' : 'Increase qty'}
                      className="flex h-7 w-7 items-center justify-center text-[var(--tx-text-secondary)] hover:text-[var(--tx-text-primary)]"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Kategori Transaksi */}
            <div ref={categoryDropdownRef} className="relative">
              <label
                htmlFor="transaction-category-button"
                className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]"
              >
                {copy.categoryLabel}
              </label>

              <button
                id="transaction-category-button"
                type="button"
                onClick={() => setCategoryMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={categoryMenuOpen}
                aria-invalid={Boolean(errors.category)}
                className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border bg-[var(--tx-input-bg)] px-3 py-2 text-left text-xs font-semibold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] sm:text-[13px] ${
                  errors.category
                    ? 'border-[var(--tx-danger-text)]'
                    : 'border-[var(--tx-border)]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <SelectedCategoryIcon
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--tx-primary-accent)]"
                  />
                  <span className="truncate">
                    {selectedCategory
                      ? isId
                        ? selectedCategory.labelId
                        : selectedCategory.labelEn
                      : '-'}
                  </span>
                </span>
                <ChevronDown
                  aria-hidden="true"
                  className={`h-4 w-4 shrink-0 text-[var(--tx-text-muted)] transition-transform ${
                    categoryMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {errors.category && (
                <p role="alert" className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]">
                  {errors.category}
                </p>
              )}

              {categoryMenuOpen && (
                <div className="absolute left-0 right-0 top-[70px] z-30 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-elevated)] p-2 shadow-xl">
                  <ul
                    role="listbox"
                    aria-label={copy.categoryLabel}
                    className="max-h-56 space-y-0.5 overflow-y-auto"
                  >
                    {categories.map((cat) => {
                      const CatIcon = CATEGORY_ICON_MAP[cat.icon] || Store;
                      const isSelected = cat.id === formData.category;
                      return (
                        <li
                          key={cat.id}
                          role="option"
                          aria-selected={isSelected}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onChangeFormData({ category: cat.id });
                              clearFieldError('category');
                              setCategoryMenuOpen(false);
                            }}
                            className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                              isSelected
                                ? 'bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                                : 'text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <CatIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {isId ? cat.labelId : cat.labelEn}
                              </span>
                            </span>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                          </button>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="mt-2 border-t border-[var(--tx-divider)] pt-2">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => {
                          setNewCategoryName(e.target.value);
                          setCategoryAddError('');
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomCategorySubmit();
                          }
                        }}
                        placeholder={isId ? 'Kategori baru...' : 'New category...'}
                        aria-label={copy.addCategoryBtn}
                        className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomCategorySubmit}
                        className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[var(--tx-primary)] px-2.5 text-xs font-bold text-white hover:bg-[var(--tx-primary-hover)]"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isId ? 'Tambah' : 'Add'}</span>
                      </button>
                    </div>
                    {categoryAddError && (
                      <p className="mt-1 text-[11px] font-semibold text-[var(--tx-danger-text)]">
                        {categoryAddError}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Middle 2-Column Row: Payment Method + Description */}
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <PaymentMethodSelector
            paymentMethod={formData.paymentMethod}
            paymentAccountId={formData.paymentAccountId}
            paymentStatus={formData.paymentStatus || 'confirmed'}
            paymentReference={formData.paymentReference || ''}
            onChangeMethod={(methodId) => {
              onChangeFormData({
                paymentMethod: methodId,
                paymentAccountId:
                  methodId === 'non_cash'
                    ? formData.paymentAccountId || 'ACC-BCA-8821'
                    : null,
                paymentStatus:
                  methodId === 'non_cash'
                    ? formData.paymentStatus || 'confirmed'
                    : 'confirmed',
              });
              clearFieldError('paymentMethod');
              clearFieldError('paymentAccountId');
            }}
            onChangeAccount={(accountId) => {
              onChangeFormData({ paymentAccountId: accountId });
              clearFieldError('paymentAccountId');
            }}
            onChangePaymentStatus={(nextStatus) => {
              onChangeFormData({ paymentStatus: nextStatus });
            }}
            onChangePaymentReference={(nextRef) => {
              onChangeFormData({ paymentReference: nextRef });
            }}
            error={errors.paymentAccountId || errors.paymentMethod}
            lang={lang}
            copy={copy}
          />

          <div>
            <label
              htmlFor="transaction-description-input"
              className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]"
            >
              {copy.descriptionLabel}
            </label>
            <input
              id="transaction-description-input"
              name="description"
              type="text"
              maxLength={160}
              value={formData.description}
              onChange={(e) => {
                onChangeFormData({ description: e.target.value });
                clearFieldError('description');
              }}
              placeholder={
                formData.type === 'income'
                  ? copy.descriptionPlaceholderIncome
                  : copy.descriptionPlaceholderExpense
              }
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? 'transaction-description-error' : undefined
              }
              className={`min-h-[52px] w-full rounded-xl border bg-[var(--tx-input-bg)] px-3.5 text-xs font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] transition-colors focus:outline-none sm:text-[13px] ${
                errors.description
                  ? 'border-[var(--tx-danger-text)] focus:ring-2 focus:ring-[var(--app-danger)]/20'
                  : 'border-[var(--tx-border)] focus:border-[var(--tx-primary-accent)] focus:ring-2 focus:ring-[var(--app-primary-accent)]/15'
              }`}
            />
            {errors.description && (
              <p
                id="transaction-description-error"
                role="alert"
                className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]"
              >
                {errors.description}
              </p>
            )}
          </div>
        </div>

        {formData.type === 'income' && taxSettings && (
          <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[var(--tx-text-primary)]">
                  {isId ? 'Kalkulasi Pajak & Layanan Gerai' : 'Outlet Tax & Charge Breakdown'}
                </span>
                <span className="rounded-md bg-[var(--tx-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-primary-accent)]">
                  {taxSettings.taxLabel || 'PB1'} {taxSettings.taxEnabled ? `${taxSettings.taxRate}%` : '0%'} ({taxSettings.taxPriceMode === 'inclusive' ? (isId ? 'Inklusif' : 'Inclusive') : (isId ? 'Eksklusif' : 'Exclusive')})
                </span>
              </div>

              {taxSettings.taxEnabled && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[var(--tx-text-primary)]">
                  <input
                    type="checkbox"
                    checked={formData.isTaxable !== false}
                    onChange={(e) => onChangeFormData({ isTaxable: e.target.checked })}
                    className="h-4 w-4 rounded accent-[var(--tx-primary)]"
                  />
                  <span>{isId ? 'Kena Pajak' : 'Taxable'}</span>
                </label>
              )}
            </div>

            {(() => {
              const breakdown = calculateTransactionTaxBreakdown({
                baseAmount: formData.amount,
                isTaxable: formData.isTaxable !== false,
                ...taxSettings,
              });
              return (
                <dl className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-[var(--tx-divider)] pt-2.5 sm:grid-cols-4">
                  <div>
                    <dt className="text-[11px] text-[var(--tx-text-secondary)]">Subtotal</dt>
                    <dd className="font-bold text-[var(--tx-text-primary)] tabular-nums">
                      {formatRupiah(breakdown.subtotalAmount, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--tx-text-secondary)]">
                      Service ({taxSettings.serviceChargeRate || 0}%)
                    </dt>
                    <dd className="font-bold text-[var(--tx-text-primary)] tabular-nums">
                      {formatRupiah(breakdown.serviceChargeAmount, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] text-[var(--tx-text-secondary)]">
                      {isId ? 'Pajak' : 'Tax'} ({breakdown.taxRateApplied}%)
                    </dt>
                    <dd className="font-bold text-[var(--tx-text-primary)] tabular-nums">
                      {formatRupiah(breakdown.taxAmount, true)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] font-bold text-[var(--tx-primary-accent)]">
                      {isId ? 'Total Akhir' : 'Grand Total'}
                    </dt>
                    <dd className="font-extrabold text-[var(--tx-text-primary)] tabular-nums">
                      {formatRupiah(breakdown.totalAmount, true)}
                    </dd>
                  </div>
                </dl>
              );
            })()}
          </div>
        )}

        {/* Collapsible Optional Section: Nota, Pelanggan, Catatan, Preset */}
        {optionalDetailsOpen && (
          <div className="anim-pop-in space-y-3.5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/70 p-4">
            {quickTemplates.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold text-[var(--tx-text-secondary)]">
                  {isId ? 'Isi Cepat:' : 'Quick Fill:'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickTemplates.map((tpl) => {
                    const tplDesc = isId ? tpl.descriptionId : tpl.descriptionEn;
                    const isApplied =
                      formData.description === tplDesc &&
                      formData.amount === tpl.amount &&
                      formData.category === tpl.category;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => handleApplyTemplate(tpl)}
                        aria-pressed={isApplied}
                        className={`min-h-[32px] rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                          isApplied
                            ? 'border-[var(--tx-primary)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                            : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)]'
                        }`}
                      >
                        {isId ? tpl.labelId : tpl.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label
                  htmlFor="transaction-receipt-input"
                  className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  {formData.type === 'expense'
                    ? copy.receiptLabelExpense
                    : copy.receiptLabelIncome}
                </label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                  <input
                    id="transaction-receipt-input"
                    name="receiptNumber"
                    type="text"
                    maxLength={40}
                    value={formData.receiptNumber}
                    onChange={(e) => {
                      onChangeFormData({ receiptNumber: e.target.value });
                      clearFieldError('receiptNumber');
                    }}
                    placeholder={
                      isId
                        ? 'Otomatis dibuat saat disimpan'
                        : 'Auto-generated on save'
                    }
                    className="w-full min-w-0 bg-transparent text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                  />
                </div>
                {errors.receiptNumber && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]">
                    {errors.receiptNumber}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="transaction-customer-input"
                  className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  {formData.type === 'expense'
                    ? copy.customerLabelExpense
                    : copy.customerLabelIncome}
                </label>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3">
                  <User className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                  <input
                    id="transaction-customer-input"
                    name="customerName"
                    type="text"
                    maxLength={80}
                    value={formData.customerName}
                    onChange={(e) =>
                      onChangeFormData({ customerName: e.target.value })
                    }
                    placeholder={
                      formData.type === 'income'
                        ? copy.customerPlaceholderIncome
                        : copy.customerPlaceholderExpense
                    }
                    className="w-full min-w-0 bg-transparent text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="transaction-notes-input"
                  className="text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  {copy.notesLabel}
                </label>
                <span className="text-[11px] text-[var(--tx-text-muted)] tabular-nums">
                  {notesLength}/300
                </span>
              </div>
              <textarea
                ref={notesTextareaRef}
                id="transaction-notes-input"
                name="notes"
                rows={2}
                maxLength={300}
                value={formData.notes}
                onChange={(e) => {
                  onChangeFormData({ notes: e.target.value });
                  clearFieldError('notes');
                }}
                placeholder={copy.notesPlaceholder}
                className="w-full resize-none rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-3 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
              />
              {errors.notes && (
                <p role="alert" className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]">
                  {errors.notes}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Bottom Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--tx-divider)] pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOptionalDetailsOpen((prev) => !prev)}
              aria-expanded={optionalDetailsOpen}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
            >
              <span>
                {isId
                  ? optionalDetailsOpen
                    ? '− Tutup Nota & Pelanggan'
                    : '+ Nota & Pelanggan'
                  : optionalDetailsOpen
                    ? '− Hide Receipt & Customer'
                    : '+ Receipt & Customer'}
              </span>
            </button>

            <button
              type="button"
              onClick={onRequestReset}
              disabled={isSubmitting}
              aria-label={copy.resetFormBtn}
              title={copy.resetFormBtn}
              className="inline-flex h-[38px] w-[38px] items-center justify-center rounded-xl text-[var(--tx-text-muted)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-65 sm:text-sm ${
                formData.type === 'expense'
                  ? 'bg-[var(--app-danger-solid)] hover:bg-[var(--app-danger-solid-hover)]'
                  : 'bg-[var(--tx-primary)] hover:bg-[var(--tx-primary-hover)]'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{copy.savingBtn}</span>
                </>
              ) : (
                <span>
                  {formData.type === 'expense'
                    ? copy.saveExpenseBtn
                    : copy.saveIncomeBtn}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onPreviewReceipt}
              disabled={isSubmitting}
              aria-label={copy.printSlipBtn}
              title={copy.printSlipBtn}
              className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-50"
            >
              <Printer className="h-4 w-4 text-[var(--tx-text-secondary)]" aria-hidden="true" />
            </button>
          </div>
        </div>
        </div>
      </div>
    </form>
  );
}
