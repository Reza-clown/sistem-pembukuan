import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Coffee,
  Coins,
  FileText,
  Hash,
  Loader2,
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
import {
  OUTLET_CASHIER_SESSION,
  QUICK_TRANSACTION_TEMPLATES,
} from '../../constants/transactionData';
import {
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../../services/productService';
import { formatRupiah } from '../../utils/currency';
import { ProductThumbnail } from '../dashboard/CulinaryIcons';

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
  lang,
  copy,
}) {
  const [errors, setErrors] = useState({});
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryAddError, setCategoryAddError] = useState('');
  const [optionalDetailsOpen, setOptionalDetailsOpen] = useState(() =>
    Boolean(formData.receiptNumber || formData.customerName || formData.notes),
  );

  const categoryDropdownRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const notesTextareaRef = useRef(null);
  const submitLockRef = useRef(false);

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

  // Auto-resize additional notes textarea up to 180px.
  useEffect(() => {
    const el = notesTextareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 88), 180)}px`;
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
    onChangeFormData({
      type: nextType,
    });
    setErrors({});
    setCategoryMenuOpen(false);
    if (submitError) onClearSubmitError();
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
          (lang === 'ID'
            ? 'Gagal menambahkan kategori.'
            : 'Unable to add category.'),
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateTransactionForm(
      {
        ...formData,
        outletId: OUTLET_CASHIER_SESSION.outletId,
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
    transactionDate: '#transaction-datetime-input',
    category: '#transaction-category-button',
    description: '#transaction-description-input',
    paymentAccountId: '#payment-account-select',
    receiptNumber: '#transaction-receipt-input',
    notes: '#transaction-notes-input',
  };

  const SelectedCategoryIcon =
    CATEGORY_ICON_MAP[selectedCategory?.icon] || Store;
  const readableWib = formatWibDateTimeDisplay(formData.transactionDate, lang);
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

  const handleApplyCatalogMenu = () => {
    const product = selectedCatalogProduct;
    if (!product) return;
    const qty = Math.max(1, Math.min(50, Math.round(Number(selectedCatalogQty) || 1)));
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

  const handleApplyTemplate = (tpl) => {
    onChangeFormData({
      category: tpl.category,
      amount: tpl.amount,
      description: lang === 'ID' ? tpl.descriptionId : tpl.descriptionEn,
      customerName: lang === 'ID' ? tpl.customerNameId : tpl.customerNameEn,
      paymentMethod: tpl.paymentMethod,
      paymentAccountId: tpl.paymentAccountId,
      menuItems: [],
    });
    setErrors({});
    if (submitError) onClearSubmitError();
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-3xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-5 shadow-2xs transition-colors sm:p-7"
    >
      {/* Focusable validation error summary */}
      {errorEntries.length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="form-error-summary-title"
          className="mb-5 rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-4 text-[var(--tx-danger-text)] focus:outline-2 focus:outline-[var(--tx-danger-text)]"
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
              <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs">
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

      {/* Server/storage submission error banner */}
      {submitError && (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] p-4 text-xs font-semibold text-[var(--tx-danger-text)]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
          <button
            type="button"
            onClick={onClearSubmitError}
            aria-label={lang === 'ID' ? 'Tutup pesan error' : 'Dismiss error'}
            className="rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* A. Cash flow type */}
        <TransactionTypeSelector
          value={formData.type}
          onChange={handleFlowTypeChange}
          copy={copy}
        />

        {/* Quick context-aware templates for rapid cashier entry */}
        {quickTemplates.length > 0 && (
          <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3.5">
            <p className="mb-2 text-[11px] font-bold text-[var(--tx-text-secondary)]">
              {formData.type === 'expense'
                ? copy.quickTemplateLabelExpense
                : copy.quickTemplateLabelIncome}
            </p>
            <div className="flex flex-wrap gap-2">
              {quickTemplates.map((tpl) => {
                const tplDesc =
                  lang === 'ID' ? tpl.descriptionId : tpl.descriptionEn;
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
                    className={`min-h-[34px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                      isApplied
                        ? formData.type === 'expense'
                          ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                          : 'border-[var(--tx-primary)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                        : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-surface-elevated)]'
                    }`}
                  >
                    {lang === 'ID' ? tpl.labelId : tpl.labelEn}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Catalog Menu Selector for Automated Price & Recipe Stock Deduction */}
        {formData.type === 'income' && activeCatalogMenus.length > 0 && (
          <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-bold text-[var(--tx-text-primary)]">
                {lang === 'ID'
                  ? 'Pilih Menu Katalog (Harga Otomatis & Potong Stok Resep)'
                  : 'Select Catalog Menu (Auto Price & Recipe Stock Deduction)'}
              </p>
              {formData.menuItems?.length > 0 && (
                <span className="rounded-full border border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-success-text)]">
                  {lang === 'ID' ? 'Terhubung Resep Stok' : 'Recipe Stock Linked'}
                </span>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <div className="tx-product-thumb shrink-0">
                  <ProductThumbnail
                    iconKey={selectedCatalogProduct?.iconKey || 'pie'}
                    product={selectedCatalogProduct}
                    size="sm"
                  />
                </div>
                <select
                  aria-label={lang === 'ID' ? 'Pilih menu katalog' : 'Select catalog menu'}
                  value={selectedCatalogProduct?.id || selectedCatalogMenuId}
                  onChange={(e) => setSelectedCatalogMenuId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 text-xs font-semibold text-[var(--tx-text-primary)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                >
                  {activeCatalogMenus.map((prod) => (
                    <option key={prod.id} value={prod.id}>
                      {prod.name} ({formatRupiah(prod.sellingPrice, true)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="1"
                  max="50"
                  aria-label={lang === 'ID' ? 'Jumlah porsi' : 'Portions'}
                  value={selectedCatalogQty}
                  onChange={(e) => setSelectedCatalogQty(e.target.value)}
                  className="h-10 w-20 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 text-xs font-extrabold tabular-nums text-[var(--tx-text-primary)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleApplyCatalogMenu}
                  className="h-10 shrink-0 rounded-xl bg-[var(--tx-primary)] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)]"
                >
                  {lang === 'ID' ? 'Terapkan Menu' : 'Apply Menu'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* B. Transaction amount */}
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

        {/* C & D. Date/Time + Category */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* C. Transaction Date & Time (Asia/Jakarta WIB) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="transaction-datetime-input"
                className="text-xs font-bold text-[var(--tx-text-primary)]"
              >
                {copy.dateTimeLabel}
              </label>
              <button
                type="button"
                onClick={() => {
                  onChangeFormData({
                    transactionDate: getCurrentWibDateTimeLocal(),
                  });
                  clearFieldError('transactionDate');
                }}
                className="text-[11px] font-bold text-[var(--tx-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
              >
                {copy.setNowBtn}
              </button>
            </div>

            <div
              className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border bg-[var(--tx-input-bg)] px-3 transition-colors focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary)]/15 dark:focus-within:ring-[var(--app-primary-accent)]/15 ${
                errors.transactionDate
                  ? 'border-[var(--tx-danger-text)]'
                  : 'border-[var(--tx-border)]'
              }`}
            >
              <Calendar
                aria-hidden="true"
                className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]"
              />
              <input
                id="transaction-datetime-input"
                name="transactionDate"
                type="datetime-local"
                value={formData.transactionDate}
                onChange={(e) => {
                  onChangeFormData({ transactionDate: e.target.value });
                  clearFieldError('transactionDate');
                }}
                aria-invalid={Boolean(errors.transactionDate)}
                aria-describedby="transaction-datetime-hint"
                className="w-full min-w-0 bg-transparent py-2 text-sm font-semibold text-[var(--tx-text-primary)] focus:outline-none tabular-nums"
              />
            </div>

            <p
              id="transaction-datetime-hint"
              className="mt-1.5 text-[11px] font-medium text-[var(--tx-text-secondary)]"
            >
              WIB: <span className="font-semibold text-[var(--tx-text-primary)]">{readableWib}</span> ({copy.dateTimeHint})
            </p>
            {errors.transactionDate && (
              <p
                role="alert"
                className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]"
              >
                {errors.transactionDate}
              </p>
            )}
          </div>

          {/* D. Transaction Category */}
          <div ref={categoryDropdownRef} className="relative">
            <label
              htmlFor="transaction-category-button"
              className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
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
              className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border bg-[var(--tx-input-bg)] px-3 py-2 text-left text-sm font-semibold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                errors.category
                  ? 'border-[var(--tx-danger-text)]'
                  : 'border-[var(--tx-border)]'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <SelectedCategoryIcon
                  aria-hidden="true"
                  className="h-4 w-4 shrink-0 text-[var(--tx-primary-accent)]"
                />
                <span className="truncate">
                  {selectedCategory
                    ? lang === 'ID'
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

            <p className="mt-1.5 text-[11px] font-medium text-[var(--tx-text-secondary)]">
              {copy.categoryHint}
            </p>
            {errors.category && (
              <p
                role="alert"
                className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]"
              >
                {errors.category}
              </p>
            )}

            {categoryMenuOpen && (
              <div className="absolute left-0 right-0 top-[76px] z-30 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-elevated)] p-2 shadow-xl">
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
                          className={`flex min-h-[40px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${
                            isSelected
                              ? 'bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                              : 'text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <CatIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">
                              {lang === 'ID' ? cat.labelId : cat.labelEn}
                            </span>
                          </span>
                          {isSelected && (
                            <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {/* Inline custom category creator for future extensibility */}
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
                      placeholder={
                        lang === 'ID'
                          ? 'Kategori baru...'
                          : 'New category name...'
                      }
                      aria-label={copy.addCategoryBtn}
                      className="h-9 min-w-0 flex-1 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-2.5 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomCategorySubmit}
                      aria-label={lang === 'ID' ? 'Tambah kategori' : 'Add category'}
                      className="flex h-9 shrink-0 items-center gap-1 rounded-xl bg-[var(--tx-primary)] px-2.5 text-xs font-bold text-white transition-colors hover:bg-[var(--tx-primary-hover)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'ID' ? 'Tambah' : 'Add'}</span>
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

        {/* E. Transaction Description */}
        <div>
          <label
            htmlFor="transaction-description-input"
            className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
          >
            {copy.descriptionLabel}
          </label>
          <div
            className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border bg-[var(--tx-input-bg)] px-3 transition-colors focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary)]/15 dark:focus-within:ring-[var(--app-primary-accent)]/15 ${
              errors.description
                ? 'border-[var(--tx-danger-text)]'
                : 'border-[var(--tx-border)]'
            }`}
          >
            <FileText
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]"
            />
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
              className="w-full min-w-0 bg-transparent py-2.5 text-sm font-medium text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
            />
          </div>
          {errors.description && (
            <p
              id="transaction-description-error"
              role="alert"
              className="mt-1.5 text-xs font-semibold text-[var(--tx-danger-text)]"
            >
              {errors.description}
            </p>
          )}
        </div>

        {/* F. Payment Method */}
        <PaymentMethodSelector
          paymentMethod={formData.paymentMethod}
          paymentAccountId={formData.paymentAccountId}
          paymentStatus={formData.paymentStatus || 'confirmed'}
          paymentReference={formData.paymentReference || ''}
          flowType={formData.type}
          onChangeMethod={(methodId) => {
            onChangeFormData({
              paymentMethod: methodId,
              paymentAccountId:
                methodId === 'non_cash'
                  ? formData.paymentAccountId || 'ACC-BCA-8821'
                  : null,
              paymentStatus: methodId === 'non_cash' ? formData.paymentStatus || 'confirmed' : 'confirmed',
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

        <div className="rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/60">
          <button
            type="button"
            onClick={() => setOptionalDetailsOpen((prev) => !prev)}
            aria-expanded={optionalDetailsOpen}
            className="flex w-full min-h-[46px] items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] rounded-2xl focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
          >
            <span>
              {lang === 'ID'
                ? 'Rincian Nota, Pelanggan & Catatan (Opsional)'
                : 'Receipt, Customer & Notes (Optional)'}
            </span>
            <ChevronDown
              aria-hidden="true"
              className={`h-4 w-4 text-[var(--tx-text-muted)] transition-transform duration-150 ${
                optionalDetailsOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {optionalDetailsOpen && (
            <div className="anim-pop-in space-y-4 border-t border-[var(--tx-divider)] p-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="transaction-receipt-input"
                    className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
                  >
                    {formData.type === 'expense'
                      ? copy.receiptLabelExpense
                      : copy.receiptLabelIncome}{' '}
                    <span className="font-normal text-[var(--tx-text-secondary)]">
                      {copy.optionalLabel}
                    </span>
                  </label>
                  <div
                    className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border bg-[var(--tx-input-bg)] px-3 transition-colors focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary)]/15 dark:focus-within:ring-[var(--app-primary-accent)]/15 ${
                      errors.receiptNumber
                        ? 'border-[var(--tx-danger-text)]'
                        : 'border-[var(--tx-border)]'
                    }`}
                  >
                    <Hash
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]"
                    />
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
                      placeholder={copy.receiptPlaceholder}
                      aria-invalid={Boolean(errors.receiptNumber)}
                      className="w-full min-w-0 bg-transparent py-2.5 text-sm text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                    />
                  </div>
                  {errors.receiptNumber && (
                    <p
                      role="alert"
                      className="mt-1.5 text-xs font-semibold text-[var(--tx-danger-text)]"
                    >
                      {errors.receiptNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="transaction-customer-input"
                    className="mb-1.5 block text-xs font-bold text-[var(--tx-text-primary)]"
                  >
                    {formData.type === 'expense'
                      ? copy.customerLabelExpense
                      : copy.customerLabelIncome}{' '}
                    <span className="font-normal text-[var(--tx-text-secondary)]">
                      {copy.optionalLabel}
                    </span>
                  </label>
                  <div className="flex min-h-[46px] items-center gap-2.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 transition-colors focus-within:border-[var(--tx-primary-accent)] focus-within:ring-2 focus-within:ring-[var(--app-primary)]/15 dark:focus-within:ring-[var(--app-primary-accent)]/15">
                    <User
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--tx-text-muted)]"
                    />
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
                      className="w-full min-w-0 bg-transparent py-2.5 text-sm text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="transaction-notes-input"
                    className="text-xs font-bold text-[var(--tx-text-primary)]"
                  >
                    {copy.notesLabel}
                  </label>
                  <span
                    className={`text-[11px] font-medium tabular-nums ${
                      notesLength >= 280
                        ? 'text-[var(--tx-warning-text)]'
                        : 'text-[var(--tx-text-muted)]'
                    }`}
                  >
                    {notesLength}/300
                  </span>
                </div>

                <textarea
                  ref={notesTextareaRef}
                  id="transaction-notes-input"
                  name="notes"
                  rows={3}
                  maxLength={300}
                  value={formData.notes}
                  onChange={(e) => {
                    onChangeFormData({ notes: e.target.value });
                    clearFieldError('notes');
                  }}
                  placeholder={copy.notesPlaceholder}
                  className="w-full resize-none rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-3.5 text-sm text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] transition-colors focus:border-[var(--tx-primary-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--app-primary)]/15 dark:focus:ring-[var(--app-primary-accent)]/15"
                />
                {errors.notes && (
                  <p
                    role="alert"
                    className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]"
                  >
                    {errors.notes}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Form Actions Footer */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--tx-divider)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={onRequestReset}
            disabled={isSubmitting}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold text-[var(--tx-text-secondary)] transition-colors hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{copy.resetFormBtn}</span>
          </button>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={onPreviewReceipt}
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-4 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:bg-[var(--tx-surface-secondary)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-50"
            >
              <Printer className="h-4 w-4 text-[var(--tx-text-secondary)]" aria-hidden="true" />
              <span>{copy.printSlipBtn}</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-65 ${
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
                <>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {formData.type === 'expense'
                      ? copy.saveExpenseBtn
                      : copy.saveIncomeBtn}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}
