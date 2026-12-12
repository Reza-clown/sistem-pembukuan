import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  ChevronDown,
  Hash,
  Loader2,
  Minus,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Truck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import TransactionTypeSelector from './TransactionTypeSelector';
import TransactionAmountInput from './TransactionAmountInput';
import PaymentMethodSelector from './PaymentMethodSelector';
import { SellerFormModal } from '../sellers/SellerModals';
import { matchesSellerSearch } from '../../services/sellerService';
import {
  CATEGORY_ICON_REGISTRY,
  getCategoryIconKey,
} from '../../utils/categoryIcons';
import {
  formatWibDateTimeDisplay,
  getCurrentWibDateTimeLocal,
  validateTransactionForm,
} from '../../utils/transactionValidation';
import {
  QUICK_TRANSACTION_TEMPLATES,
  SALES_CHANNELS,
} from '../../constants/transactionData';
import {
  formatRupiah,
  formatThousandDots,
  parseRupiahInput,
} from '../../utils/currency';
import {
  getProducts,
  PRODUCTS_UPDATED_EVENT,
} from '../../services/productService';

function formatCompactDateBadge(dateTimeLocal, lang = 'ID') {
  const full = formatWibDateTimeDisplay(dateTimeLocal || getCurrentWibDateTimeLocal(), lang);
  if (!full || full === '-') return '-';
  // "27 Nov 2026, 00:45 WIB" -> "27 Nov, 00:45 WIB"
  return full.replace(/\s+\d{4},/, ',');
}

function formatShortRupiah(amount) {
  const num = Math.max(0, Math.round(Number(amount) || 0));
  if (num >= 1000) {
    const rb = num / 1000;
    const formatted = Number.isInteger(rb)
      ? String(rb)
      : rb.toLocaleString('id-ID', {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        });
    return `Rp ${formatted} rb`;
  }
  return `Rp ${num}`;
}

function buildDiscountLabel(mode, { percentValue = 0, fixedAmount = 0, isId = true }) {
  if (mode === 'percent') {
    const cleanPct = Math.round(Math.max(0, Math.min(100, Number(percentValue) || 0)) * 100) / 100;
    if (cleanPct <= 0) return '';
    return isId ? `Diskon ${cleanPct}%` : `${cleanPct}% Discount`;
  }
  const cleanFixed = Math.max(0, Math.round(Number(fixedAmount) || 0));
  if (cleanFixed <= 0) return '';
  return isId
    ? `Potongan ${formatRupiah(cleanFixed, false)}`
    : `${formatRupiah(cleanFixed, false)} Off`;
}

export default function TransactionForm({
  formData,
  onChangeFormData,
  categories,
  sellers = [],
  onCreateSeller = null,
  onAddCategory,
  existingTransactions,
  onSubmitTransaction,
  onSaveAndPrint,
  onPreviewReceipt,
  onRequestReset,
  onResetDirect,
  isSubmitting,
  submitError,
  onClearSubmitError,
  discountSettings = null,
  userRole = 'cashier',
  hideFlowHeader = false,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [errors, setErrors] = useState({});
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [sellerMenuOpen, setSellerMenuOpen] = useState(false);
  const [sellerSearch, setSellerSearch] = useState('');
  const [addSellerModalOpen, setAddSellerModalOpen] = useState(false);
  const [liveWibDateTime, setLiveWibDateTime] = useState(() =>
    getCurrentWibDateTimeLocal(),
  );
  const [newCategoryName, setNewCategoryName] = useState('');
  const [categoryAddError, setCategoryAddError] = useState('');
  const [optionalDetailsOpen, setOptionalDetailsOpen] = useState(false);
  const [manualReceiptOpen, setManualReceiptOpen] = useState(false);
  const [discountPanelOpen, setDiscountPanelOpen] = useState(false);
  const [discountModeOverride, setDiscountModeOverride] = useState(null);
  const [discountPercentInput, setDiscountPercentInput] = useState('');
  const [discountTouchedManually, setDiscountTouchedManually] = useState(false);
  const [resetArmed, setResetArmed] = useState(false);
  const [tabSlideDir, setTabSlideDir] = useState(null);

  const effectiveDiscountSettings = useMemo(() => {
    const rawEnabled =
      discountSettings?.enabled !== undefined
        ? discountSettings.enabled !== false
        : discountSettings?.discountEnabled !== false;
    const defaultType =
      discountSettings?.defaultType === 'fixed' ? 'fixed' : 'percent';
    const rawDefaultValue = Number(discountSettings?.defaultValue ?? 0);
    const defaultValue = Number.isFinite(rawDefaultValue)
      ? defaultType === 'percent'
        ? Math.max(0, Math.min(100, rawDefaultValue))
        : Math.max(0, Math.round(rawDefaultValue))
      : 0;
    const rawAllowCashier =
      discountSettings?.allowCashierManual !== undefined
        ? discountSettings.allowCashierManual !== false
        : discountSettings?.allowCashierManualDiscount !== false;
    const rawMaxPct =
      discountSettings?.cashierMaxPercent ??
      discountSettings?.cashierMaxDiscountPercent ??
      20;
    return {
      enabled: rawEnabled,
      defaultType,
      defaultValue,
      allowCashierManual: rawAllowCashier,
      cashierMaxPercent: Math.max(0, Math.min(100, Number(rawMaxPct) || 0)),
    };
  }, [discountSettings]);
  const isCashierRole = userRole !== 'owner';
  const hasAutoDiscount =
    effectiveDiscountSettings.enabled && effectiveDiscountSettings.defaultValue > 0;
  const canManualEditDiscount =
    effectiveDiscountSettings.enabled &&
    (!isCashierRole || effectiveDiscountSettings.allowCashierManual);
  const canUseDiscount =
    formData.type === 'income' && (canManualEditDiscount || hasAutoDiscount);
  const discountInputType =
    discountModeOverride || effectiveDiscountSettings.defaultType;

  const categoryDropdownRef = useRef(null);
  const sellerDropdownRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const notesTextareaRef = useRef(null);
  const receiptInputRef = useRef(null);
  const resetArmTimerRef = useRef(null);
  const submitLockRef = useRef(false);
  const slideRafRef = useRef(null);

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat.id === formData.category) || categories[0],
    [categories, formData.category],
  );

  const activeSellers = useMemo(
    () => (Array.isArray(sellers) ? sellers.filter((s) => s && s.isActive !== false) : []),
    [sellers],
  );

  const selectedSeller = useMemo(
    () =>
      formData.sellerId
        ? activeSellers.find((s) => s.id === formData.sellerId) || null
        : null,
    [activeSellers, formData.sellerId],
  );

  const filteredSellerOptions = useMemo(() => {
    const q = sellerSearch.trim();
    if (!q) return activeSellers;
    return activeSellers.filter((s) => matchesSellerSearch(s, q));
  }, [activeSellers, sellerSearch]);

  useEffect(() => {
    if (!sellerMenuOpen) return undefined;
    const handleOutside = (event) => {
      if (
        sellerDropdownRef.current &&
        !sellerDropdownRef.current.contains(event.target)
      ) {
        setSellerMenuOpen(false);
      }
    };
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setSellerMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [sellerMenuOpen]);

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

  useEffect(() => {
    return () => {
      if (resetArmTimerRef.current) {
        window.clearTimeout(resetArmTimerRef.current);
      }
    };
  }, []);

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
    setDiscountPanelOpen(false);
    setDiscountModeOverride(null);
    setDiscountPercentInput('');
    setDiscountTouchedManually(false);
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
        translateErrorMessage(err, {
          fallback: 'Gagal menambahkan kategori.',
          context: 'Add Transaction Category',
        }),
      );
    }
  };

  const handleSubmitWithMode = async (saveAndPrint = false) => {
    if (isSubmitting || submitLockRef.current || hasDiscountLimitError) return;

    const currentWib = getCurrentWibDateTimeLocal();
    setLiveWibDateTime(currentWib);

    const validation = validateTransactionForm(
      {
        ...formData,
        amount: syncedFinalAmount,
        subtotalAmount:
          formData.type === 'income' ? grossSubtotal : syncedFinalAmount,
        discountAmount: currentDiscount,
        discountLabel: currentDiscount > 0 ? formData.discountLabel : '',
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
      if (validation.errors.receiptNumber) {
        setManualReceiptOpen(true);
      }
      setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 0);
      return;
    }

    setErrors({});
    setResetArmed(false);
    submitLockRef.current = true;
    try {
      if (saveAndPrint && onSaveAndPrint) {
        await onSaveAndPrint();
      } else {
        await onSubmitTransaction();
        if (saveAndPrint && onPreviewReceipt) {
          onPreviewReceipt();
        }
      }
      setDiscountPanelOpen(false);
      setDiscountModeOverride(null);
      setDiscountPercentInput('');
      setDiscountTouchedManually(false);
    } finally {
      submitLockRef.current = false;
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    await handleSubmitWithMode(false);
  };

  const errorEntries = Object.entries(errors);
  const fieldTargetMap = {
    type: '#cash-flow-type-label',
    sellerId: '#transaction-seller-button',
    amount: '#transaction-amount-input',
    category: '#transaction-category-button',
    description: '#transaction-description-input',
    paymentAccountId: '#payment-account-select',
    receiptNumber: '#transaction-receipt-input',
    notes: '#transaction-notes-input',
  };

  const SelectedCategoryIcon =
    CATEGORY_ICON_REGISTRY[
      getCategoryIconKey(selectedCategory || formData.category, formData.type)
    ] || CATEGORY_ICON_REGISTRY.ShoppingBag;
  const compactDateLabel = formatCompactDateBadge(liveWibDateTime, lang);
  const notesLength = (formData.notes || '').length;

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

  const selectedCatalogProduct = useMemo(() => {
    if (!formData.menuItemId && !formData.productName) return null;
    return (
      activeCatalogMenus.find(
        (p) =>
          (formData.menuItemId && p.id === formData.menuItemId) ||
          (formData.productName &&
            p.name?.toLowerCase() === String(formData.productName).toLowerCase()),
      ) || null
    );
  }, [activeCatalogMenus, formData.menuItemId, formData.productName]);

  const currentQty = Math.max(1, Math.round(Number(formData.qty) || 1));
  const currentDiscount = canUseDiscount
    ? Math.max(0, Math.round(Number(formData.discountAmount) || 0))
    : 0;

  let grossSubtotal = Math.max(
    0,
    Math.round(Number(formData.amount) || 0) +
      Math.max(0, Math.round(Number(formData.discountAmount) || 0)),
  );
  if (selectedCatalogProduct) {
    grossSubtotal = Math.max(
      0,
      Math.round(Number(selectedCatalogProduct.sellingPrice) || 0) * currentQty,
    );
  } else if (Number(formData.unitPrice) > 0) {
    grossSubtotal = Math.max(
      0,
      Math.round(Number(formData.unitPrice) * currentQty),
    );
  } else if (Number(formData.subtotalAmount) > 0) {
    grossSubtotal = Math.max(0, Math.round(Number(formData.subtotalAmount)));
  }

  const syncedFinalAmount =
    formData.type === 'income'
      ? Math.max(0, grossSubtotal - currentDiscount)
      : Math.max(0, Math.round(Number(formData.amount) || 0));

  const effectiveDiscountPercent =
    currentDiscount > 0 && grossSubtotal > 0
      ? Math.round(((currentDiscount / grossSubtotal) * 100) * 100) / 100
      : 0;

  const parsedTypedPercent =
    discountInputType === 'percent' && discountPercentInput !== ''
      ? Number(String(discountPercentInput).replace(',', '.'))
      : null;
  const maxCashierPercent = effectiveDiscountSettings.cashierMaxPercent;

  const hasDiscountLimitError =
    canManualEditDiscount &&
    isCashierRole &&
    (currentDiscount > 0 ||
      (parsedTypedPercent !== null &&
        Number.isFinite(parsedTypedPercent) &&
        parsedTypedPercent > 0)) &&
    ((parsedTypedPercent !== null &&
      Number.isFinite(parsedTypedPercent) &&
      parsedTypedPercent > maxCashierPercent) ||
      (grossSubtotal > 0
        ? (currentDiscount / grossSubtotal) * 100 > maxCashierPercent + 0.05 &&
          !(
            parsedTypedPercent !== null &&
            Number.isFinite(parsedTypedPercent) &&
            parsedTypedPercent <= maxCashierPercent
          )
        : currentDiscount > 0));

  const discountLimitWarning = hasDiscountLimitError
    ? isId
      ? `Maksimal diskon untuk Kasir adalah ${maxCashierPercent}% dari subtotal.`
      : `Maximum discount for Cashier is ${maxCashierPercent}% of subtotal.`
    : '';

  const computeAutoDefaultDiscount = (subtotalAmount) => {
    if (!effectiveDiscountSettings.enabled || effectiveDiscountSettings.defaultValue <= 0) {
      return { discountAmount: 0, discountLabel: '', percentText: '' };
    }
    if (effectiveDiscountSettings.defaultType === 'percent') {
      const pct = Math.max(0, Math.min(100, effectiveDiscountSettings.defaultValue));
      const amt = Math.max(
        0,
        Math.min(subtotalAmount, Math.round((subtotalAmount * pct) / 100)),
      );
      return {
        discountAmount: amt,
        discountLabel:
          amt > 0 ? buildDiscountLabel('percent', { percentValue: pct, isId }) : '',
        percentText: String(pct),
      };
    }
    const amt = Math.max(
      0,
      Math.min(subtotalAmount, Math.round(effectiveDiscountSettings.defaultValue)),
    );
    return {
      discountAmount: amt,
      discountLabel:
        amt > 0 ? buildDiscountLabel('fixed', { fixedAmount: amt, isId }) : '',
      percentText: '',
    };
  };

  const resolveCategoryForProduct = (product) => {
    if (!product) return formData.category;
    const expectedName = `Penjualan ${product.name}`.toLowerCase();
    const matchedCat = categories.find(
      (cat) =>
        (product.category && cat.id.toLowerCase() === product.category.toLowerCase()) ||
        cat.id.toLowerCase() === expectedName ||
        cat.labelId?.toLowerCase() === expectedName ||
        cat.productName?.toLowerCase() === String(product.name || '').toLowerCase(),
    );
    return matchedCat?.id || product.category || `Penjualan ${product.name}`;
  };

  const applyCatalogSelection = (
    product,
    qtyInput,
    discountInput = currentDiscount,
    discountLabelOverride = undefined,
  ) => {
    if (!product) return;
    const qty = Math.max(1, Math.min(999, Math.round(Number(qtyInput) || 1)));
    const unitPrice = Math.max(0, Math.round(Number(product.sellingPrice) || 0));
    const subtotalAmount = unitPrice * qty;

    let resolvedDiscount = 0;
    let resolvedLabel = '';

    if (canUseDiscount) {
      const shouldUseAutoDefault =
        hasAutoDiscount && (!canManualEditDiscount || !discountTouchedManually);
      if (shouldUseAutoDefault) {
        const autoDef = computeAutoDefaultDiscount(subtotalAmount);
        resolvedDiscount = autoDef.discountAmount;
        resolvedLabel = autoDef.discountLabel;
        setDiscountModeOverride(null);
        setDiscountPercentInput(autoDef.percentText);
        if (autoDef.discountAmount > 0) {
          setDiscountPanelOpen(true);
        }
      } else if (
        discountLabelOverride === undefined &&
        discountInputType === 'percent' &&
        discountPercentInput !== ''
      ) {
        const parsedPct = Number(String(discountPercentInput).replace(',', '.'));
        const pct = Number.isFinite(parsedPct)
          ? Math.max(0, Math.min(100, parsedPct))
          : 0;
        resolvedDiscount = Math.round((subtotalAmount * pct) / 100);
        resolvedLabel =
          pct > 0 ? buildDiscountLabel('percent', { percentValue: pct, isId }) : '';
      } else {
        resolvedDiscount = Math.max(
          0,
          Math.min(subtotalAmount, Math.round(Number(discountInput) || 0)),
        );
        if (resolvedDiscount > 0) {
          resolvedLabel =
            discountLabelOverride !== undefined
              ? discountLabelOverride
              : buildDiscountLabel('fixed', { fixedAmount: resolvedDiscount, isId });
        }
      }
    }

    const discountAmount = Math.max(0, Math.min(subtotalAmount, resolvedDiscount));
    const totalAmount = Math.max(0, subtotalAmount - discountAmount);
    const mappedCategory = resolveCategoryForProduct(product);
    const nextLabel = discountAmount > 0 ? resolvedLabel : '';

    onChangeFormData({
      category: mappedCategory,
      menuItemId: product.id,
      productName: product.name,
      qty,
      unitPrice,
      subtotalAmount,
      discountAmount,
      discountLabel: nextLabel,
      amount: totalAmount,
      description: `Penjualan ${qty} pcs ${product.name}`,
      menuItems: [
        {
          productId: product.id,
          productName: product.name,
          quantity: qty,
          unitPrice,
          discountAmount,
        },
      ],
    });
    setErrors({});
    if (submitError) onClearSubmitError();
  };

  const handleProductCardSelect = (product) => {
    const nextQty =
      selectedCatalogProduct?.id === product.id ? currentQty : Math.max(1, currentQty);
    applyCatalogSelection(product, nextQty, currentDiscount);
  };

  const handleCatalogQtyStep = (delta) => {
    const nextQty = Math.max(1, Math.min(999, currentQty + delta));
    if (selectedCatalogProduct) {
      applyCatalogSelection(selectedCatalogProduct, nextQty, currentDiscount);
    } else if (activeCatalogMenus[0]) {
      applyCatalogSelection(activeCatalogMenus[0], nextQty, currentDiscount);
    } else {
      onChangeFormData({ qty: nextQty });
    }
  };

  const handleCatalogQtyInput = (rawVal) => {
    const digits = String(rawVal || '').replace(/\D/g, '');
    const parsed = Math.max(1, Math.min(999, Number.parseInt(digits || '1', 10) || 1));
    if (selectedCatalogProduct) {
      applyCatalogSelection(selectedCatalogProduct, parsed, currentDiscount);
    } else {
      onChangeFormData({ qty: parsed });
    }
  };

  const applyManualDiscountAmount = (nextDiscountRaw, nextLabel = '') => {
    if (!canUseDiscount) {
      onChangeFormData({
        subtotalAmount: grossSubtotal,
        discountAmount: 0,
        discountLabel: '',
        amount: grossSubtotal,
      });
      return;
    }
    const clamped = Math.max(
      0,
      Math.min(grossSubtotal, Math.round(Number(nextDiscountRaw) || 0)),
    );
    const nextTotal = Math.max(0, grossSubtotal - clamped);
    onChangeFormData({
      subtotalAmount: grossSubtotal,
      discountAmount: clamped,
      discountLabel: clamped > 0 ? nextLabel : '',
      amount: nextTotal,
      menuItems: selectedCatalogProduct
        ? [
            {
              productId: selectedCatalogProduct.id,
              productName: selectedCatalogProduct.name,
              quantity: currentQty,
              unitPrice: Math.round(Number(selectedCatalogProduct.sellingPrice) || 0),
              discountAmount: clamped,
            },
          ]
        : formData.menuItems || [],
    });
    clearFieldError('amount');
  };

  const handleManualDiscountFixedChange = (rawVal) => {
    setDiscountTouchedManually(true);
    setDiscountPercentInput('');
    const parsed = parseRupiahInput(rawVal);
    const clamped = Math.max(0, Math.min(grossSubtotal, Math.round(parsed)));
    applyManualDiscountAmount(
      clamped,
      buildDiscountLabel('fixed', { fixedAmount: clamped, isId }),
    );
  };

  const handleManualDiscountPercentChange = (rawVal) => {
    setDiscountTouchedManually(true);
    const cleaned = String(rawVal || '')
      .replace(/[^0-9.,]/g, '')
      .replace(/,/g, '.')
      .replace(/(\..*)\./g, '$1')
      .slice(0, 5);
    const parsedPct = Number(cleaned);
    if (!cleaned || !Number.isFinite(parsedPct) || parsedPct <= 0) {
      setDiscountPercentInput(cleaned);
      applyManualDiscountAmount(0, '');
      return;
    }
    const clampedPct = Math.max(0, Math.min(100, parsedPct));
    setDiscountPercentInput(parsedPct > 100 ? '100' : cleaned);
    const computed = Math.round((grossSubtotal * clampedPct) / 100);
    applyManualDiscountAmount(
      computed,
      buildDiscountLabel('percent', { percentValue: clampedPct, isId }),
    );
  };

  const handleClearDiscount = () => {
    setDiscountTouchedManually(true);
    setDiscountPercentInput('');
    setDiscountModeOverride(null);
    setDiscountPanelOpen(false);
    applyManualDiscountAmount(0, '');
  };

  const handleCategorySelect = (cat) => {
    clearFieldError('category');
    setCategoryMenuOpen(false);

    if (formData.type === 'income') {
      const matchedProduct = activeCatalogMenus.find(
        (p) =>
          (p.category && p.category.toLowerCase() === cat.id.toLowerCase()) ||
          `penjualan ${String(p.name || '').toLowerCase()}` === cat.id.toLowerCase() ||
          (cat.productName &&
            String(p.name || '').toLowerCase() === cat.productName.toLowerCase()),
      );
      if (matchedProduct) {
        applyCatalogSelection(matchedProduct, currentQty, currentDiscount);
        return;
      }
    }

    onChangeFormData({ category: cat.id });
  };

  const handleChannelChange = (channelId) => {
    const channelMeta = SALES_CHANNELS.find((ch) => ch.id === channelId);
    const nextMethod = channelMeta?.defaultPaymentMethod || 'Tunai';
    const nextAccountId =
      nextMethod === 'Transfer'
        ? formData.paymentAccountId || 'ACC-BCA-8821'
        : null;

    onChangeFormData({
      channel: channelId,
      paymentMethod: nextMethod,
      paymentAccountId: nextAccountId,
      paymentStatus: 'Lunas',
    });
    clearFieldError('paymentMethod');
    clearFieldError('paymentAccountId');
  };

  const resolvedIncomePresets = useMemo(() => {
    const rawList = QUICK_TRANSACTION_TEMPLATES.income || [];
    return rawList.map((tpl) => {
      const matchedProd = tpl.productName
        ? activeCatalogMenus.find(
            (p) =>
              String(p.name || '').trim().toLowerCase() ===
              tpl.productName.toLowerCase(),
          )
        : null;
      const qty = Math.max(1, Math.round(Number(tpl.qty) || 1));
      const unitPrice = matchedProd
        ? Math.max(0, Math.round(Number(matchedProd.sellingPrice) || 0))
        : Math.max(0, Math.round(Number(tpl.defaultUnitPrice) || 0));
      const computedAmount = unitPrice * qty;
      const productName = matchedProd?.name || tpl.productName;
      const shortChannel = isId ? tpl.shortChannelId : tpl.shortChannelEn;

      return {
        ...tpl,
        matchedProd,
        qty,
        unitPrice,
        computedAmount,
        productName,
        shortPriceLabel: formatShortRupiah(computedAmount),
        chipLabel: `${qty}x ${productName} • ${shortChannel}`,
      };
    });
  }, [activeCatalogMenus, isId]);

  const handleApplyIncomePreset = (preset) => {
    const matchedProd = preset.matchedProd || null;
    const qty = preset.qty;
    const unitPrice = preset.unitPrice;
    const subtotalAmount = preset.computedAmount;
    const resolvedCategory = matchedProd
      ? resolveCategoryForProduct(matchedProd)
      : preset.category;
    const paymentMethod = preset.paymentMethod || 'Tunai';
    const paymentAccountId =
      paymentMethod === 'Transfer'
        ? preset.paymentAccountId || formData.paymentAccountId || 'ACC-BCA-8821'
        : null;

    const autoDef = hasAutoDiscount
      ? computeAutoDefaultDiscount(subtotalAmount)
      : { discountAmount: 0, discountLabel: '', percentText: '' };
    const finalTotalAmount = Math.max(0, subtotalAmount - autoDef.discountAmount);

    setResetArmed(false);
    setDiscountTouchedManually(false);
    setDiscountModeOverride(null);
    setDiscountPercentInput(autoDef.percentText);
    setDiscountPanelOpen(autoDef.discountAmount > 0);
    if (resetArmTimerRef.current) {
      window.clearTimeout(resetArmTimerRef.current);
      resetArmTimerRef.current = null;
    }

    onChangeFormData({
      category: resolvedCategory,
      menuItemId: matchedProd?.id || null,
      productName: preset.productName,
      qty,
      unitPrice,
      subtotalAmount,
      discountAmount: autoDef.discountAmount,
      discountLabel: autoDef.discountLabel,
      channel: preset.channel || 'Toko Fisik',
      amount: finalTotalAmount,
      description: `Penjualan ${qty} pcs ${preset.productName}`,
      paymentMethod,
      paymentAccountId,
      paymentStatus: 'Lunas',
      menuItems: [
        {
          productId: matchedProd?.id || null,
          productName: preset.productName,
          quantity: qty,
          unitPrice,
          discountAmount: autoDef.discountAmount,
        },
      ],
    });
    setErrors({});
    if (submitError) onClearSubmitError();
  };

  const isExpenseFlow = formData.type === 'expense';
  const showCatalogPicker = formData.type === 'income';
  const hasResettableData = Boolean(
    Number(formData.amount) > 0 ||
      formData.productName ||
      formData.sellerId ||
      String(formData.sellerName || '').trim() ||
      String(formData.description || '').trim() ||
      String(formData.receiptNumber || '').trim() ||
      String(formData.customerName || '').trim() ||
      String(formData.notes || '').trim(),
  );

  const hasValidAmount =
    Number.isInteger(Number(syncedFinalAmount)) &&
    (Number(syncedFinalAmount) > 0 ||
      (formData.type === 'income' &&
        currentDiscount > 0 &&
        grossSubtotal > 0 &&
        Number(syncedFinalAmount) === 0));
  const hasSeller = Boolean(formData.sellerId || String(formData.sellerName || '').trim());
  const hasCategory = Boolean(formData.category);
  const hasDescription =
    isExpenseFlow || String(formData.description || '').trim().length >= 3;
  const needsBankAccount =
    formData.paymentMethod === 'Transfer' || formData.paymentMethod === 'non_cash';
  const hasPaymentValid =
    Boolean(formData.paymentMethod) &&
    (!needsBankAccount || Boolean(formData.paymentAccountId));
  const isFormReadyToSave =
    hasValidAmount &&
    (isExpenseFlow ? hasSeller : hasCategory) &&
    hasDescription &&
    hasPaymentValid &&
    !hasDiscountLimitError;

  const handleSafeResetClick = () => {
    if (isSubmitting) return;
    if (!hasResettableData) {
      setResetArmed(false);
      if (onResetDirect) {
        onResetDirect();
      } else {
        onRequestReset();
      }
      setManualReceiptOpen(false);
      setDiscountPanelOpen(false);
      setDiscountModeOverride(null);
      setDiscountPercentInput('');
      setDiscountTouchedManually(false);
      setDiscountTouchedManually(false);
      setErrors({});
      return;
    }

    if (!resetArmed) {
      setResetArmed(true);
      if (resetArmTimerRef.current) {
        window.clearTimeout(resetArmTimerRef.current);
      }
      resetArmTimerRef.current = window.setTimeout(() => {
        setResetArmed(false);
        resetArmTimerRef.current = null;
      }, 3500);
      return;
    }

    setResetArmed(false);
    if (resetArmTimerRef.current) {
      window.clearTimeout(resetArmTimerRef.current);
      resetArmTimerRef.current = null;
    }
    setManualReceiptOpen(false);
    setDiscountPanelOpen(false);
    setDiscountModeOverride(null);
    setDiscountPercentInput('');
    setDiscountTouchedManually(false);
    setErrors({});
    if (onResetDirect) {
      onResetDirect();
    } else {
      onRequestReset();
    }
  };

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
        {/* Top Row: Flow Type Pill + Automatic WIB Clock Indicator (or Pengeluaran Seller title when lifted to page header) */}
        {hideFlowHeader ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--tx-divider)] pb-3">
            <h2 className="text-base font-extrabold tracking-tight text-[var(--tx-text-primary)]">
              {formData.type === 'expense'
                ? isId
                  ? 'Pengeluaran Seller'
                  : 'Seller Expense'
                : isId
                  ? 'Catat Pemasukan'
                  : 'Record Store Income'}
            </h2>
            {formData.type !== 'expense' && (
              <span className="inline-flex items-center rounded-full border border-[var(--tx-success-border)] bg-[var(--tx-success-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--tx-success-text)]">
                {copy.cashInBadge}
              </span>
            )}
          </div>
        ) : (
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
        )}

        {/* Isi Cepat Row (Income mode only, directly below Pemasukan / Pengeluaran switch) */}
        {showCatalogPicker && resolvedIncomePresets.length > 0 && (
          <div
            aria-label={isId ? 'Isi Cepat Transaksi' : 'Quick Fill Presets'}
            className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--tx-border-soft)] bg-[var(--tx-surface-secondary)]/65 px-3 py-2"
          >
            <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-[var(--tx-text-secondary)]">
              <Zap
                className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                aria-hidden="true"
              />
              <span>{isId ? 'Isi Cepat:' : 'Quick Fill:'}</span>
            </span>

            {resolvedIncomePresets.map((preset) => {
              const isApplied =
                formData.type === 'income' &&
                String(formData.productName || '').toLowerCase() ===
                  String(preset.productName || '').toLowerCase() &&
                currentQty === preset.qty &&
                (formData.channel || 'Toko Fisik') === preset.channel &&
                formData.paymentMethod === preset.paymentMethod &&
                Number(formData.amount) === preset.computedAmount;

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleApplyIncomePreset(preset)}
                  aria-pressed={isApplied}
                  className={`btn-press inline-flex min-h-[32px] items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                    isApplied
                      ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary-accent)]/20'
                      : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-primary)] hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)]'
                  }`}
                >
                  <span>{preset.chipLabel}</span>
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                      isApplied
                        ? 'bg-[var(--tx-card-bg)] text-[var(--tx-primary-accent)]'
                        : 'bg-[var(--tx-surface-secondary)] text-[var(--tx-text-secondary)]'
                    }`}
                  >
                    {preset.shortPriceLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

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
        {isExpenseFlow ? (
          <div className="space-y-4">
            {/* 1. Pilih Seller (Wajib) + Tombol + Seller Baru */}
            <div className="rounded-2xl border border-[var(--tx-border-soft)] bg-[var(--tx-surface-secondary)] p-4 sm:p-5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label
                  htmlFor="transaction-seller-button"
                  className="text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  Seller *
                </label>
                {onCreateSeller && (
                  <button
                    type="button"
                    onClick={() => setAddSellerModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--tx-primary-light)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--tx-primary-accent)] transition-colors hover:bg-[var(--tx-primary)] hover:text-white"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                    <span>{isId ? 'Seller Baru' : 'New Seller'}</span>
                  </button>
                )}
              </div>

              <div ref={sellerDropdownRef} className="relative">
                <button
                  id="transaction-seller-button"
                  type="button"
                  onClick={() => setSellerMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={sellerMenuOpen}
                  aria-invalid={Boolean(errors.sellerId)}
                  className={`flex min-h-[46px] w-full items-center justify-between gap-2 rounded-xl border bg-[var(--tx-input-bg)] px-3.5 py-2 text-left text-xs font-semibold transition-colors hover:bg-[var(--tx-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] sm:text-[13px] ${
                    errors.sellerId
                      ? 'border-[var(--tx-danger-text)]'
                      : 'border-[var(--tx-border)]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <Truck
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[var(--tx-primary-accent)]"
                    />
                    <span
                      className={`truncate ${
                        selectedSeller || formData.sellerName
                          ? 'font-bold text-[var(--tx-text-primary)]'
                          : 'text-[var(--tx-text-muted)]'
                      }`}
                    >
                      {selectedSeller?.name ||
                        formData.sellerName ||
                        (isId ? 'Pilih seller...' : 'Select seller...')}
                    </span>
                    {selectedSeller?.phone && (
                      <span className="hidden truncate text-[11px] font-medium text-[var(--tx-text-muted)] sm:inline tabular-nums">
                        • {selectedSeller.phone}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 text-[var(--tx-text-muted)] transition-transform ${
                      sellerMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {errors.sellerId && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]">
                    {errors.sellerId}
                  </p>
                )}

                {sellerMenuOpen && (
                  <div className="anim-pop-in absolute left-0 right-0 top-[calc(100%+6px)] z-30 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-elevated)] p-2 shadow-xl">
                    <div className="relative mb-2">
                      <Search
                        className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--tx-text-muted)]"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={sellerSearch}
                        onChange={(e) => setSellerSearch(e.target.value)}
                        placeholder={
                          isId
                            ? 'Cari nama, WA, atau email...'
                            : 'Search name, WA, or email...'
                        }
                        className="h-9 w-full rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] pl-8 pr-2.5 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                        autoFocus
                      />
                    </div>

                    <ul
                      role="listbox"
                      aria-label={isId ? 'Daftar Seller' : 'Seller List'}
                      className="max-h-52 space-y-0.5 overflow-y-auto"
                    >
                      {filteredSellerOptions.length === 0 ? (
                        <li className="px-3 py-4 text-center text-xs text-[var(--tx-text-muted)]">
                          {activeSellers.length === 0
                            ? isId
                              ? 'Belum ada seller. Klik + Seller Baru.'
                              : 'No sellers yet. Click + New Seller.'
                            : isId
                              ? 'Seller tidak ditemukan.'
                              : 'No matching sellers.'}
                        </li>
                      ) : (
                        filteredSellerOptions.map((seller) => {
                          const isSelected = seller.id === formData.sellerId;
                          return (
                            <li key={seller.id} role="option" aria-selected={isSelected}>
                              <button
                                type="button"
                                onClick={() => {
                                  onChangeFormData({
                                    category: 'Pengeluaran Seller',
                                    sellerId: seller.id,
                                    sellerName: seller.name,
                                  });
                                  clearFieldError('sellerId');
                                  setSellerMenuOpen(false);
                                  setSellerSearch('');
                                }}
                                className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs transition-colors ${
                                  isSelected
                                    ? 'bg-[var(--tx-primary-light)] font-bold text-[var(--tx-primary-accent)]'
                                    : 'font-semibold text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]'
                                }`}
                              >
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate">{seller.name}</span>
                                  {(seller.phone || seller.notes) && (
                                    <span className="block truncate text-[10px] font-normal text-[var(--tx-text-muted)]">
                                      {[seller.phone, seller.notes]
                                        .filter(Boolean)
                                        .join(' • ')}
                                    </span>
                                  )}
                                </span>
                                {isSelected && (
                                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                )}
                              </button>
                            </li>
                          );
                        })
                      )}
                    </ul>
                  </div>
                )}
              </div>

              {/* 2. Nominal (Rp) + Quick Chips */}
              <div className="mt-4">
                <TransactionAmountInput
                  amount={syncedFinalAmount}
                  onChangeAmount={(nextAmount) => {
                    const safeNext = Math.max(0, Math.round(Number(nextAmount) || 0));
                    onChangeFormData({
                      amount: safeNext,
                      subtotalAmount: safeNext,
                    });
                    clearFieldError('amount');
                  }}
                  onClearAmount={() => {
                    onChangeFormData({
                      amount: 0,
                      subtotalAmount: 0,
                    });
                    clearFieldError('amount');
                  }}
                  flowType="expense"
                  error={errors.amount}
                  lang={lang}
                  copy={copy}
                />
              </div>
            </div>

            {/* 3. Metode Pembayaran (Tunai | Transfer | QRIS) + 4. Catatan (Opsional) */}
            <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
              <PaymentMethodSelector
                flowType="expense"
                channel={null}
                paymentMethod={formData.paymentMethod}
                paymentAccountId={formData.paymentAccountId}
                paymentStatus={formData.paymentStatus || 'Lunas'}
                paymentReference={formData.paymentReference || ''}
                onChangeMethod={(methodId) => {
                  onChangeFormData({
                    paymentMethod: methodId,
                    paymentAccountId:
                      methodId === 'Transfer'
                        ? formData.paymentAccountId || 'ACC-BCA-8821'
                        : null,
                    paymentStatus: 'Lunas',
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
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="transaction-notes-input"
                    className="text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'Catatan' : 'Notes'}
                  </label>
                  <span className="text-[11px] text-[var(--tx-text-muted)] tabular-nums">
                    {notesLength}/160
                  </span>
                </div>
                <textarea
                  ref={notesTextareaRef}
                  id="transaction-notes-input"
                  name="notes"
                  rows={3}
                  maxLength={160}
                  value={formData.notes}
                  onChange={(e) => {
                    onChangeFormData({
                      notes: e.target.value,
                      description: e.target.value,
                    });
                    clearFieldError('notes');
                    clearFieldError('description');
                  }}
                  placeholder={
                    isId
                      ? 'Barang yang dibeli atau nomor nota seller...'
                      : 'Purchased items or seller receipt...'
                  }
                  className="w-full resize-none rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] p-3 text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:border-[var(--tx-primary-accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* 5. Bottom Action Row: Reset + Simpan Pengeluaran */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--tx-divider)] pt-4">
              <button
                type="button"
                onClick={handleSafeResetClick}
                disabled={isSubmitting}
                aria-label={resetArmed ? (isId ? 'Yakin reset?' : 'Confirm reset?') : 'Reset'}
                className={`btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-50 ${
                  resetArmed
                    ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                    : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)] hover:border-[var(--tx-danger-border)] hover:bg-[var(--tx-danger-bg)]/60 hover:text-[var(--tx-danger-text)]'
                }`}
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {resetArmed ? (isId ? 'Yakin reset?' : 'Confirm?') : 'Reset'}
                </span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isSubmitting || !isFormReadyToSave}
                  className="btn-press inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[var(--app-danger-solid)] px-5 py-2 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[var(--app-danger-solid-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{copy.savingBtn}</span>
                    </>
                  ) : (
                    <span>{copy.saveExpenseBtn}</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSubmitWithMode(true)}
                  disabled={isSubmitting || !isFormReadyToSave}
                  aria-label={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
                  title={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
                  className="btn-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {isId ? 'Cetak' : 'Print'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
        <>
        {/* Warm Recessed Box: Pilih Produk (Income) + Nominal + Kategori */}
        <div className="space-y-4 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] p-4 sm:p-5">
          {/* Pilih Produk dari Database (Income only) */}
          {showCatalogPicker && (
            <div className="space-y-3 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-3.5 sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold text-[var(--tx-text-primary)]">
                    {isId ? 'Pilih Produk' : 'Select Product'}
                  </span>
                  <p className="text-[11px] text-[var(--tx-text-secondary)]">
                    {isId
                      ? 'Klik produk untuk otomatis menghitung kategori, nominal & deskripsi'
                      : 'Click a product to auto-fill category, amount & description'}
                  </p>
                </div>
                {selectedCatalogProduct && (
                  <span className="rounded-full bg-[var(--tx-primary-light)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--tx-primary-accent)] tabular-nums">
                    {selectedCatalogProduct.name} •{' '}
                    {formatRupiah(selectedCatalogProduct.sellingPrice, true)}
                  </span>
                )}
              </div>

              {activeCatalogMenus.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[var(--tx-border)] px-3 py-3 text-xs text-[var(--tx-text-muted)]">
                  {isId
                    ? 'Memuat daftar produk aktif dari database...'
                    : 'Loading active menu products from database...'}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                  {activeCatalogMenus.map((prod) => {
                    const isSelected = selectedCatalogProduct?.id === prod.id;
                    const availableStock = Math.max(
                      0,
                      Number(prod.stock ?? prod.stockQty ?? 0) || 0,
                    );
                    const minStockLimit = Math.max(0, Number(prod.minStock ?? 10) || 0);
                    const stockTone =
                      availableStock <= 0
                        ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                        : availableStock <= minStockLimit
                          ? 'border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]'
                          : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]';
                    const stockText =
                      availableStock <= 0
                        ? isId
                          ? 'Habis'
                          : 'Out'
                        : availableStock <= minStockLimit
                          ? isId
                            ? `Sisa ${availableStock}`
                            : `${availableStock} left`
                          : isId
                            ? `Stok: ${availableStock}`
                            : `Stock: ${availableStock}`;

                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => handleProductCardSelect(prod)}
                        aria-pressed={isSelected}
                        className={`flex flex-col items-start justify-between rounded-xl border p-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                          isSelected
                            ? 'border-[var(--tx-primary-accent)] bg-[var(--tx-primary-light)] ring-1 ring-[var(--tx-primary-accent)]/30 shadow-2xs'
                            : 'border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] hover:border-[var(--tx-border-hover)] hover:bg-[var(--tx-input-bg)]'
                        }`}
                      >
                        <div className="w-full">
                          <p className="truncate text-xs font-extrabold text-[var(--tx-text-primary)]">
                            {prod.name}
                          </p>
                          <p className="mt-0.5 text-[11px] font-bold text-[var(--tx-primary-accent)] tabular-nums">
                            {formatRupiah(prod.sellingPrice, true)}
                          </p>
                        </div>
                        <span
                          className={`mt-1.5 inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${stockTone}`}
                        >
                          {stockText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Qty & Progressive Disclosure Discount Trigger */}
              <div className="flex flex-wrap items-end justify-between gap-3 border-t border-[var(--tx-divider)] pt-3">
                <div className="w-full sm:w-52">
                  <label
                    htmlFor="catalog-qty-input"
                    className="mb-1 block text-[11px] font-bold text-[var(--tx-text-secondary)]"
                  >
                    {isId ? 'Jumlah (Qty)' : 'Quantity'}
                  </label>
                  <div className="flex h-10 items-center justify-between rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-1.5">
                    <button
                      type="button"
                      onClick={() => handleCatalogQtyStep(-1)}
                      aria-label={isId ? 'Kurangi jumlah' : 'Decrease qty'}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--tx-text-secondary)] hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)]"
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <input
                      id="catalog-qty-input"
                      type="text"
                      inputMode="numeric"
                      value={currentQty}
                      onChange={(e) => handleCatalogQtyInput(e.target.value)}
                      className="w-16 bg-transparent text-center text-sm font-extrabold text-[var(--tx-text-primary)] focus:outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => handleCatalogQtyStep(1)}
                      aria-label={isId ? 'Tambah jumlah' : 'Increase qty'}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--tx-text-secondary)] hover:bg-[var(--tx-surface-secondary)] hover:text-[var(--tx-text-primary)]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {canUseDiscount &&
                  canManualEditDiscount &&
                  !discountPanelOpen &&
                  currentDiscount === 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDiscountPanelOpen(true);
                        if (hasAutoDiscount && grossSubtotal > 0) {
                          const autoDef = computeAutoDefaultDiscount(grossSubtotal);
                          setDiscountModeOverride(null);
                          setDiscountPercentInput(autoDef.percentText);
                          setDiscountTouchedManually(false);
                          applyManualDiscountAmount(
                            autoDef.discountAmount,
                            autoDef.discountLabel,
                          );
                        }
                      }}
                      className="btn-press inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-dashed border-[var(--tx-primary-border)] bg-[var(--tx-primary-subtle)] px-3.5 py-2 text-xs font-bold text-[var(--tx-primary-accent)] transition-colors hover:bg-[var(--tx-primary-light)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                    >
                      <Percent className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? '+ Tambah Diskon' : '+ Add Discount'}</span>
                    </button>
                  )}
              </div>

              {selectedCatalogProduct &&
                Number(currentQty || 0) >
                  Math.max(
                    0,
                    Number(
                      selectedCatalogProduct.stock ??
                        selectedCatalogProduct.stockQty ??
                        0,
                    ) || 0,
                  ) && (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 rounded-xl border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] px-3 py-2 text-[11px] font-semibold text-[var(--app-warning-text)]"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {isId
                        ? `Qty melebihi sisa stok tercatat (${Math.max(0, Number(selectedCatalogProduct.stock ?? selectedCatalogProduct.stockQty ?? 0) || 0)} ${selectedCatalogProduct.unit || 'pcs'})`
                        : `Qty exceeds recorded stock (${Math.max(0, Number(selectedCatalogProduct.stock ?? selectedCatalogProduct.stockQty ?? 0) || 0)} ${selectedCatalogProduct.unit || 'pcs'})`}
                    </span>
                  </p>
                )}

              {/* Compact Progressive-Disclosure Discount Panel (Income only when permitted) */}
              {canUseDiscount &&
                (discountPanelOpen || currentDiscount > 0) && (
                  <div className="ai-popover-in space-y-3 rounded-2xl border border-[var(--tx-primary-border)]/75 bg-[var(--tx-surface-secondary)]/85 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[var(--tx-text-primary)]">
                        <Percent
                          className="h-3.5 w-3.5 text-[var(--tx-primary-accent)]"
                          aria-hidden="true"
                        />
                        <span>{isId ? 'Diskon Transaksi' : 'Transaction Discount'}</span>
                      </span>

                      {canManualEditDiscount ? (
                        <button
                          type="button"
                          onClick={handleClearDiscount}
                          className="text-[11px] font-bold text-[var(--tx-danger-text)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                        >
                          {isId ? 'Hapus Diskon' : 'Remove Discount'}
                        </button>
                      ) : (
                        <span className="rounded-lg border border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] px-2 py-0.5 text-[10px] font-bold text-[var(--tx-primary-accent)]">
                          {isId ? 'Otomatis' : 'Auto'}
                        </span>
                      )}
                    </div>

                    {/* Manual Discount Input (Rp / % switch) or Read-Only Auto Notice */}
                    {canManualEditDiscount ? (
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="flex h-10 shrink-0 items-center rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] p-1">
                            {[
                              { id: 'fixed', label: 'Rp' },
                              { id: 'percent', label: '%' },
                            ].map((modeOpt) => {
                              const active = discountInputType === modeOpt.id;
                              return (
                                <button
                                  key={modeOpt.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => {
                                    setDiscountModeOverride(modeOpt.id);
                                    if (modeOpt.id === 'percent') {
                                      const approxPct =
                                        grossSubtotal > 0 && currentDiscount > 0
                                          ? Math.round(
                                              ((currentDiscount / grossSubtotal) *
                                                100) *
                                                100,
                                            ) / 100
                                          : 0;
                                      setDiscountPercentInput(
                                        approxPct > 0 ? String(approxPct) : '',
                                      );
                                      if (approxPct > 0) {
                                        const recomputed = Math.round(
                                          (grossSubtotal * approxPct) / 100,
                                        );
                                        applyManualDiscountAmount(
                                          recomputed,
                                          buildDiscountLabel('percent', {
                                            percentValue: approxPct,
                                            isId,
                                          }),
                                        );
                                      }
                                    } else {
                                      setDiscountPercentInput('');
                                      if (currentDiscount > 0) {
                                        applyManualDiscountAmount(
                                          currentDiscount,
                                          buildDiscountLabel('fixed', {
                                            fixedAmount: currentDiscount,
                                            isId,
                                          }),
                                        );
                                      }
                                    }
                                  }}
                                  className={`h-full rounded-lg px-2.5 text-xs font-bold transition-colors ${
                                    active
                                      ? 'bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                                      : 'text-[var(--tx-text-muted)] hover:text-[var(--tx-text-primary)]'
                                  }`}
                                >
                                  {modeOpt.label}
                                </button>
                              );
                            })}
                          </div>

                          <div
                            className={`flex h-10 min-w-[140px] flex-1 items-center gap-2 rounded-xl border bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)] ${
                              hasDiscountLimitError
                                ? 'border-[var(--tx-danger-text)]'
                                : 'border-[var(--tx-border)]'
                            }`}
                          >
                            {discountInputType === 'fixed' && (
                              <span className="text-xs font-bold text-[var(--tx-text-secondary)]">
                                Rp
                              </span>
                            )}
                            <input
                              id="catalog-discount-input"
                              type="text"
                              inputMode="decimal"
                              aria-label={
                                isId ? 'Input diskon manual' : 'Manual discount input'
                              }
                              value={
                                discountInputType === 'percent'
                                  ? discountPercentInput
                                  : currentDiscount > 0
                                    ? formatThousandDots(currentDiscount)
                                    : ''
                              }
                              onChange={(e) =>
                                discountInputType === 'percent'
                                  ? handleManualDiscountPercentChange(e.target.value)
                                  : handleManualDiscountFixedChange(e.target.value)
                              }
                              placeholder={
                                discountInputType === 'percent'
                                  ? isCashierRole
                                    ? `0 - ${maxCashierPercent}`
                                    : '0 - 100'
                                  : '0'
                              }
                              className="w-full min-w-0 bg-transparent text-xs font-bold text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                            />
                            {discountInputType === 'percent' && (
                              <span className="text-xs font-bold text-[var(--tx-text-secondary)]">
                                %
                              </span>
                            )}
                          </div>
                        </div>

                        {isCashierRole && (
                          <p className="text-[11px] font-medium text-[var(--tx-text-secondary)]">
                            {isId
                              ? `Maksimal diskon Kasir: ${maxCashierPercent}%`
                              : `Max Cashier discount: ${maxCashierPercent}%`}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)]/80 px-3 py-2 text-[11px] font-medium text-[var(--tx-text-secondary)]">
                        {isId
                          ? 'Mengikuti diskon otomatis dari pengaturan toko (edit manual kasir dimatikan).'
                          : 'Following automatic discount from store settings (cashier manual edit disabled).'}
                      </p>
                    )}

                    {/* 3. Real-Time Discount Calculation Breakdown */}
                    <div className="space-y-1 rounded-xl border border-[var(--tx-border-soft)] bg-[var(--tx-card-bg)] px-3 py-2 text-[11px] tabular-nums">
                      <div className="flex items-center justify-between text-[var(--tx-text-secondary)]">
                        <span>
                          {isId ? 'Subtotal' : 'Subtotal'}
                          {selectedCatalogProduct
                            ? ` (${currentQty} × ${formatRupiah(selectedCatalogProduct.sellingPrice, true)})`
                            : ''}
                        </span>
                        <span className="font-semibold">
                          {formatRupiah(grossSubtotal, true)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[var(--tx-primary-accent)]">
                        <span>
                          {isId ? 'Diskon' : 'Discount'}
                          {formData.discountLabel
                            ? ` (${formData.discountLabel})`
                            : effectiveDiscountPercent > 0
                              ? ` (${effectiveDiscountPercent}%)`
                              : ''}
                        </span>
                        <span className="font-bold">
                          -{formatRupiah(currentDiscount, true)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-[var(--tx-divider)] pt-1 text-xs font-extrabold text-[var(--tx-text-primary)]">
                        <span>{isId ? 'Total Bayar Akhir' : 'Final Total'}</span>
                        <span>{formatRupiah(syncedFinalAmount, true)}</span>
                      </div>
                    </div>

                    {/* 4. Cashier Limit Inline Warning */}
                    {hasDiscountLimitError && (
                      <p
                        role="alert"
                        className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tx-danger-text)]"
                      >
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>{discountLimitWarning}</span>
                      </p>
                    )}
                  </div>
                )}
            </div>
          )}

          <TransactionAmountInput
            amount={syncedFinalAmount}
            onChangeAmount={(nextAmount) => {
              const safeNext = Math.max(0, Math.round(Number(nextAmount) || 0));
              onChangeFormData({
                menuItemId: null,
                productName: '',
                unitPrice: null,
                menuItems: [],
                amount: safeNext,
                subtotalAmount: safeNext + currentDiscount,
              });
              clearFieldError('amount');
            }}
            onClearAmount={() => {
              setDiscountPercentInput('');
              setDiscountModeOverride(null);
              setDiscountPanelOpen(false);
              setDiscountTouchedManually(false);
              onChangeFormData({
                menuItemId: null,
                productName: '',
                unitPrice: null,
                menuItems: [],
                amount: 0,
                subtotalAmount: 0,
                discountAmount: 0,
                discountLabel: '',
              });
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
            {/* Channel Penjualan (Income only) */}
            {showCatalogPicker && (
              <div>
                <span
                  id="sales-channel-group-label"
                  className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  {isId ? 'Channel Penjualan' : 'Sales Channel'}
                </span>
                <div
                  role="radiogroup"
                  aria-labelledby="sales-channel-group-label"
                  className="grid grid-cols-3 gap-2"
                >
                  {SALES_CHANNELS.map((ch) => {
                    const active = (formData.channel || 'Toko Fisik') === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => handleChannelChange(ch.id)}
                        className={`min-h-[44px] rounded-xl border px-2.5 py-2 text-center text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] ${
                          active
                            ? 'border-[var(--tx-primary-border)] bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)] ring-1 ring-[var(--tx-primary-accent)]/25'
                            : 'border-[var(--tx-border)] bg-[var(--tx-input-bg)] text-[var(--tx-text-primary)] hover:bg-[var(--tx-card-bg)]'
                        }`}
                      >
                        {isId ? ch.labelId : ch.labelEn}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Kategori Transaksi: Penjualan disatukan ke 'Penjualan Produk', Pengeluaran pakai dropdown */}
            {formData.type === 'income' ? (
              <div>
                <span className="mb-1.5 block text-xs font-bold text-[var(--tx-text-secondary)]">
                  {copy.categoryLabel}
                </span>
                <div className="flex min-h-[44px] w-full items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)] px-3 py-2 text-xs font-bold text-[var(--tx-text-primary)] sm:text-[13px]">
                  <SelectedCategoryIcon
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-[var(--tx-primary-accent)]"
                  />
                  <span>{isId ? 'Penjualan Produk' : 'Product Sales'}</span>
                </div>
              </div>
            ) : (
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
                        const CatIcon =
                          CATEGORY_ICON_REGISTRY[
                            getCategoryIconKey(cat, formData.type)
                          ] || CATEGORY_ICON_REGISTRY.ShoppingBag;
                        const isSelected = cat.id === formData.category;
                        return (
                          <li
                            key={cat.id}
                            role="option"
                            aria-selected={isSelected}
                          >
                            <button
                              type="button"
                              onClick={() => handleCategorySelect(cat)}
                              className={`flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-left text-xs font-semibold transition-colors ${
                                isSelected
                                  ? 'bg-[var(--tx-primary-light)] text-[var(--tx-primary-accent)]'
                                  : 'text-[var(--tx-text-primary)] hover:bg-[var(--tx-surface-secondary)]'
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <CatIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
            )}
          </div>
        </div>

        {/* Middle 2-Column Row: Payment Method + Description */}
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2">
          <PaymentMethodSelector
            flowType={formData.type}
            channel={formData.channel || 'Toko Fisik'}
            paymentMethod={formData.paymentMethod}
            paymentAccountId={formData.paymentAccountId}
            paymentStatus={formData.paymentStatus || 'Lunas'}
            paymentReference={formData.paymentReference || ''}
            onChangeMethod={(methodId) => {
              onChangeFormData({
                paymentMethod: methodId,
                paymentAccountId:
                  methodId === 'Transfer'
                    ? formData.paymentAccountId || 'ACC-BCA-8821'
                    : null,
                paymentStatus:
                  methodId !== 'Tunai'
                    ? formData.paymentStatus || 'Lunas'
                    : 'Lunas',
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

        {/* Collapsible Optional Section: Nota & Pelanggan (Collapsed by default) */}
        {optionalDetailsOpen && (
          <div className="ai-popover-in space-y-3.5 rounded-2xl border border-[var(--tx-border)] bg-[var(--tx-surface-secondary)]/70 p-4">
            {/* Auto Receipt Number Info Bar + Optional Manual Override */}
            {!manualReceiptOpen && !formData.receiptNumber && !errors.receiptNumber ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--tx-border-soft)] bg-[var(--tx-card-bg)]/80 px-3 py-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-medium text-[var(--tx-text-muted)]">
                  <Hash className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isId
                      ? 'Nomor nota dibuat otomatis saat disimpan'
                      : 'Receipt number is auto-generated on save'}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setManualReceiptOpen(true);
                    window.requestAnimationFrame(() => {
                      receiptInputRef.current?.focus();
                    });
                  }}
                  className="font-semibold text-[var(--tx-primary-accent)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)]"
                >
                  {isId ? 'Isi manual?' : 'Enter manually?'}
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="transaction-receipt-input"
                    className="text-xs font-bold text-[var(--tx-text-secondary)]"
                  >
                    {formData.type === 'expense'
                      ? copy.receiptLabelExpense
                      : copy.receiptLabelIncome}{' '}
                    <span className="font-medium text-[var(--tx-text-muted)]">
                      {copy.optionalLabel}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setManualReceiptOpen(false);
                      onChangeFormData({ receiptNumber: '' });
                      clearFieldError('receiptNumber');
                    }}
                    className="text-[11px] font-semibold text-[var(--tx-primary-accent)] hover:underline"
                  >
                    {isId ? 'Gunakan otomatis' : 'Use automatic'}
                  </button>
                </div>
                <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-[var(--tx-text-muted)]" aria-hidden="true" />
                  <input
                    ref={receiptInputRef}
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
                    className="w-full min-w-0 bg-transparent text-xs text-[var(--tx-text-primary)] placeholder:text-[var(--tx-text-muted)] focus:outline-none tabular-nums"
                  />
                </div>
                {errors.receiptNumber && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-[var(--tx-danger-text)]">
                    {errors.receiptNumber}
                  </p>
                )}
              </div>
            )}

            {/* 2 Clean Optional Fields: Pelanggan & Catatan Tambahan */}
            <div>
              <label
                htmlFor="transaction-customer-input"
                className="mb-1 block text-xs font-bold text-[var(--tx-text-secondary)]"
              >
                {formData.type === 'expense'
                  ? copy.customerLabelExpense
                  : copy.customerLabelIncome}{' '}
                <span className="font-medium text-[var(--tx-text-muted)]">
                  {copy.optionalLabel}
                </span>
              </label>
              <div className="flex h-10 items-center gap-2 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-input-bg)] px-3 focus-within:border-[var(--tx-primary-accent)]">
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

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label
                  htmlFor="transaction-notes-input"
                  className="text-xs font-bold text-[var(--tx-text-secondary)]"
                >
                  {copy.notesLabel}{' '}
                  <span className="font-medium text-[var(--tx-text-muted)]">
                    {copy.optionalLabel}
                  </span>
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
          <div className="flex flex-wrap items-center gap-3">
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

            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--tx-divider)] sm:block"
            />

            <button
              type="button"
              onClick={handleSafeResetClick}
              disabled={isSubmitting}
              aria-label={resetArmed ? (isId ? 'Yakin reset?' : 'Confirm reset?') : 'Reset'}
              title={
                resetArmed
                  ? isId
                    ? 'Klik sekali lagi untuk mengosongkan formulir'
                    : 'Click again to clear the form'
                  : copy.resetFormBtn
              }
              className={`btn-press inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:opacity-50 ${
                resetArmed
                  ? 'border-[var(--tx-danger-border)] bg-[var(--tx-danger-bg)] text-[var(--tx-danger-text)]'
                  : 'border-[var(--tx-border)] bg-[var(--tx-card-bg)] text-[var(--tx-text-secondary)] hover:border-[var(--tx-danger-border)] hover:bg-[var(--tx-danger-bg)]/60 hover:text-[var(--tx-danger-text)]'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {resetArmed ? (isId ? 'Yakin reset?' : 'Confirm?') : 'Reset'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              disabled={isSubmitting || !isFormReadyToSave}
              className={`btn-press inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-5 py-2 text-xs font-bold text-white shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm ${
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
              onClick={() => void handleSubmitWithMode(true)}
              disabled={isSubmitting || !isFormReadyToSave}
              aria-label={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
              title={isId ? 'Simpan & Cetak Struk' : 'Save & Print Receipt'}
              className="btn-press inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[var(--tx-border)] bg-[var(--tx-card-bg)] px-3.5 py-2 text-xs font-bold text-[var(--tx-text-primary)] transition-colors hover:border-[var(--tx-primary-border)] hover:bg-[var(--tx-primary-subtle)] hover:text-[var(--tx-primary-accent)] focus-visible:outline-2 focus-visible:outline-[var(--tx-primary-accent)] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">
                {isId ? 'Cetak' : 'Print'}
              </span>
            </button>
          </div>
        </div>
        </>
        )}
        </div>
      </div>

      {onCreateSeller && (
        <SellerFormModal
          open={addSellerModalOpen}
          seller={null}
          onSubmit={async (sellerPayload) => {
            const created = await onCreateSeller(sellerPayload, lang);
            if (created) {
              onChangeFormData({
                category: 'Pengeluaran Seller',
                sellerId: created.id,
                sellerName: created.name,
              });
              clearFieldError('sellerId');
            }
            return created;
          }}
          onClose={() => setAddSellerModalOpen(false)}
          lang={lang}
        />
      )}
    </form>
  );
}
