import { useCallback, useEffect, useState } from 'react';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  fetchOutletSettings,
  getOutletSettings,
  OUTLET_SETTINGS_UPDATED_EVENT,
} from '../services/outletSettingsService';
import { getTaxConfig } from '../services/taxService';

/**
 * Subscribes components to single-store settings & tax config and reloads
 * automatically whenever settings or tax configuration are updated.
 */
export function useOutletSettings({ autoFetch = false } = {}) {
  const [settings, setSettings] = useState(() => getOutletSettings());
  const [taxConfig, setTaxConfig] = useState(() => getTaxConfig());
  const [isLoading, setIsLoading] = useState(false);

  const syncLocal = useCallback(() => {
    setSettings(getOutletSettings());
    setTaxConfig(getTaxConfig());
  }, []);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const fresh = await fetchOutletSettings();
      setSettings(fresh);
      setTaxConfig(getTaxConfig());
      return fresh;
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
    if (!autoFetch) return undefined;

    let active = true;
    fetchOutletSettings()
      .then((fresh) => {
        if (!active) return;
        setSettings(fresh);
        setTaxConfig(getTaxConfig());
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [autoFetch]);

  return {
    settings,
    taxConfig,
    isLoading,
    refresh,
  };
}
