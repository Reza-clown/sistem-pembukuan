import React from 'react';
import {
  ArrowUpRight,
  BookMarked,
  Compass,
  Download,
  HardDrive,
  Keyboard,
} from 'lucide-react';
import {
  HELP_GLOSSARY,
  HELP_KEYBOARD_SHORTCUTS,
  HELP_MODULE_DIRECTORY,
} from '../../constants/helpCenterData';
import { SettingsSectionCard } from '../settings/SettingsPrimitives';

export default function HelpShortcutsSection({
  lang = 'ID',
  environment,
  onNavigateAction,
  onRunBackup,
}) {
  const isId = lang === 'ID';
  const env = environment || {};

  return (
    <div className="space-y-6">
      {/* 9-Module App Directory */}
      <SettingsSectionCard
        id="help-module-directory"
        icon={Compass}
        title={isId ? 'Direktori 9 Modul Pumpkinut Finance' : 'Pumpkinut Finance 9-Module Directory'}
        subtitle={
          isId
            ? 'Akses cepat ke seluruh halaman operasional pembukuan yang aktif di sistem ini.'
            : 'Direct shortcuts to every active bookkeeping and outlet management page.'
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {HELP_MODULE_DIRECTORY.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigateAction(mod.route)}
              className="flex min-h-[88px] flex-col items-start justify-between gap-2 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5 text-left transition-colors hover:border-[var(--app-primary-border)] hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-[var(--app-text-primary)]">
                  {isId ? mod.titleId : mod.titleEn}
                </span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--app-primary-accent)]"
                  aria-hidden="true"
                />
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? mod.descId : mod.descEn}
              </p>
            </button>
          ))}
        </div>
      </SettingsSectionCard>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Keyboard Shortcuts */}
        <div className="lg:col-span-5">
          <SettingsSectionCard
            id="help-keyboard-shortcuts"
            icon={Keyboard}
            title={isId ? 'Pintasan Keyboard Aktif' : 'Active Keyboard Shortcuts'}
            subtitle={
              isId
                ? 'Navigasi cepat tanpa mouse di Pusat Bantuan dan modal dialog.'
                : 'Keyboard navigation supported across the Help Center and modals.'
            }
          >
            <ul className="space-y-2.5">
              {HELP_KEYBOARD_SHORTCUTS.map((sc) => (
                <li
                  key={sc.keys}
                  className="flex flex-col gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3"
                >
                  <kbd className="inline-block w-fit rounded-lg border border-[var(--app-border)] bg-[var(--app-card-bg)] px-2.5 py-1 font-mono text-[11px] font-bold text-[var(--app-text-primary)] shadow-2xs">
                    {sc.keys}
                  </kbd>
                  <span className="text-xs leading-relaxed text-[var(--app-text-secondary)]">
                    {isId ? sc.actionId : sc.actionEn}
                  </span>
                </li>
              ))}
            </ul>
          </SettingsSectionCard>
        </div>

        {/* Live Environment & Storage Info */}
        <div className="lg:col-span-7">
          <SettingsSectionCard
            id="help-local-environment"
            icon={HardDrive}
            title={isId ? 'Informasi Lingkungan & Penyimpanan Lokal' : 'Local Environment & Storage Summary'}
            subtitle={
              isId
                ? 'Ringkasan data terukur dari sesi browser perangkat kasir saat ini.'
                : 'Measured local session metrics from the current cashier browser.'
            }
            rightAction={
              <button
                type="button"
                onClick={onRunBackup}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[var(--app-primary-hover)]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isId ? 'Ekspor Backup (.json)' : 'Export Backup (.json)'}</span>
              </button>
            }
          >
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
                <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Gerai Aktif' : 'Active Outlet'}
                </dt>
                <dd className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)]">
                  {env.outletName || 'Gerai Produksi Khas Cepu'} ({env.outletCode || 'CPU-01'})
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
                <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Mode Penyimpanan' : 'Storage Mode'}
                </dt>
                <dd className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)]">
                  {env.storageMode || '-'}
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
                <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Modul Tersimpan Lokal' : 'Stored Local Modules'}
                </dt>
                <dd className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)] tabular-nums">
                  {env.moduleCount ?? 0} {isId ? 'kunci data' : 'storage keys'} (
                  {env.storageKb ?? 0} KB)
                </dd>
              </div>
              <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
                <dt className="text-[11px] font-semibold text-[var(--app-text-muted)]">
                  {isId ? 'Tema & Bahasa Aktif' : 'Active Theme & Language'}
                </dt>
                <dd className="mt-1 text-xs font-extrabold text-[var(--app-text-primary)]">
                  {env.darkMode
                    ? isId
                      ? 'Mode Gelap'
                      : 'Dark Mode'
                    : isId
                      ? 'Mode Terang'
                      : 'Light Mode'}{' '}
                  | {env.lang || lang}
                </dd>
              </div>
            </dl>
          </SettingsSectionCard>
        </div>
      </div>

      {/* Culinary Bookkeeping Glossary */}
      <SettingsSectionCard
        id="help-glossary"
        icon={BookMarked}
        title={isId ? 'Kamus Istilah Pembukuan Kuliner' : 'Culinary Bookkeeping Glossary'}
        subtitle={
          isId
            ? 'Penjelasan istilah pajak, akuntansi kasir, dan pembayaran digital yang muncul di laporan Pumpkinut.'
            : 'Definitions of tax, cashier accounting, and digital payment terms used across Pumpkinut reports.'
        }
      >
        <dl className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {HELP_GLOSSARY.map((item) => (
            <div
              key={item.term}
              className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5"
            >
              <dt className="text-xs font-extrabold text-[var(--app-primary-accent)]">
                {item.term}:{' '}
                <span className="text-[var(--app-text-primary)]">
                  {isId ? item.titleId : item.titleEn}
                </span>
              </dt>
              <dd className="mt-1 text-xs leading-relaxed text-[var(--app-text-secondary)]">
                {isId ? item.descId : item.descEn}
              </dd>
            </div>
          ))}
        </dl>
      </SettingsSectionCard>
    </div>
  );
}
