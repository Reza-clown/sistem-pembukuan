import {
  Building2,
  Coffee,
  FileText,
  Package,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Store,
  Tag,
  Truck,
  Users,
  Wheat,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BrowniesIcon,
  EggrollIcon,
  KecimpringIcon,
  OpakIcon,
  StikIcon,
} from '../components/icons/ProductCategoryIcons';

const PRODUCT_ICON_MATCHERS = [
  { keyword: 'brownies', icon: BrowniesIcon, key: 'BrowniesIcon' },
  { keyword: 'eggroll', icon: EggrollIcon, key: 'EggrollIcon' },
  { keyword: 'kecimpring', icon: KecimpringIcon, key: 'KecimpringIcon' },
  { keyword: 'opak', icon: OpakIcon, key: 'OpakIcon' },
  { keyword: 'stik', icon: StikIcon, key: 'StikIcon' },
];

const EXPENSE_ICON_MATCHERS = [
  { keywords: ['bahan baku', 'bahan', 'raw material', 'tepung'], key: 'Wheat' },
  { keywords: ['kemasan', 'packaging', 'packing'], key: 'Package' },
  { keywords: ['upah', 'gaji', 'karyawan', 'employee', 'wage'], key: 'Users' },
  { keywords: ['listrik', 'gas', 'utilitas', 'electric'], key: 'Zap' },
  { keywords: ['operasional', 'sewa', 'toko', 'outlet'], key: 'Store' },
  { keywords: ['ongkir', 'platform', 'kirim', 'shipping', 'transport'], key: 'Truck' },
  { keywords: ['lain-lain', 'lainnya', 'misc', 'miscellaneous', 'struk'], key: 'Receipt' },
];

export const CATEGORY_ICON_REGISTRY = {
  BrowniesIcon,
  EggrollIcon,
  KecimpringIcon,
  OpakIcon,
  StikIcon,
  Wheat,
  Package,
  Users,
  Zap,
  Store,
  Truck,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Coffee,
  Building2,
  Wrench,
  FileText,
  Tag,
};

function resolveCategorySearchText(categoryOrName) {
  if (!categoryOrName) return '';
  if (typeof categoryOrName === 'string') {
    return categoryOrName.trim().toLowerCase();
  }
  return [
    categoryOrName.id,
    categoryOrName.labelId,
    categoryOrName.labelEn,
    categoryOrName.badgeId,
    categoryOrName.badgeEn,
    categoryOrName.productName,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function inferCategoryType(categoryOrName, explicitType) {
  if (explicitType === 'income' || explicitType === 'expense') {
    return explicitType;
  }
  if (categoryOrName && typeof categoryOrName === 'object') {
    if (categoryOrName.type === 'income' || categoryOrName.type === 'expense') {
      return categoryOrName.type;
    }
    if (categoryOrName.group === 'menu') {
      return 'income';
    }
  }
  const text = resolveCategorySearchText(categoryOrName);
  if (text.includes('penjualan') || text.includes('sales')) {
    return 'income';
  }
  if (EXPENSE_ICON_MATCHERS.some((rule) => rule.keywords.some((kw) => text.includes(kw)))) {
    return 'expense';
  }
  return 'income';
}

/**
 * Mengembalikan kunci ikon kategori transaksi secara konsisten
 * berdasarkan pencocokan nama kategori (case-insensitive, bukan urutan index).
 */
export function getCategoryIconKey(categoryOrName, explicitType = null) {
  const text = resolveCategorySearchText(categoryOrName);
  const resolvedType = inferCategoryType(categoryOrName, explicitType);

  if (resolvedType === 'expense') {
    for (const rule of EXPENSE_ICON_MATCHERS) {
      if (rule.keywords.some((kw) => text.includes(kw))) {
        return rule.key;
      }
    }
    const rawIconKey =
      typeof categoryOrName === 'object' ? categoryOrName?.icon : null;
    if (rawIconKey && CATEGORY_ICON_REGISTRY[rawIconKey]) {
      return rawIconKey;
    }
    return 'Tag';
  }

  for (const matcher of PRODUCT_ICON_MATCHERS) {
    if (text.includes(matcher.keyword)) {
      return matcher.key;
    }
  }

  const rawIconKey =
    typeof categoryOrName === 'object' ? categoryOrName?.icon : null;
  if (
    rawIconKey &&
    CATEGORY_ICON_REGISTRY[rawIconKey] &&
    !['UtensilsCrossed', 'Box', 'Store', 'Coins', 'Tag'].includes(rawIconKey)
  ) {
    return rawIconKey;
  }

  return 'ShoppingBag';
}

export function getCategoryIcon(categoryOrName, explicitType = null) {
  return CATEGORY_ICON_REGISTRY[getCategoryIconKey(categoryOrName, explicitType)] || ShoppingBag;
}

export function getCategoryIconName(categoryOrName, explicitType = 'income') {
  return getCategoryIconKey(categoryOrName, explicitType);
}
