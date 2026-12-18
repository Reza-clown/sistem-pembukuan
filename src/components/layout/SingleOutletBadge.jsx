import React, { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import {
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../../services/outletSettingsService';

/**
 * Displays the single store name and code as a static informational badge.
 */
export default function SingleOutletBadge({ lang = 'ID' }) {
  const isId = lang === 'ID';
  const [liveSettings, setLiveSettings] = useState(() => getOutletSettings());

  useEffect(() => {
    const handleSettingsUpdate = (event) => {
      setLiveSettings(event?.detail || getOutletSettings());
    };
    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    return () => {
      window.removeEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsUpdate);
    };
  }, []);

  const storeName =
    liveSettings?.profile?.displayName ||
    liveSettings?.profile?.name ||
    'PumpkinutFood Khas Cepu';
  const storeAddress =
    liveSettings?.profile?.address ||
    'Jl. Giyanti 40, Kali Gagakan, Ngroto, Kec. Cepu, Kabupaten Blora, Jawa Tengah';

  return (
    <div
      title={storeAddress}
      aria-label={isId ? `Toko aktif: ${storeName}` : `Active store: ${storeName}`}
      className="inline-flex min-h-[38px] max-w-full items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card-bg)] px-3 py-1.5 text-xs font-bold text-[var(--app-text-primary)] shadow-2xs"
    >
      <MapPin
        className="h-3.5 w-3.5 shrink-0 text-[var(--app-primary-accent)]"
        aria-hidden="true"
      />
      <span className="truncate whitespace-nowrap">{storeName}</span>
    </div>
  );
}
