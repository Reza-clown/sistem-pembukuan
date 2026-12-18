import { useCallback, useEffect, useState } from 'react';
import { translateErrorMessage } from '../lib/supabaseClient';
import { forceRedirectToLogin, isSessionExpiredError } from '../utils/authSession';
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
      if (isSessionExpiredError(err)) {
        void forceRedirectToLogin('session_expired');
        return null;
      }
      setError(
        translateErrorMessage(err, {
          fallback: 'Gagal memuat pengaturan toko dari database.',
          context: 'OutletSettings Refresh',
        }),
      );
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
        if (isSessionExpiredError(err)) {
          void forceRedirectToLogin('session_expired');
          return;
        }
        setError(
          translateErrorMessage(err, {
            fallback: 'Gagal memuat pengaturan toko dari database.',
            context: 'OutletSettings AutoFetch',
          }),
        );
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
