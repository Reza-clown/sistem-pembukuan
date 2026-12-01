import { useCallback, useEffect, useState } from 'react';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  fetchOutletSettings,
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../services/outletSettingsService';

/**
 * Subscribes components to single-store settings and reloads
 * automatically whenever settings are updated.
 */
export function useOutletSettings({ autoFetch = false } = {}) {
  const [settings, setSettings] = useState(() => getOutletSettings());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const syncLocal = useCallback(() => {
    setSettings(getOutletSettings());
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      const fresh = await fetchOutletSettings();
      setSettings(fresh);
      return fresh;
    } catch (err) {
      setError(err?.message || 'Gagal memuat pengaturan toko dari database.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const handleSettingsEvent = (event) => {
      if (event?.detail) {
        setSettings(event.detail);
      } else {
        setSettings(getOutletSettings());
      }
    };
    const handleDataSync = (event) => {
      const scope = event?.detail?.scope;
      if (!scope || scope === 'all' || scope === 'storeSettings' || scope === 'reset') {
        syncLocal();
      }
    };

    window.addEventListener(OUTLET_SETTINGS_UPDATED_EVENT, handleSettingsEvent);
    window.addEventListener(DATA_SYNC_EVENT, handleDataSync);
    return () => {
      window.removeEventListener(
        OUTLET_SETTINGS_UPDATED_EVENT,
        handleSettingsEvent,
      );
      window.removeEventListener(DATA_SYNC_EVENT, handleDataSync);
    };
  }, [syncLocal]);

  useEffect(() => {
    if (!autoFetch) return undefined;

    let active = true;
    fetchOutletSettings()
      .then((fresh) => {
        if (!active) return;
        setError('');
        setSettings(fresh);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Gagal memuat pengaturan toko dari database.');
      });

    return () => {
      active = false;
    };
  }, [autoFetch]);

  return {
    settings,
    isLoading,
    error,
    refresh,
  };
}
