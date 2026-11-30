import React, { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Printer,
  Send,
} from 'lucide-react';
import { PRINTER_CONNECTION_OPTIONS } from '../../constants/outletSettingsData';
import {
  FieldError,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function HardwareAlertsSection({
  hardware,
  notifications,
  errors = {},
  onChangeHardware,
  onChangeNotifications,
  onSendTestNotification,
  onBlurValidate,
  lang,
}) {
  const isId = lang === 'ID';
  const [printerTestStatus, setPrinterTestStatus] = useState(null);

  const handleTestPrinter = () => {
    const connLabel =
      PRINTER_CONNECTION_OPTIONS.find((o) => o.id === hardware.printerConnection)?.[
        isId ? 'labelId' : 'labelEn'
      ] || hardware.printerConnection;

    setPrinterTestStatus({
      text: isId
        ? `Printer "${hardware.printerName}" (${connLabel}) siap digunakan.`
        : `Printer "${hardware.printerName}" (${connLabel}) ready.`,
    });
  };

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[var(--app-input-bg)] px-3.5 text-sm font-semibold text-[var(--app-text-primary)] placeholder:text-[var(--app-text-muted)] transition-colors focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[var(--app-danger-border)] focus:border-[var(--app-danger)] focus:ring-[var(--app-danger)]/20'
        : 'border-[var(--app-border)] focus:border-[var(--app-primary)] focus:ring-[var(--app-primary)]/15'
    }`;

  return (
    <div className="space-y-5">
      <SettingsSectionCard
        id="settings-card-printer"
        icon={Printer}
        title={isId ? 'Printer & Laci Kasir' : 'Printer & Cash Drawer'}
        rightAction={
          <button
            type="button"
            onClick={handleTestPrinter}
            className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
            <span>{isId ? 'Uji Printer' : 'Test Printer'}</span>
          </button>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="settings-hw-printer-name"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Nama Printer' : 'Printer Model'}{' '}
                <span className="text-[var(--app-danger-text)]">*</span>
              </label>
              <input
                id="settings-hw-printer-name"
                type="text"
                value={hardware.printerName}
                onChange={(e) => onChangeHardware({ printerName: e.target.value })}
                onBlur={onBlurValidate}
                placeholder="Epson TM-T82X Thermal"
                className={inputClass(Boolean(errors.printerName))}
              />
              <FieldError id="err-printer-name" message={errors.printerName} />
            </div>

            <div>
              <label
                htmlFor="settings-hw-printer-conn"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Koneksi' : 'Connection'}
              </label>
              <select
                id="settings-hw-printer-conn"
                value={hardware.printerConnection}
                onChange={(e) =>
                  onChangeHardware({ printerConnection: e.target.value })
                }
                className={inputClass(false)}
              >
                {PRINTER_CONNECTION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {isId ? opt.labelId : opt.labelEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {hardware.printerConnection === 'lan' && (
            <div>
              <label
                htmlFor="settings-hw-printer-ip"
                className="mb-1.5 block text-xs font-bold text-[var(--app-text-secondary)]"
              >
                {isId ? 'Alamat IP LAN' : 'LAN IP Address'}
              </label>
              <input
                id="settings-hw-printer-ip"
                type="text"
                value={hardware.printerIp}
                onChange={(e) => onChangeHardware({ printerIp: e.target.value })}
                onBlur={onBlurValidate}
                placeholder="192.168.1.120"
                className={`${inputClass(Boolean(errors.printerIp))} max-w-md tabular-nums`}
              />
              <FieldError id="err-printer-ip" message={errors.printerIp} />
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <SettingsToggleSwitch
              id="settings-hw-autocut"
              label={isId ? 'Potong kertas otomatis' : 'Auto-cut receipt paper'}
              checked={hardware.autoCutPaper}
              onChange={(val) => onChangeHardware({ autoCutPaper: val })}
            />
            <SettingsToggleSwitch
              id="settings-hw-kick-drawer"
              label={isId ? 'Buka laci otomatis (tunai)' : 'Auto-open drawer (cash)'}
              checked={hardware.openDrawerOnCash}
              onChange={(val) => onChangeHardware({ openDrawerOnCash: val })}
            />
          </div>

          {printerTestStatus && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-xl border border-[var(--app-success-border)] bg-[var(--app-success-bg)] p-3 text-xs font-semibold text-[var(--app-success-text)]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{printerTestStatus.text}</span>
            </div>
          )}
        </div>
      </SettingsSectionCard>

      <SettingsSectionCard
        id="settings-card-alerts"
        icon={Bell}
        title={isId ? 'Notifikasi & Pengingat' : 'Alerts & Reminders'}
        rightAction={
          <button
            type="button"
            onClick={onSendTestNotification}
            className="btn-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Tes Notifikasi' : 'Test Alert'}</span>
          </button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            <SettingsToggleSwitch
              id="settings-notif-new-trx"
              label={isId ? 'Transaksi kasir baru' : 'New cashier transactions'}
              checked={notifications.newTransaction}
              onChange={(val) => onChangeNotifications({ newTransaction: val })}
            />
            <SettingsToggleSwitch
              id="settings-notif-low-stock"
              label={isId ? 'Stok bahan menipis' : 'Low ingredient stock'}
              checked={notifications.lowStock}
              onChange={(val) => onChangeNotifications({ lowStock: val })}
            />
            <SettingsToggleSwitch
              id="settings-notif-bank"
              label={isId ? 'Mutasi rekening bank' : 'Bank settlements'}
              checked={Boolean(notifications.bankSettlement ?? notifications.qrisSettlement)}
              onChange={(val) => onChangeNotifications({ bankSettlement: val })}
            />
            <SettingsToggleSwitch
              id="settings-notif-sound"
              label={isId ? 'Suara notifikasi masuk (Web Audio)' : 'Notification sound chime (Web Audio)'}
              checked={notifications.soundEnabled !== false}
              onChange={(val) => onChangeNotifications({ soundEnabled: val })}
            />
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
