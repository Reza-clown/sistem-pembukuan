import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  createSeller,
  deleteSeller,
  fetchSellers,
  getSellers,
  updateSeller,
} from '../services/sellerService';

/**
 * Hook terpusat manajemen seller dengan sinkronisasi Supabase Realtime
 * pada tabel `sellers` dan `transactions`.
 */
export function useSellers({
  enabled = true,
  channelKey = 'shared',
  onTransactionsChanged = null,
} = {}) {
  const [sellers, setSellers] = useState(() => getSellers());
  const [loading, setLoading] = useState(false);

  const refreshSellers = useCallback(async ({ force = false } = {}) => {
    try {
      const list = await fetchSellers({ force });
      setSellers(list);
      return list;
    } catch {
      const fallback = getSellers();
      setSellers(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;

    let active = true;
    const handleSync = (event) => {
      if (!active) return;
      const scope = event?.detail?.scope;
      if (
        !scope ||
        scope === 'all' ||
        scope === 'bootstrap' ||
        scope === 'sellers' ||
        scope === 'transactions'
      ) {
        setSellers([...getSellers()]);
      }
      if (
        typeof onTransactionsChanged === 'function' &&
        (scope === 'transactions' || scope === 'all')
      ) {
        onTransactionsChanged();
      }
    };

    window.addEventListener(DATA_SYNC_EVENT, handleSync);

    let channel = null;
    if (supabase) {
      channel = supabase
        .channel(`sellers-realtime-${channelKey}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'sellers' },
          async () => {
            if (!active) return;
            await refreshSellers({ force: true });
          },
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'transactions' },
          () => {
            if (!active) return;
            if (typeof onTransactionsChanged === 'function') {
              onTransactionsChanged();
            }
          },
        )
        .subscribe();
    }

    const timer = setTimeout(() => {
      if (!active) return;
      if (getSellers().length === 0) {
        setLoading(true);
      }
      refreshSellers({ force: true }).finally(() => {
        if (active) setLoading(false);
      });
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener(DATA_SYNC_EVENT, handleSync);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [enabled, channelKey, onTransactionsChanged, refreshSellers]);

  const addSeller = useCallback(async (payload, lang = 'ID') => {
    const created = await createSeller(payload, lang);
    setSellers([...getSellers()]);
    return created;
  }, []);

  const editSeller = useCallback(async (sellerId, payload, lang = 'ID') => {
    const updated = await updateSeller(sellerId, payload, lang);
    setSellers([...getSellers()]);
    return updated;
  }, []);

  const removeSeller = useCallback(async (sellerId, lang = 'ID') => {
    await deleteSeller(sellerId, lang);
    setSellers([...getSellers()]);
    return true;
  }, []);

  return {
    sellers,
    loading,
    refreshSellers,
    addSeller,
    editSeller,
    removeSeller,
  };
}
