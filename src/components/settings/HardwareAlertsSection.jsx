import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Bluetooth,
  CheckCircle2,
  Loader2,
  Printer,
  Send,
  Unplug,
  Usb,
} from 'lucide-react';
import { PRINTER_CONNECTION_OPTIONS } from '../../constants/outletSettingsData';
import {
  connectBluetoothPrinter,
  connectSerialPrinter,
  detectPrinterCapabilities,
  disconnectPrinter,
  getConnectedPrinterInfo,
  runBluetoothTestPrint,
  subscribePrinterConnection,
} from '../../services/bluetoothPrinterService';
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
  const [printerBusy, setPrinterBusy] = useState(false);
  const [connectedPrinter, setConnectedPrinter] = useState(() =>
    getConnectedPrinterInfo(),
  );
  const printerCaps = useMemo(() => detectPrinterCapabilities(), []);

  useEffect(() => {
    return subscribePrinterConnection(setConnectedPrinter);
  }, []);

  const handleConnectBle = async () => {
    if (printerBusy) return;
    setPrinterBusy(true);
    setPrinterTestStatus(null);
    try {
      const info = await connectBluetoothPrinter();
      if (info.deviceName && info.deviceName !== hardware.printerName) {
        onChangeHardware({ printerName: info.deviceName });
      }
      setPrinterTestStatus({
        tone: 'success',
        text: isId
          ? `Terhubung ke printer Bluetooth "${info.deviceName}".`
          : `Connected to Bluetooth printer "${info.deviceName}".`,
      });
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        setPrinterTestStatus({
          tone: 'error',
          text:
            err?.message ||
            (isId
              ? 'Gagal menghubungkan printer Bluetooth.'
              : 'Failed to connect Bluetooth printer.'),
        });
      }
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleConnectSerial = async () => {
    if (printerBusy) return;
    setPrinterBusy(true);
    setPrinterTestStatus(null);
    try {
      const info = await connectSerialPrinter();
      setPrinterTestStatus({
        tone: 'success',
        text: isId
          ? `Terhubung ke "${info.deviceName}" (COM/Serial).`
          : `Connected to "${info.deviceName}" (COM/Serial).`,
      });
    } catch (err) {
      if (err?.name !== 'NotFoundError') {
        setPrinterTestStatus({
          tone: 'error',
          text:
            err?.message ||
            (isId
              ? 'Gagal membuka port Serial/COM printer.'
              : 'Failed to open Serial/COM printer port.'),
        });
      }
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleDisconnectPrinter = async () => {
    setPrinterBusy(true);
    try {
      await disconnectPrinter();
      setPrinterTestStatus({
        tone: 'success',
        text: isId ? 'Koneksi printer diputuskan.' : 'Printer disconnected.',
      });
    } finally {
      setPrinterBusy(false);
    }
  };

  const handleTestPrinter = async () => {
    if (printerBusy) return;
    if (hardware.printerConnection === 'bluetooth' || connectedPrinter.connected) {
      setPrinterBusy(true);
      setPrinterTestStatus(null);
      try {
        const res = await runBluetoothTestPrint({
          storeName: hardware.printerName || 'PumpkinutFood',
          autoCutPaper: hardware.autoCutPaper !== false,
          isId,
        });
        if (res.mode === 'unsupported') {
          setPrinterTestStatus({
            tone: 'success',
            text: printerCaps.isIos
              ? isId
                ? 'Di iOS, cetak struk menggunakan Share ke aplikasi printer Bluetooth atau AirPrint saat cetak nota.'
                : 'On iOS, print receipts via Share to your Bluetooth printer app or AirPrint.'
              : isId
                ? `Printer "${hardware.printerName}" siap dicetak lewat dialog print OS.`
                : `Printer "${hardware.printerName}" ready via OS print dialog.`,
          });
        } else {
          setPrinterTestStatus({
            tone: 'success',
            text: isId
              ? `Uji cetak berhasil dikirim ke ${res.deviceName}.`
              : `Test print sent to ${res.deviceName}.`,
          });
        }
      } catch (err) {
        if (err?.name !== 'NotFoundError') {
          setPrinterTestStatus({
            tone: 'error',
            text:
              err?.message ||
              (isId
                ? 'Gagal mengirim uji cetak ke printer Bluetooth.'
                : 'Failed to send test print to Bluetooth printer.'),
          });
        }
      } finally {
        setPrinterBusy(false);
      }
      return;
    }

    const connLabel =
      PRINTER_CONNECTION_OPTIONS.find((o) => o.id === hardware.printerConnection)?.[
        isId ? 'labelId' : 'labelEn'
      ] || hardware.printerConnection;

    setPrinterTestStatus({
      tone: 'success',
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

          {hardware.printerConnection === 'bluetooth' && (
            <div className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bluetooth
                    className={`h-4 w-4 shrink-0 ${
                      connectedPrinter.connected
                        ? 'text-[var(--app-success-text)]'
                        : 'text-[var(--app-primary-accent)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[var(--app-text-primary)]">
                    {connectedPrinter.connected
                      ? isId
                        ? `Terhubung: ${connectedPrinter.deviceName}`
                        : `Connected: ${connectedPrinter.deviceName}`
                      : isId
                        ? 'Koneksi Printer Thermal Bluetooth'
                        : 'Bluetooth Thermal Printer Connection'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {printerCaps.supportsWebBluetooth && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleConnectBle}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
                    >
                      {printerBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Bluetooth className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {connectedPrinter.transport === 'ble'
                          ? isId
                            ? 'Ganti BLE'
                            : 'Switch BLE'
                          : isId
                            ? 'Hubungkan Bluetooth (BLE)'
                            : 'Connect Bluetooth (BLE)'}
                      </span>
                    </button>
                  )}

                  {printerCaps.supportsWebSerial && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleConnectSerial}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-60"
                    >
                      <Usb className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                      <span>
                        {isId ? 'Bluetooth Classic (COM)' : 'Bluetooth Classic (COM)'}
                      </span>
                    </button>
                  )}

                  {connectedPrinter.connected && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleDisconnectPrinter}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-danger-text)] transition-colors hover:opacity-90 disabled:opacity-60"
                    >
                      <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Putuskan' : 'Disconnect'}</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {printerCaps.isIos
                  ? isId
                    ? 'Perangkat iOS: Safari tidak membuka akses Web Bluetooth langsung. Saat klik "Cetak Struk", pilih aplikasi printer Bluetooth Anda (mis. Thermer / Fun Print / Epson) dari menu Bagikan atau gunakan AirPrint.'
                    : 'iOS device: Safari blocks direct Web Bluetooth. Tap "Print Receipt" to share the thermal receipt image directly to your Bluetooth printer app or use AirPrint.'
                  : printerCaps.isAndroid
                    ? isId
                      ? 'Perangkat Android: gunakan "Hubungkan Bluetooth (BLE)" untuk printer BLE, atau aplikasi RawBT untuk printer Bluetooth Classic (RPP02N, EPPOS, Panda).'
                      : 'Android device: use "Connect Bluetooth (BLE)" for BLE printers, or RawBT for Bluetooth Classic SPP printers.'
                    : isId
                      ? 'Perangkat Laptop: gunakan "Hubungkan Bluetooth (BLE)" untuk printer BLE, atau "Bluetooth Classic (COM)" jika printer sudah di-pair di pengaturan Bluetooth Windows/macOS.'
                      : 'Desktop/Laptop: use "Connect Bluetooth (BLE)" for BLE printers, or "Bluetooth Classic (COM)" for paired SPP printers.'}
              </p>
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
              role={printerTestStatus.tone === 'error' ? 'alert' : 'status'}
              className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold ${
                printerTestStatus.tone === 'error'
                  ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
                  : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
              }`}
            >
              {printerTestStatus.tone === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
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
          {hardware.printerConnection === 'bluetooth' && (
            <div className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)]/70 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bluetooth
                    className={`h-4 w-4 shrink-0 ${
                      connectedPrinter.connected
                        ? 'text-[var(--app-success-text)]'
                        : 'text-[var(--app-primary-accent)]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-bold text-[var(--app-text-primary)]">
                    {connectedPrinter.connected
                      ? isId
                        ? `Terhubung: ${connectedPrinter.deviceName}`
                        : `Connected: ${connectedPrinter.deviceName}`
                      : isId
                        ? 'Koneksi Printer Thermal Bluetooth'
                        : 'Bluetooth Thermal Printer Connection'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {printerCaps.supportsWebBluetooth && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleConnectBle}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--app-primary)] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[var(--app-primary-hover)] disabled:opacity-60"
                    >
                      {printerBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Bluetooth className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {connectedPrinter.transport === 'ble'
                          ? isId
                            ? 'Ganti BLE'
                            : 'Switch BLE'
                          : isId
                            ? 'Hubungkan Bluetooth (BLE)'
                            : 'Connect Bluetooth (BLE)'}
                      </span>
                    </button>
                  )}

                  {printerCaps.supportsWebSerial && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleConnectSerial}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-surface-elevated)] disabled:opacity-60"
                    >
                      <Usb className="h-3.5 w-3.5 text-[var(--app-primary-accent)]" aria-hidden="true" />
                      <span>
                        {isId ? 'Bluetooth Classic (COM)' : 'Bluetooth Classic (COM)'}
                      </span>
                    </button>
                  )}

                  {connectedPrinter.connected && (
                    <button
                      type="button"
                      disabled={printerBusy}
                      onClick={handleDisconnectPrinter}
                      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-danger-text)] transition-colors hover:opacity-90 disabled:opacity-60"
                    >
                      <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isId ? 'Putuskan' : 'Disconnect'}</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                {printerCaps.isIos
                  ? isId
                    ? 'Perangkat iOS: Safari tidak membuka akses Web Bluetooth langsung. Saat klik "Cetak Struk", pilih aplikasi printer Bluetooth Anda (mis. Thermer / Fun Print / Epson) dari menu Bagikan atau gunakan AirPrint.'
                    : 'iOS device: Safari blocks direct Web Bluetooth. Tap "Print Receipt" to share the thermal receipt image directly to your Bluetooth printer app or use AirPrint.'
                  : printerCaps.isAndroid
                    ? isId
                      ? 'Perangkat Android: gunakan "Hubungkan Bluetooth (BLE)" untuk printer BLE, atau aplikasi RawBT untuk printer Bluetooth Classic (RPP02N, EPPOS, Panda).'
                      : 'Android device: use "Connect Bluetooth (BLE)" for BLE printers, or RawBT for Bluetooth Classic SPP printers.'
                    : isId
                      ? 'Perangkat Laptop: gunakan "Hubungkan Bluetooth (BLE)" untuk printer BLE, atau "Bluetooth Classic (COM)" jika printer sudah di-pair di pengaturan Bluetooth Windows/macOS.'
                      : 'Desktop/Laptop: use "Connect Bluetooth (BLE)" for BLE printers, or "Bluetooth Classic (COM)" for paired SPP printers.'}
              </p>
            </div>
          )}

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
              checked={Boolean(notifications.bankSettlement)}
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
