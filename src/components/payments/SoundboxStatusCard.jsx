import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Radio,
  Signal,
  Volume2,
  VolumeX,
} from 'lucide-react';

export default function SoundboxStatusCard({
  device,
  onUpdateSettings,
  onTestAudio,
  canManage,
  lang,
  copy,
}) {
  const isId = lang === 'ID';
  const [testing, setTesting] = useState(false);
  const [testFeedback, setTestFeedback] = useState(null);

  if (!device) return null;

  const statusMeta = {
    online: {
      cls: 'border border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]',
      dot: 'bg-[var(--app-success-text)]',
      label: isId ? 'Online (Simulasi)' : 'Online (Simulation)',
    },
    offline: {
      cls: 'border border-[var(--app-border)] bg-[var(--app-surface-secondary)] text-[var(--app-text-secondary)]',
      dot: 'bg-[var(--app-text-muted)]',
      label: 'Offline',
    },
    low_battery: {
      cls: 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
      dot: 'bg-[var(--app-warning-text)]',
      label: isId ? 'Baterai Lemah' : 'Low Battery',
    },
    weak_signal: {
      cls: 'border border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning-text)]',
      dot: 'bg-[var(--app-warning-text)]',
      label: isId ? 'Sinyal Lemah' : 'Weak Signal',
    },
    error: {
      cls: 'border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]',
      dot: 'bg-[var(--app-danger-text)]',
      label: 'Error',
    },
  };
  const badge = statusMeta[device.status] || statusMeta.online;

  const handleTest = async () => {
    setTesting(true);
    setTestFeedback(null);
    try {
      const res = await onTestAudio(device.id);
      setTestFeedback({
        type: 'success',
        text: isId
          ? `Uji suara simulasi terkirim (${device.serialNumber}): "${res.spokenText}"`
          : `Simulated audio sent (${device.serialNumber}): "${res.spokenText}"`,
      });
    } catch (err) {
      setTestFeedback({
        type: 'error',
        text: err?.message || 'Perangkat tidak merespons.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <section
      aria-label={copy.soundboxTitle}
      className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card-bg)] p-5 shadow-xs transition-colors"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info-text)]"
          >
            <Radio className="h-4 w-4" />
          </div>
          <h2 className="text-sm font-extrabold text-[var(--app-text-primary)]">
            {copy.soundboxTitle}
          </h2>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.cls}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
          <span>{badge.label}</span>
        </span>
      </div>

      {/* Device Info Block */}
      <div className="mt-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
            {device.name}
          </p>
          <span className="font-mono text-[11px] font-semibold text-[var(--app-text-muted)]">
            SN: {device.serialNumber}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] font-semibold text-[var(--app-text-secondary)] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[var(--app-success-text)]">
            <BatteryCharging className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {device.status === 'low_battery' ? '14%' : `${device.batteryPct}%`}{' '}
              {isId ? 'Daya' : 'Battery'}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--app-info-text)]">
            <Signal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {device.status === 'weak_signal'
                ? isId
                  ? '4G Lemah'
                  : '4G Weak'
                : isId
                  ? device.networkLabelId
                  : device.networkLabelEn}
            </span>
          </span>
          <span className="inline-flex items-center gap-1">
            {device.silentMode ? (
              <VolumeX className="h-3.5 w-3.5 text-[var(--app-danger-text)]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[var(--app-text-muted)]" aria-hidden="true" />
            )}
            <span>
              Vol: {device.silentMode ? (isId ? 'Senyap' : 'Muted') : `${device.volumePct}%`}
            </span>
          </span>
        </div>
      </div>

      {/* Audio Settings */}
      <div className="mt-4 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'Bahasa Audio' : 'Audio Language'}
            </label>
            <select
              value={device.language}
              disabled={!canManage}
              onChange={(e) => onUpdateSettings({ language: e.target.value })}
              aria-label={isId ? 'Bahasa notifikasi audio Soundbox' : 'Soundbox audio language'}
              className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="ID">Bahasa Indonesia</option>
              <option value="EN">English</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {isId ? 'Simulasi Status' : 'Status Simulation'}
            </label>
            <select
              value={device.status}
              disabled={!canManage}
              onChange={(e) => onUpdateSettings({ status: e.target.value })}
              aria-label={isId ? 'Simulasi status perangkat Soundbox' : 'Simulate Soundbox status'}
              className="min-h-[38px] w-full rounded-xl border border-[var(--app-border)] bg-[var(--app-input-bg)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-text-primary)] focus:border-[var(--app-primary-accent)] focus:outline-none"
            >
              <option value="online">Online</option>
              <option value="low_battery">{isId ? 'Baterai Lemah' : 'Low Battery'}</option>
              <option value="weak_signal">{isId ? 'Sinyal Lemah' : 'Weak Signal'}</option>
              <option value="offline">Offline</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>

        {/* Volume Slider */}
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[var(--app-text-secondary)]">
            <span>{isId ? 'Volume Speaker' : 'Speaker Volume'}</span>
            <span className="tabular-nums font-bold">{device.volumePct}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="5"
            value={device.volumePct}
            disabled={!canManage || device.silentMode}
            onChange={(e) => onUpdateSettings({ volumePct: Number(e.target.value) })}
            aria-label={isId ? 'Atur volume Soundbox' : 'Adjust Soundbox volume'}
            className="w-full accent-[var(--app-primary)]"
          />
        </div>

        {/* Notification Toggles */}
        <div className="space-y-1.5 text-xs">
          <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-1 hover:bg-[var(--app-surface-secondary)]">
            <span className="font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Suara Pembayaran Berhasil' : 'Success Payment Alert'}
            </span>
            <input
              type="checkbox"
              checked={device.notifySuccess}
              disabled={!canManage}
              onChange={(e) => onUpdateSettings({ notifySuccess: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--app-primary)]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-1 hover:bg-[var(--app-surface-secondary)]">
            <span className="font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Suara Pembayaran Gagal' : 'Failed Payment Alert'}
            </span>
            <input
              type="checkbox"
              checked={device.notifyFailed}
              disabled={!canManage}
              onChange={(e) => onUpdateSettings({ notifyFailed: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--app-primary)]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between rounded-xl px-2 py-1 hover:bg-[var(--app-surface-secondary)]">
            <span className="font-semibold text-[var(--app-text-secondary)]">
              {isId ? 'Mode Senyap (Mute)' : 'Silent Mode (Mute)'}
            </span>
            <input
              type="checkbox"
              checked={device.silentMode}
              disabled={!canManage}
              onChange={(e) => onUpdateSettings({ silentMode: e.target.checked })}
              className="h-4 w-4 rounded accent-[var(--app-primary)]"
            />
          </label>
        </div>
      </div>

      {testFeedback && (
        <div
          role={testFeedback.type === 'error' ? 'alert' : 'status'}
          className={`mt-3 flex items-start gap-2 rounded-xl border p-2.5 text-[11px] font-semibold ${
            testFeedback.type === 'error'
              ? 'border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger-text)]'
              : 'border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success-text)]'
          }`}
        >
          {testFeedback.type === 'error' && (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{testFeedback.text}</span>
        </div>
      )}

      <button
        type="button"
        onClick={handleTest}
        disabled={testing}
        className="mt-4 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-secondary)] px-4 py-2 text-xs font-bold text-[var(--app-text-primary)] transition-colors hover:bg-[var(--app-card-bg)] focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)] disabled:opacity-50"
      >
        <Volume2 className="h-4 w-4 text-[var(--app-primary-accent)]" aria-hidden="true" />
        <span>
          {testing
            ? isId
              ? 'Mengirim Uji Audio...'
              : 'Sending Audio Test...'
            : `${copy.soundboxTestBtn} (Simulasi)`}
        </span>
      </button>
    </section>
  );
}
