import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import { DATA_SYNC_EVENT } from '../lib/workspaceSync';
import {
  createCustomer,
  deleteCustomer,
  fetchCustomers,
  getCustomers,
  updateCustomer,
} from '../services/customerService';

/**
 * Hook terpusat manajemen pelanggan dengan sinkronisasi Supabase Realtime
 * pada tabel `customers` dan `transactions`.
 */
export function useCustomers({
  enabled = true,
  channelKey = 'shared',
  onTransactionsChanged = null,
} = {}) {
  const [customers, setCustomers] = useState(() => getCustomers());
  const [loading, setLoading] = useState(false);

  const refreshCustomers = useCallback(async ({ force = false } = {}) => {
    try {
      const list = await fetchCustomers({ force });
      setCustomers(list);
      return list;
    } catch {
      const fallback = getCustomers();
      setCustomers(fallback);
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
        scope === 'customers' ||
        scope === 'transactions'
      ) {
        setCustomers([...getCustomers()]);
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
        .channel(`customers-realtime-${channelKey}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'customers' },
          async () => {
            if (!active) return;
            await refreshCustomers({ force: true });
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
      if (getCustomers().length === 0) {
        setLoading(true);
      }
      refreshCustomers({ force: true }).finally(() => {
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
  }, [enabled, channelKey, refreshCustomers, onTransactionsChanged]);

  return {
    customers,
    loading,
    refreshCustomers,
    createCustomer,
    updateCustomer,
    deleteCustomer,
  };
}
