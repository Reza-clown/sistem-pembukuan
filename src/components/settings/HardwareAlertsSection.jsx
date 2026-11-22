import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  CheckCircle2,
  Printer,
  Send,
} from 'lucide-react';
import { PAYMENT_COPY } from '../../constants/paymentData';
import { PRINTER_CONNECTION_OPTIONS } from '../../constants/outletSettingsData';
import SoundboxStatusCard from '../payments/SoundboxStatusCard';
import {
  FieldError,
  SettingsSectionCard,
  SettingsToggleSwitch,
} from './SettingsPrimitives';

export default function HardwareAlertsSection({
  hardware,
  notifications,
  soundboxDevice,
  errors = {},
  onChangeHardware,
  onChangeNotifications,
  onUpdateSoundbox,
  onTestSoundbox,
  onSendTestNotification,
  onBlurValidate,
  onNavigatePayments,
  lang,
}) {
  const isId = lang === 'ID';
  const paymentCopy = PAYMENT_COPY[lang] || PAYMENT_COPY.ID;
  const [printerTestStatus, setPrinterTestStatus] = useState(null);

  const handleTestPrinter = () => {
    const connLabel =
      PRINTER_CONNECTION_OPTIONS.find((o) => o.id === hardware.printerConnection)?.[
        isId ? 'labelId' : 'labelEn'
      ] || hardware.printerConnection;

    setPrinterTestStatus({
      text: isId
        ? `Simulasi uji printer "${hardware.printerName}" via ${connLabel} berhasil. Kertas ${hardware.autoCutPaper ? 'otomatis terpotong' : 'siap sobek manual'}.`
        : `Simulated printer test for "${hardware.printerName}" over ${connLabel} succeeded.`,
    });
  };

  const inputClass = (hasError) =>
    `h-11 w-full rounded-xl border bg-[#F8FAFC] px-3.5 text-sm font-semibold text-slate-900 transition-colors focus:bg-white focus:outline-none focus:ring-2 dark:bg-[#0F1420] dark:text-slate-100 dark:focus:bg-slate-900 ${
      hasError
        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20 dark:border-rose-600'
        : 'border-slate-200 focus:border-[#C24615] focus:ring-[#C24615]/15 dark:border-slate-700 dark:focus:border-orange-400'
    }`;

  return (
    <div className="space-y-6">
      {/* Hardware Grid: Soundbox 4G + Thermal Printer */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-6">
          <SoundboxStatusCard
            device={soundboxDevice}
            onUpdateSettings={onUpdateSoundbox}
            onTestAudio={onTestSoundbox}
            canManage
            lang={lang}
            copy={paymentCopy}
          />
          <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-4 py-3 text-xs dark:border-slate-800 dark:bg-[#151B28]">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {isId
                ? 'Ingin kelola QRIS Dinamis & Webhook Bank?'
                : 'Manage Dynamic QRIS & Bank Webhooks?'}
            </span>
            <button
              type="button"
              onClick={onNavigatePayments}
              className="inline-flex items-center gap-1 font-extrabold text-[#C24615] hover:underline dark:text-orange-300"
            >
              <span>{isId ? 'Integrasi QRIS' : 'QRIS Sync'}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <SettingsSectionCard
            id="settings-card-printer"
            icon={Printer}
            title={isId ? 'Printer Thermal & Laci Kasir' : 'Thermal Printer & Cash Drawer'}
            subtitle={
              isId
                ? 'Atur koneksi printer meja kasir dan perintah buka laci otomatis saat pembayaran tunai.'
                : 'Configure counter receipt printer link and automatic cash drawer kick.'
            }
          >
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="settings-hw-printer-name"
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Model / Nama Printer Thermal' : 'Thermal Printer Model Name'}{' '}
                  <span className="text-rose-600">*</span>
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
                  className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  {isId ? 'Metode Koneksi Perangkat' : 'Device Connection Method'}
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

              {hardware.printerConnection === 'lan' && (
                <div>
                  <label
                    htmlFor="settings-hw-printer-ip"
                    className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    {isId ? 'Alamat IP Printer Jaringan (LAN)' : 'LAN Printer IP Address'}
                  </label>
                  <input
                    id="settings-hw-printer-ip"
                    type="text"
                    value={hardware.printerIp}
                    onChange={(e) => onChangeHardware({ printerIp: e.target.value })}
                    onBlur={onBlurValidate}
                    placeholder="192.168.1.120"
                    className={`${inputClass(Boolean(errors.printerIp))} tabular-nums`}
                  />
                  <FieldError id="err-printer-ip" message={errors.printerIp} />
                </div>
              )}

              <div className="space-y-2">
                <SettingsToggleSwitch
                  id="settings-hw-autocut"
                  label={isId ? 'Potong Kertas Otomatis (Auto-Cut)' : 'Auto-Cut Receipt Paper'}
                  checked={hardware.autoCutPaper}
                  onChange={(val) => onChangeHardware({ autoCutPaper: val })}
                  lang={lang}
                />
                <SettingsToggleSwitch
                  id="settings-hw-kick-drawer"
                  label={
                    isId
                      ? 'Buka Laci Kasir Otomatis pada Transaksi Tunai'
                      : 'Open Cash Drawer Automatically on Cash Sale'
                  }
                  checked={hardware.openDrawerOnCash}
                  onChange={(val) => onChangeHardware({ openDrawerOnCash: val })}
                  lang={lang}
                />
              </div>

              {printerTestStatus && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{printerTestStatus.text}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleTestPrinter}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#0F1420] dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <Printer className="h-4 w-4 text-[#C24615] dark:text-orange-300" aria-hidden="true" />
                <span>{isId ? 'Uji Koneksi Printer (Simulasi)' : 'Test Printer Link (Simulation)'}</span>
              </button>
            </div>
          </SettingsSectionCard>
        </div>
      </div>

      {/* Card 3: Notification Rules */}
      <SettingsSectionCard
        id="settings-card-alerts"
        icon={Bell}
        title={isId ? 'Preferensi Notifikasi & Pengingat Gerai' : 'Notification & Alert Rules'}
        subtitle={
          isId
            ? 'Pilih peristiwa keuangan, inventaris, dan kasir yang dikirim ke lonceng notifikasi Topbar serta ringkasan tutup gerai.'
            : 'Choose which financial, stock, and cashier events notify the Topbar bell and daily closing summary.'
        }
        rightAction={
          <button
            type="button"
            onClick={onSendTestNotification}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#121621] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#1E2436] focus-visible:outline-2 focus-visible:outline-[#C24615] dark:bg-[#C24615] dark:hover:bg-[#D9531E]"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isId ? 'Kirim Tes Notifikasi' : 'Send Test Alert'}</span>
          </button>
        }
      >
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <SettingsToggleSwitch
              id="settings-notif-new-trx"
              label={isId ? 'Notifikasi Transaksi Kasir Baru' : 'New Cashier Transaction Alerts'}
              description={
                isId
                  ? 'Mengirim pengingat ke Topbar setiap kali pemasukan atau pengeluaran baru dicatat.'
                  : 'Adds a Topbar alert whenever a new income or expense entry is saved.'
              }
              checked={notifications.newTransaction}
              onChange={(val) => onChangeNotifications({ newTransaction: val })}
              lang={lang}
            />
            <SettingsToggleSwitch
              id="settings-notif-low-stock"
              label={isId ? 'Peringatan Stok Bahan Baku Menipis' : 'Low Ingredient Stock Warnings'}
              description={
                isId
                  ? 'Peringatan otomatis bila stok bahan dapur turun di bawah ambang minimum.'
                  : 'Automatic alert when kitchen raw materials drop below threshold.'
              }
              checked={notifications.lowStock}
              onChange={(val) => onChangeNotifications({ lowStock: val })}
              lang={lang}
            />
            <SettingsToggleSwitch
              id="settings-notif-qris"
              label={isId ? 'Notifikasi Settlement QRIS & Bank' : 'QRIS & Bank Settlement Alerts'}
              description={
                isId
                  ? 'Memberi tanda ketika pencairan dana atau rekonsiliasi saldo selesai.'
                  : 'Signals when digital payout clearing or bank reconciliation completes.'
              }
              checked={notifications.qrisSettlement}
              onChange={(val) => onChangeNotifications({ qrisSettlement: val })}
              lang={lang}
            />
            <SettingsToggleSwitch
              id="settings-notif-opname"
              label={isId ? 'Peringatan Selisih Audit Kas Opname' : 'Cash Opname Variance Alerts'}
              description={
                isId
                  ? 'Muncul bila selisih uang laci fisik melebihi batas toleransi gerai.'
                  : 'Triggers when physical drawer variance exceeds outlet threshold.'
              }
              checked={notifications.opnameVariance}
              onChange={(val) => onChangeNotifications({ opnameVariance: val })}
              lang={lang}
            />
            <SettingsToggleSwitch
              id="settings-notif-reviews"
              label={isId ? 'Peringatan Ulasan Pelanggan Rating Rendah' : 'Low Customer Review Alerts'}
              description={
                isId
                  ? 'Sorot ulasan berperingkat 3 bintang ke bawah agar segera ditindaklanjuti.'
                  : 'Highlights 3-star or lower reviews for prompt customer recovery.'
              }
              checked={notifications.lowRatingReview}
              onChange={(val) => onChangeNotifications({ lowRatingReview: val })}
              lang={lang}
            />
            <SettingsToggleSwitch
              id="settings-notif-tax"
              label={isId ? 'Pengingat Jatuh Tempo Pajak PB1' : 'PB1 Tax Due Date Reminder'}
              description={
                isId
                  ? `Pengingat H-${notifications.taxReminderDaysBefore} sebelum tanggal jatuh tempo bulanan.`
                  : `Reminder ${notifications.taxReminderDaysBefore} days before monthly due date.`
              }
              checked={notifications.taxDueReminder}
              onChange={(val) => onChangeNotifications({ taxDueReminder: val })}
              lang={lang}
            />
          </div>

          {notifications.taxDueReminder && (
            <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-[#0F1420]">
              <label
                htmlFor="settings-notif-tax-days"
                className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                {isId ? 'Kirim Pengingat Pajak Sebelum Jatuh Tempo' : 'Send Tax Reminder Before Due Date'}
              </label>
              <select
                id="settings-notif-tax-days"
                value={notifications.taxReminderDaysBefore}
                onChange={(e) =>
                  onChangeNotifications({
                    taxReminderDaysBefore: Number.parseInt(e.target.value, 10),
                  })
                }
                className={`${inputClass(false)} max-w-xs`}
              >
                {[1, 3, 5, 7].map((days) => (
                  <option key={days} value={days}>
                    {isId ? `${days} hari sebelumnya (H-${days})` : `${days} days before`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Daily Closing Summary */}
          <div className="rounded-2xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-[#0F1420]">
            <SettingsToggleSwitch
              id="settings-notif-daily-closing"
              label={
                isId
                  ? 'Kirim Ringkasan Rekap Tutup Kasir Harian'
                  : 'Send Daily Closing Cashier Summary'
              }
              description={
                isId
                  ? 'Menyusun ringkasan omzet tunai, non-tunai, dan selisih laci setiap tutup shift.'
                  : 'Prepares cash, digital, and drawer variance totals at daily shift closing.'
              }
              checked={notifications.dailyClosingSummary}
              onChange={(val) => onChangeNotifications({ dailyClosingSummary: val })}
              lang={lang}
            />

            {notifications.dailyClosingSummary && (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="settings-notif-summary-channel"
                    className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    {isId ? 'Kanal Pengiriman Rekap' : 'Summary Delivery Channel'}
                  </label>
                  <select
                    id="settings-notif-summary-channel"
                    value={notifications.summaryChannel}
                    onChange={(e) =>
                      onChangeNotifications({ summaryChannel: e.target.value })
                    }
                    className={inputClass(false)}
                  >
                    <option value="whatsapp">WhatsApp Owner</option>
                    <option value="email">Email Laporan</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="settings-notif-summary-target"
                    className="mb-1.5 block text-xs font-bold text-slate-700 dark:text-slate-200"
                  >
                    {notifications.summaryChannel === 'email'
                      ? isId
                        ? 'Alamat Email Penerima'
                        : 'Recipient Email'
                      : isId
                        ? 'Nomor WhatsApp Penerima'
                        : 'Recipient WhatsApp'}
                  </label>
                  <input
                    id="settings-notif-summary-target"
                    type={notifications.summaryChannel === 'email' ? 'email' : 'text'}
                    value={notifications.summaryTarget}
                    onChange={(e) =>
                      onChangeNotifications({ summaryTarget: e.target.value })
                    }
                    onBlur={onBlurValidate}
                    placeholder={
                      notifications.summaryChannel === 'email'
                        ? 'arif.firdaus@pumpkinutfood.id'
                        : '0812-8899-2341'
                    }
                    className={inputClass(Boolean(errors.summaryTarget))}
                  />
                  <FieldError id="err-summary-target" message={errors.summaryTarget} />
                </div>
              </div>
            )}
          </div>
        </div>
      </SettingsSectionCard>
    </div>
  );
}
