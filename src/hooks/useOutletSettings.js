import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/authStore';
import { DATA_SYNC_EVENT, dbState } from '../lib/workspaceSync';
import {
  fetchOutletSettings,
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../services/outletSettingsService';
import { getTaxConfig } from '../services/taxService';

/**
 * Subscribes components to active outlet_settings & tax_configs and reloads
 * automatically whenever the selected outlet changes or settings are updated.
 */
export function useOutletSettings({ autoFetch = false } = {}) {
  const { activeOutlet, session } = useAuth();
  const outletId =
    activeOutlet?.id || session?.outletId || dbState.activeOutletId || 'OUTLET-001';

  const [settings, setSettings] = useState(() => getOutletSettings());
  const [taxConfig, setTaxConfig] = useState(() => getTaxConfig());
  const [isLoading, setIsLoading] = useState(false);

  const syncLocal = useCallback(() => {
    setSettings(getOutletSettings());
    setTaxConfig(getTaxConfig());
  }, []);

  const refresh = useCallback(
    async (targetOutletId = outletId) => {
      setIsLoading(true);
      try {
        const fresh = await fetchOutletSettings(targetOutletId);
        setSettings(fresh);
        setTaxConfig(getTaxConfig());
        return fresh;
      } finally {
        setIsLoading(false);
      }
    },
    [outletId],
  );

  useEffect(() => {
    const handleSettingsEvent = (event) => {
      if (event?.detail) {
        setSettings(event.detail);
      } else {
        setSettings(getOutletSettings());
      }
      setTaxConfig(getTaxConfig());
    };
    const handleDataSync = () => syncLocal();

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
    if (!outletId) return undefined;
    const needsSync =
      autoFetch ||
      (dbState.outletSettings?.outletId && dbState.outletSettings.outletId !== outletId);
    if (!needsSync) return undefined;

    let active = true;
    fetchOutletSettings(outletId)
      .then((fresh) => {
        if (!active) return;
        setSettings(fresh);
        setTaxConfig(getTaxConfig());
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [outletId, autoFetch]);

  return {
    outletId,
    settings,
    taxConfig,
    isLoading,
    refresh,
  };
}
