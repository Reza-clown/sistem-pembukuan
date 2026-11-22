import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import {
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../../services/outletSettingsService';
import { computeTodayScheduleSummary } from '../../utils/outletSettingsValidation';

/**
 * Displays the single active production outlet as an accessible disclosure chip
 * so keyboard, pointer, and touch users can inspect the full Cepu address.
 */
export default function SingleOutletBadge({ outlet, lang = 'ID' }) {
  const isId = lang === 'ID';
  const [open, setOpen] = useState(false);
  const [liveSettings, setLiveSettings] = useState(() => getOutletSettings());
  const containerRef = useRef(null);
  const popoverId = useId();

  useEffect(() => {
    const handleSettingsUpdate = (event) => {
      setLiveSettings(event?.detail || getOutletSettings());
    };
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    };
  }, []);

  const outletName =
    liveSettings?.profile?.name || outlet?.name || 'Gerai Produksi Khas Cepu';
  const outletAddress =
    liveSettings?.profile?.address ||
    outlet?.address ||
    'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah';
  const outletCode = liveSettings?.profile?.code || outlet?.code || 'CPU-01';
  const outletPhone = liveSettings?.profile?.phone || '';
  const schedule = computeTodayScheduleSummary(
    liveSettings?.profile?.operationalStatus || 'open',
    liveSettings?.operatingHours || {},
    lang,
  );
  const statusToneClass =
    schedule.tone === 'rose'
      ? 'text-rose-700 dark:text-rose-300'
      : schedule.tone === 'amber'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-emerald-700 dark:text-emerald-300';

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-flex max-w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={
          isId
            ? `Lokasi produksi aktif: ${outletName}. Tekan untuk melihat alamat lengkap.`
            : `Active production outlet: ${outletName}. Press to view full address.`
        }
        className="inline-flex min-h-[44px] max-w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C24615] dark:border-slate-700 dark:bg-[#151B28] dark:text-slate-100 dark:hover:bg-slate-800 sm:min-h-[38px]"
      >
        <MapPin
          className="h-3.5 w-3.5 shrink-0 text-[#C24615] dark:text-orange-400"
          aria-hidden="true"
        />
        <span className="truncate whitespace-nowrap">{outletName}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          id={popoverId}
          role="region"
          aria-label={isId ? 'Detail lokasi gerai produksi' : 'Production outlet details'}
          className="absolute left-0 top-[calc(100%+6px)] z-30 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-xl dark:border-slate-700 dark:bg-[#182032]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className={`text-[11px] font-bold uppercase tracking-wider ${statusToneClass}`}>
              {schedule.statusBadge}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">
              {outletCode}
            </span>
          </div>
          <p className="mt-1.5 text-xs font-extrabold text-slate-900 dark:text-white">
            {outletName}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {outletAddress}
          </p>
          <p className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {schedule.detailText}
            {outletPhone ? ` • ${outletPhone}` : ''}
          </p>
        </div>
      )}
    </div>
  );
}
