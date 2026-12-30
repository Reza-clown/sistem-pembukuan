import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  Loader2,
  Pencil,
  Plus,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { translateErrorMessage } from '../../lib/supabaseClient';
import {
  createInventoryCategory,
  deleteInventoryCategory,
  getAllInventoryCategories,
  getInventoryCategoryUsageCount,
  updateInventoryCategory,
} from '../../services/inventoryService';
import {
  createTransactionCategory,
  deleteTransactionCategory,
  getAllTransactionCategories,
  getTransactionCategoryUsageCount,
  updateTransactionCategory,
} from '../../services/transactionService';
import { getCategoryIcon } from '../../utils/categoryIcons';
import InventoryModalShell from '../inventory/InventoryModalShell';

const INVENTORY_GROUPS = [
  { id: 'menu', labelId: 'Produk / Menu', labelEn: 'Products / Menu' },
  { id: 'raw_material', labelId: 'Bahan Baku', labelEn: 'Raw Materials' },
  { id: 'packaging', labelId: 'Kemasan', labelEn: 'Packaging' },
];

const TRANSACTION_GROUPS = [
  { id: 'income', labelId: 'Pemasukan', labelEn: 'Income' },
  { id: 'expense', labelId: 'Pengeluaran', labelEn: 'Expense' },
];

export default function ManageCategoriesModal({
  isOpen,
  onClose,
  initialDomain = 'inventory',
  initialGroup = 'menu',
  onCategoriesChanged,
  lang = 'ID',
}) {
  if (!isOpen) return null;
  return (
    <ManageCategoriesModalContent
      key={`${initialDomain}:${initialGroup}`}
      onClose={onClose}
      initialDomain={initialDomain}
      initialGroup={initialGroup}
      onCategoriesChanged={onCategoriesChanged}
      lang={lang}
    />
  );
}

function ManageCategoriesModalContent({
  onClose,
  initialDomain = 'inventory',
  initialGroup = 'menu',
  onCategoriesChanged,
  lang = 'ID',
}) {
  const isId = lang === 'ID';
  const [domain, setDomain] = useState(initialDomain);
  const [activeGroup, setActiveGroup] = useState(initialGroup);
  const [version, setVersion] = useState(0);

  const [newLabelId, setNewLabelId] = useState('');
  const [newLabelEn, setNewLabelEn] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editLabelId, setEditLabelId] = useState('');
  const [editLabelEn, setEditLabelEn] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const [isBusy, setIsBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const groupTabs = domain === 'inventory' ? INVENTORY_GROUPS : TRANSACTION_GROUPS;

  const handleSwitchDomain = (nextDomain) => {
    setDomain(nextDomain);
    setActiveGroup(nextDomain === 'inventory' ? 'menu' : 'expense');
    setEditingId(null);
    setConfirmDeleteId(null);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSwitchGroup = (nextGroup) => {
    setActiveGroup(nextGroup);
    setEditingId(null);
    setConfirmDeleteId(null);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const categories = useMemo(() => {
    void version;
    if (domain === 'inventory') {
      return getAllInventoryCategories().filter((c) => c.group === activeGroup);
    }
    return getAllTransactionCategories(activeGroup);
  }, [domain, activeGroup, version]);

  const refreshAfterMutation = (message) => {
    setVersion((v) => v + 1);
    setSuccessMessage(message);
    setErrorMessage('');
    if (onCategoriesChanged) {
      onCategoriesChanged();
    }
  };

  const handleCreate = async (event) => {
    event.preventDefault();
    if (isBusy) return;
    const cleanId = newLabelId.trim();
    const cleanEn = newLabelEn.trim() || cleanId;
    if (!cleanId) {
      setErrorMessage(
        isId ? 'Nama kategori wajib diisi.' : 'Category name is required.',
      );
      return;
    }

    setIsBusy(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      if (domain === 'inventory') {
        await createInventoryCategory(activeGroup, cleanId, cleanEn);
      } else {
        await createTransactionCategory(activeGroup, cleanId, cleanEn);
      }
      setNewLabelId('');
      setNewLabelEn('');
      refreshAfterMutation(
        isId
          ? `Kategori "${cleanId}" berhasil ditambahkan.`
          : `Category "${cleanEn}" added.`,
      );
    } catch (err) {
      setErrorMessage(
        translateErrorMessage(err, {
          fallback: isId
            ? 'Gagal menambahkan kategori.'
            : 'Failed to add category.',
          context: 'Create Category',
        }),
      );
    } finally {
      setIsBusy(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditLabelId(cat.labelId || '');
    setEditLabelEn(cat.labelEn || cat.labelId || '');
    setConfirmDeleteId(null);
    setErrorMessage('');
    setSuccessMessage('');
  };

  const handleSaveEdit = async (catId) => {
    if (isBusy) return;
    const cleanId = editLabelId.trim();
    const cleanEn = editLabelEn.trim() || cleanId;
    if (!cleanId) {
      setErrorMessage(
        isId ? 'Nama kategori tidak boleh kosong.' : 'Category name cannot be empty.',
      );
      return;
    }

    setIsBusy(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      if (domain === 'inventory') {
        await updateInventoryCategory(catId, {
          group: activeGroup,
          labelId: cleanId,
          labelEn: cleanEn,
        });
      } else {
        await updateTransactionCategory(catId, {
          type: activeGroup,
          labelId: cleanId,
          labelEn: cleanEn,
        });
      }
      setEditingId(null);
      refreshAfterMutation(
        isId
          ? `Kategori "${cleanId}" berhasil diperbarui.`
          : `Category "${cleanEn}" updated.`,
      );
    } catch (err) {
      setErrorMessage(
        translateErrorMessage(err, {
          fallback: isId
            ? 'Gagal memperbarui kategori.'
            : 'Failed to update category.',
          context: 'Update Category',
        }),
      );
    } finally {
      setIsBusy(false);
    }
  };

  const handleDelete = async (cat) => {
    if (isBusy) return;
    setIsBusy(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      if (domain === 'inventory') {
        await deleteInventoryCategory(cat.id);
      } else {
        await deleteTransactionCategory(cat.id);
      }
      setConfirmDeleteId(null);
      refreshAfterMutation(
        isId
          ? `Kategori "${cat.labelId}" berhasil dihapus.`
          : `Category "${cat.labelEn || cat.labelId}" deleted.`,
      );
    } catch (err) {
      setConfirmDeleteId(null);
      setErrorMessage(
        translateErrorMessage(err, {
          fallback: isId
            ? 'Gagal menghapus kategori.'
            : 'Failed to delete category.',
          context: 'Delete Category',
        }),
      );
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <InventoryModalShell
      title={isId ? 'Kelola Kategori Kustom' : 'Manage Custom Categories'}
      subtitle={
        isId
          ? 'Tambah, ubah, atau hapus kategori sesuai kebutuhan bisnis Anda.'
          : 'Create, rename, or remove categories to match your business.'
      }
      maxWidthClass="max-w-2xl"
      onClose={isBusy ? () => {} : onClose}
      footer={
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="min-h-[40px] rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-50"
          >
            {isId ? 'Selesai' : 'Done'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Domain Switcher: Menu & Inventaris vs Transaksi */}
        <div
          role="tablist"
          aria-label={isId ? 'Jenis Kategori' : 'Category Domain'}
          className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-1"
        >
          {[
            {
              id: 'inventory',
              label: isId ? 'Menu & Inventaris' : 'Menu & Inventory',
            },
            {
              id: 'transaction',
              label: isId ? 'Transaksi Keuangan' : 'Transactions',
            },
          ].map((tab) => {
            const selected = domain === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => handleSwitchDomain(tab.id)}
                className={`min-h-[38px] rounded-lg px-3 text-xs font-bold transition-colors ${
                  selected
                    ? 'bg-[var(--app-primary)] text-white shadow-2xs'
                    : 'text-[var(--app-text-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Sub-Group Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {groupTabs.map((grp) => {
            const selected = activeGroup === grp.id;
            return (
              <button
                key={grp.id}
                type="button"
                onClick={() => handleSwitchGroup(grp.id)}
                className={`min-h-[34px] rounded-xl px-3 py-1.5 text-xs font-bold transition-colors ${
                  selected
                    ? 'border border-[var(--app-primary-border)] bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]'
                    : 'border border-[var(--app-border)] bg-[var(--app-card-bg)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]'
                }`}
              >
                {isId ? grp.labelId : grp.labelEn}
              </button>
            );
          })}
        </div>

        {/* Alerts */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] p-3 text-xs font-semibold text-[var(--app-danger-text)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}
        {successMessage && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-xs font-semibold text-[var(--app-success-text)]"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Create Category Form */}
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/60 p-3.5"
        >
          <p className="mb-2 text-xs font-extrabold text-[var(--app-text-primary)]">
            {isId ? 'Tambah Kategori Baru' : 'Add New Category'}
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="text"
              value={newLabelId}
              onChange={(e) => setNewLabelId(e.target.value)}
              disabled={isBusy}
              placeholder={
                isId
                  ? 'Nama kategori (Indonesia)*'
                  : 'Category name (Indonesian)*'
              }
              aria-label={isId ? 'Nama kategori (Indonesia)' : 'Category name (ID)'}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            <input
              type="text"
              value={newLabelEn}
              onChange={(e) => setNewLabelEn(e.target.value)}
              disabled={isBusy}
              placeholder={
                isId
                  ? 'Label English (opsional)'
                  : 'English label (optional)'
              }
              aria-label={isId ? 'Label bahasa Inggris' : 'English label'}
              className="h-10 rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-3 text-xs font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={isBusy || !newLabelId.trim()}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-4 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isId ? 'Tambah' : 'Add'}</span>
            </button>
          </div>
        </form>

        {/* Category List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
            <span>
              {isId ? 'Daftar Kategori' : 'Category List'} ({categories.length})
            </span>
          </div>

          {categories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--app-border)] p-6 text-center text-xs text-[var(--app-text-secondary)]">
              {isId
                ? 'Belum ada kategori di grup ini. Tambahkan kategori baru di atas.'
                : 'No categories in this group yet. Add one above.'}
            </div>
          ) : (
            <ul className="divide-y divide-[var(--app-border)] overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)]">
              {categories.map((cat) => {
                const isEditing = editingId === cat.id;
                const isConfirmingDelete = confirmDeleteId === cat.id;
                const usageCount =
                  domain === 'inventory'
                    ? getInventoryCategoryUsageCount(cat.id)
                    : getTransactionCategoryUsageCount(cat.id);
                const IconComp =
                  domain === 'transaction'
                    ? getCategoryIcon(cat, activeGroup)
                    : Tag;

                return (
                  <li
                    key={cat.id}
                    className="flex flex-col gap-2 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    {isEditing ? (
                      <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={editLabelId}
                          onChange={(e) => setEditLabelId(e.target.value)}
                          disabled={isBusy}
                          aria-label={isId ? 'Edit nama kategori' : 'Edit category name'}
                          className="h-9 flex-1 rounded-lg border border-[var(--app-primary-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editLabelEn}
                          onChange={(e) => setEditLabelEn(e.target.value)}
                          disabled={isBusy}
                          placeholder={isId ? 'Label English' : 'English label'}
                          aria-label={isId ? 'Edit label English' : 'Edit English label'}
                          className="h-9 flex-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 text-xs font-semibold text-[var(--app-text-primary)] focus:outline-none"
                        />
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleSaveEdit(cat.id)}
                            disabled={isBusy}
                            aria-label={isId ? 'Simpan perubahan' : 'Save changes'}
                            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--app-primary)] px-2.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{isId ? 'Simpan' : 'Save'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                            aria-label={isId ? 'Batal edit' : 'Cancel edit'}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex min-w-0 items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-primary-accent)]">
                            <IconComp className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-extrabold text-[var(--app-text-primary)]">
                              {isId ? cat.labelId : cat.labelEn || cat.labelId}
                            </p>
                            <p className="truncate text-[11px] text-[var(--app-text-muted)]">
                              {cat.labelEn && cat.labelEn !== cat.labelId
                                ? `${cat.labelId} / ${cat.labelEn}`
                                : cat.id}
                              {usageCount > 0 &&
                                ` • ${usageCount} ${isId ? 'dipakai' : 'in use'}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                          {isConfirmingDelete ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleDelete(cat)}
                                disabled={isBusy}
                                className="h-8 rounded-lg bg-[var(--app-danger)] px-2.5 text-[11px] font-bold text-white hover:opacity-90 disabled:opacity-50"
                              >
                                {isId ? 'Ya, Hapus' : 'Confirm'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                disabled={isBusy}
                                className="h-8 rounded-lg border border-[var(--app-border)] px-2.5 text-[11px] font-bold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-secondary)]"
                              >
                                {isId ? 'Batal' : 'Cancel'}
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => startEdit(cat)}
                                disabled={isBusy}
                                title={isId ? 'Ubah kategori' : 'Edit category'}
                                aria-label={
                                  isId
                                    ? `Ubah kategori ${cat.labelId}`
                                    : `Edit category ${cat.labelEn || cat.labelId}`
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-primary-light)] hover:text-[var(--app-primary-accent)] disabled:opacity-50"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(cat.id)}
                                disabled={isBusy}
                                title={isId ? 'Hapus kategori' : 'Delete category'}
                                aria-label={
                                  isId
                                    ? `Hapus kategori ${cat.labelId}`
                                    : `Delete category ${cat.labelEn || cat.labelId}`
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--app-border)] text-[var(--app-text-secondary)] transition-colors hover:border-[var(--app-danger-border)] hover:bg-[var(--app-danger-bg)] hover:text-[var(--app-danger-text)] disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </InventoryModalShell>
  );
}
