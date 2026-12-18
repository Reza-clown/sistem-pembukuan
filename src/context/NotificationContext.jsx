import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './authStore';
import { isPublicAuthPath } from '../utils/authSession';
import { NotificationContext } from './notificationStore';
import { useTheme } from './themeStore';
import { normalizeRoleKey } from '../constants/permissions';
import { mapProductFromDb } from '../lib/supabaseMappers';
import {
  cleanupOldReadNotifications,
  clearStoreNotifications as clearStoreNotificationsInDb,
  fetchStoreNotifications,
  formatRelativeTime,
  isNotificationVisibleForRole,
  isSuppressedRoutineNotification,
  mapStoreNotification,
  markAllStoreNotificationsAsRead,
  markStoreNotificationAsRead,
  syncProductStockNotificationToDb,
} from '../services/notificationService';
import { getOutletSettings } from '../services/outletSettingsService';
import { PRODUCTS_UPDATED_EVENT } from '../services/productService';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { playNotificationChime } from '../utils/notificationSound';
import {
  buildRealtimeStockPopupPayload,
  buildSessionSummaryStockAlert,
  classifyProductStockAlert,
  evaluateRealtimeProductStockEvent,
  readProductMinStockValue,
  readProductStockValue,
} from '../utils/stockNotifications';
import StockAlertToastStack from '../components/common/StockAlertToastStack';

const DEFAULT_DOCUMENT_TITLE = 'PumpkinutFood';
const TOAST_DURATION_MS = 7000;
const TOAST_EXIT_ANIM_MS = 200;
const BELL_PULSE_DURATION_MS = 2600;
const MAX_VISIBLE_TOASTS = 3;

function getSessionSummaryKey(userId) {
  return `pumpkinut_stock_summary_shown_${userId || 'anon'}`;
}

function hasSessionSummaryBeenShown(userId) {
  try {
    return (
      typeof window !== 'undefined' &&
      window.sessionStorage.getItem(getSessionSummaryKey(userId)) === '1'
    );
  } catch {
    return false;
  }
}

function markSessionSummaryShown(userId) {
  try {
    if (typeof window !== 'undefined' && userId) {
      window.sessionStorage.setItem(getSessionSummaryKey(userId), '1');
    }
  } catch {
    // Ignore storage restrictions
  }
}

function clearSessionSummaryFlag(userId) {
  try {
    if (typeof window !== 'undefined' && userId) {
      window.sessionStorage.removeItem(getSessionSummaryKey(userId));
    }
  } catch {
    // Ignore storage restrictions
  }
}

export function NotificationProvider({ children }) {
  const navigate = useNavigate();
  const { lang } = useTheme();
  const { isAuthenticated, user, userIdentity, session } = useAuth();
  const roleKey = useMemo(
    () =>
      normalizeRoleKey(
        userIdentity?.roleId || session?.role || 'cashier',
      ),
    [userIdentity?.roleId, session?.role],
  );

  const [notifications, setNotifications] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [isBellPulsing, setIsBellPulsing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [relativeNowMs, setRelativeNowMs] = useState(() => Date.now());

  const initUserIdRef = useRef(null);
  const hasSyncedInitialNotifsRef = useRef(false);
  const toastMetaRef = useRef(new Map());
  const closingTimersRef = useRef(new Map());
  const bellPulseTimerRef = useRef(null);
  const knownIdsRef = useRef(new Set());
  const productStockCacheRef = useRef(new Map());
  const langRef = useRef(lang);
  const activeUserIdRef = useRef(user?.id || null);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    activeUserIdRef.current = user?.id || null;
  }, [user?.id]);

  const clearToastTimers = useCallback((id) => {
    const meta = toastMetaRef.current.get(id);
    if (meta?.timerId) {
      clearTimeout(meta.timerId);
    }
    toastMetaRef.current.delete(id);

    const closingTimer = closingTimersRef.current.get(id);
    if (closingTimer) {
      clearTimeout(closingTimer);
      closingTimersRef.current.delete(id);
    }
  }, []);

  const removeToastImmediately = useCallback(
    (toastId) => {
      clearToastTimers(toastId);
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    },
    [clearToastTimers],
  );

  const dismissToast = useCallback(
    (toastId) => {
      if (!toastId) return;
      const meta = toastMetaRef.current.get(toastId);
      if (meta?.timerId) {
        clearTimeout(meta.timerId);
      }
      toastMetaRef.current.delete(toastId);

      if (closingTimersRef.current.has(toastId)) return;

      setToasts((prev) => {
        if (!prev.some((t) => t.id === toastId)) return prev;
        return prev.map((t) =>
          t.id === toastId ? { ...t, isClosing: true } : t,
        );
      });

      const exitTimer = setTimeout(() => {
        closingTimersRef.current.delete(toastId);
        setToasts((prev) => prev.filter((t) => t.id !== toastId));
      }, TOAST_EXIT_ANIM_MS);
      closingTimersRef.current.set(toastId, exitTimer);
    },
    [],
  );

  const pauseToastTimer = useCallback((toastId) => {
    const meta = toastMetaRef.current.get(toastId);
    if (!meta || meta.paused) return;
    if (meta.timerId) {
      clearTimeout(meta.timerId);
      meta.timerId = null;
    }
    const elapsed = Date.now() - meta.startedAt;
    meta.remainingMs = Math.max(800, meta.remainingMs - elapsed);
    meta.paused = true;
  }, []);

  const resumeToastTimer = useCallback(
    (toastId) => {
      const meta = toastMetaRef.current.get(toastId);
      if (!meta || !meta.paused) return;
      meta.paused = false;
      meta.startedAt = Date.now();
      meta.timerId = setTimeout(() => {
        dismissToast(toastId);
      }, meta.remainingMs);
    },
    [dismissToast],
  );

  const pushManagedToast = useCallback(
    (toastItem) => {
      if (!toastItem?.id) return;
      const ownerUserId = activeUserIdRef.current;
      clearToastTimers(toastItem.id);

      setToasts((prev) => {
        const nextEntry = {
          ...toastItem,
          userId: ownerUserId,
          isClosing: false,
        };
        const merged = [
          nextEntry,
          ...prev.filter((t) => t.id !== toastItem.id),
        ];
        if (merged.length > MAX_VISIBLE_TOASTS) {
          const evicted = merged.slice(MAX_VISIBLE_TOASTS);
          evicted.forEach((ev) => clearToastTimers(ev.id));
        }
        return merged.slice(0, MAX_VISIBLE_TOASTS);
      });

      const timerId = setTimeout(() => {
        dismissToast(toastItem.id);
      }, TOAST_DURATION_MS);

      toastMetaRef.current.set(toastItem.id, {
        timerId,
        startedAt: Date.now(),
        remainingMs: TOAST_DURATION_MS,
        paused: false,
      });
    },
    [clearToastTimers, dismissToast],
  );

  const triggerBellPulse = useCallback(() => {
    setIsBellPulsing(true);
    if (bellPulseTimerRef.current) {
      clearTimeout(bellPulseTimerRef.current);
    }
    bellPulseTimerRef.current = setTimeout(() => {
      setIsBellPulsing(false);
    }, BELL_PULSE_DURATION_MS);
  }, []);

  const refreshNotifications = useCallback(async () => {
    const onPublicAuthRoute =
      typeof window !== 'undefined' && isPublicAuthPath(window.location.pathname);
    if (!isAuthenticated || !user?.id || !supabase || onPublicAuthRoute) {
      setNotifications([]);
      return [];
    }
    setIsLoading(true);
    try {
      const items = await fetchStoreNotifications({ limit: 20, roleKey });
      knownIdsRef.current = new Set(items.map((item) => item.id));
      setNotifications(items);
      return items;
    } catch {
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, user?.id, roleKey]);

  const markAsRead = useCallback(async (notifId) => {
    if (!notifId) return;
    const readAt = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notifId
          ? { ...item, isRead: true, unread: false, readAt }
          : item,
      ),
    );
    try {
      await markStoreNotificationAsRead(notifId);
    } catch {
      // Ignore temporary network errors; next sync will reconcile.
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => n.unread).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const readAt = new Date().toISOString();
    setNotifications((prev) =>
      prev.map((item) => ({
        ...item,
        isRead: true,
        unread: false,
        readAt: item.readAt || readAt,
      })),
    );
    try {
      await markAllStoreNotificationsAsRead(unreadIds);
    } catch {
      // Ignore temporary network errors.
    }
  }, [notifications]);

  const clearNotifications = useCallback(async () => {
    const targetIds = notifications.map((n) => n.id).filter(Boolean);
    setNotifications([]);
    setToasts([]);
    knownIdsRef.current.clear();
    toastMetaRef.current.forEach((meta) => {
      if (meta?.timerId) clearTimeout(meta.timerId);
    });
    toastMetaRef.current.clear();
    closingTimersRef.current.forEach((timerId) => clearTimeout(timerId));
    closingTimersRef.current.clear();
    try {
      await clearStoreNotificationsInDb(targetIds);
    } catch {
      // Ignore temporary network errors.
    }
  }, [notifications]);

  const openNotification = useCallback(
    async (notif) => {
      if (!notif) return;
      dismissToast(notif.id);
      if (notif.unread) {
        await markAsRead(notif.id);
      }

      const titleText = notif.titleId || notif.title || '';
      const isStockType =
        notif.type === 'stock' || /stok\s*(menipis|habis)/i.test(titleText);
      const isVoidType =
        notif.type === 'void' || /void|dibatalkan/i.test(titleText);
      const isStaffPendingType =
        notif.type === 'staff_pending' || /menunggu aktif/i.test(titleText);

      if (isStockType) {
        navigate(notif.targetRoute || '/menu-inventaris', {
          state: {
            restockProductId: notif.referenceId || null,
            filterLowStock: true,
            nonce: Date.now(),
          },
        });
        return;
      }

      if (isVoidType) {
        navigate(notif.targetRoute || '/riwayat-transaksi');
        return;
      }

      if (isStaffPendingType) {
        navigate(notif.targetRoute || '/kelola-hak-akses');
        return;
      }

      if (notif.targetRoute && typeof notif.targetRoute === 'string') {
        navigate(notif.targetRoute);
      }
    },
    [dismissToast, markAsRead, navigate],
  );

  const handleRestockFromToast = useCallback(
    (toast) => {
      if (!toast) return;
      dismissToast(toast.id);

      if (toast.productId) {
        const matchingNotif = notifications.find(
          (n) =>
            n.unread &&
            n.type === 'stock' &&
            (n.referenceId === toast.productId ||
              n.dedupKey === `menu-low-stock-${toast.productId}`),
        );
        if (matchingNotif) {
          void markAsRead(matchingNotif.id);
        }
      }

      navigate('/menu-inventaris', {
        state: {
          restockProductId: toast.productId || null,
          filterLowStock: true,
          nonce: Date.now(),
        },
      });
    },
    [dismissToast, markAsRead, navigate, notifications],
  );

  // Relative timestamp refresh every 1 minute
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const intervalId = setInterval(() => {
      setRelativeNowMs(Date.now());
    }, 60000);
    return () => clearInterval(intervalId);
  }, [isAuthenticated]);

  const formattedNotifications = useMemo(() => {
    if (!isAuthenticated) return [];
    return notifications.map((item) => ({
      ...item,
      timeId: formatRelativeTime(item.createdAt, 'ID', relativeNowMs),
      timeEn: formatRelativeTime(item.createdAt, 'EN', relativeNowMs),
    }));
  }, [isAuthenticated, notifications, relativeNowMs]);

  const visibleToasts = useMemo(
    () =>
      isAuthenticated
        ? toasts.filter((t) => !t.userId || t.userId === user?.id)
        : [],
    [isAuthenticated, toasts, user?.id],
  );
  const bellPulsing = isAuthenticated && isBellPulsing;

  const unreadCount = useMemo(
    () => formattedNotifications.filter((item) => item.unread).length,
    [formattedNotifications],
  );

  // Sync unread count badge to browser document title
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    document.title =
      isAuthenticated && unreadCount > 0
        ? `(${unreadCount}) ${DEFAULT_DOCUMENT_TITLE}`
        : DEFAULT_DOCUMENT_TITLE;
    return () => {
      document.title = DEFAULT_DOCUMENT_TITLE;
    };
  }, [isAuthenticated, unreadCount]);

  // Sync notification state changes to workspace cache & Topbar after React commit (never inside setState updater).
  useEffect(() => {
    if (!isAuthenticated) {
      hasSyncedInitialNotifsRef.current = false;
      return;
    }
    if (!hasSyncedInitialNotifsRef.current) {
      hasSyncedInitialNotifsRef.current = true;
      if (notifications.length === 0) return;
    }
    dbState.notifications = notifications;
    emitDataSync('notifications');
  }, [notifications, isAuthenticated]);

  // Global initialization + single Supabase Realtime subscription (store_notifications + menu_items)
  useEffect(() => {
    const onPublicAuthRoute =
      typeof window !== 'undefined' && isPublicAuthPath(window.location.pathname);
    if (!isAuthenticated || !user?.id || !supabase || onPublicAuthRoute) {
      if (initUserIdRef.current) {
        clearSessionSummaryFlag(initUserIdRef.current);
      }
      initUserIdRef.current = null;
      knownIdsRef.current.clear();
      productStockCacheRef.current.clear();
      return undefined;
    }

    let isCancelled = false;
    const currentUserId = user.id;

    const seedProductCacheAndInitialSummary = async () => {
      try {
        let productRows = [];
        const { data, error } = await supabase
          .from('menu_items')
          .select(
            'id, name, stock, stock_qty, min_stock, unit, track_stock, is_active, sales_type',
          )
          .order('catalog_order', { ascending: true });

        if (isCancelled) return;
        if (!error && Array.isArray(data)) {
          productRows = data;
        } else if (Array.isArray(dbState.products)) {
          productRows = dbState.products;
        }

        const nextCache = new Map();
        for (const row of productRows) {
          if (!row?.id) continue;
          nextCache.set(row.id, {
            stock: readProductStockValue(row),
            minStock: readProductMinStockValue(row),
            isActive: row.is_active !== false && row.isActive !== false,
          });
        }
        productStockCacheRef.current = nextCache;

        if (!hasSessionSummaryBeenShown(currentUserId)) {
          markSessionSummaryShown(currentUserId);
          const settings = getOutletSettings();
          if (settings?.notifications?.lowStock !== false) {
            const summaryToast = buildSessionSummaryStockAlert(
              productRows,
              langRef.current,
            );
            if (summaryToast && !isCancelled) {
              pushManagedToast(summaryToast);
            }
          }
        }
      } catch {
        // Ignore non-fatal initial stock summary errors
      }
    };

    const initializeAndSubscribe = async () => {
      if (initUserIdRef.current !== currentUserId) {
        initUserIdRef.current = currentUserId;
        await cleanupOldReadNotifications();
      }
      if (isCancelled) return;
      await Promise.all([
        refreshNotifications(),
        seedProductCacheAndInitialSummary(),
      ]);
    };

    void initializeAndSubscribe();

    const channel = supabase
      .channel(`store-global-realtime-${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'store_notifications',
        },
        (payload) => {
          if (isCancelled) return;
          const eventType = payload.eventType;

          if (eventType === 'INSERT' && payload.new) {
            if (isSuppressedRoutineNotification(payload.new)) {
              return;
            }
            const mapped = mapStoreNotification(payload.new);
            if (!mapped || !isNotificationVisibleForRole(mapped, roleKey)) {
              return;
            }
            const isBrandNew = !knownIdsRef.current.has(mapped.id);
            knownIdsRef.current.add(mapped.id);

            setNotifications((prev) =>
              [mapped, ...prev.filter((item) => item.id !== mapped.id)].slice(0, 20),
            );

            if (isBrandNew && mapped.unread) {
              triggerBellPulse();

              // Product low-stock notifications use the dedicated Stock Alert Pop-up with Restok CTA
              const isMenuStockNotif = String(
                mapped.dedupKey || '',
              ).startsWith('menu-low-stock-');

              if (!isMenuStockNotif) {
                pushManagedToast(mapped);
                const settings = getOutletSettings();
                if (settings?.notifications?.soundEnabled !== false) {
                  playNotificationChime();
                }
              }

              if (
                typeof document !== 'undefined' &&
                document.hidden &&
                typeof window !== 'undefined' &&
                'Notification' in window &&
                window.Notification.permission === 'granted'
              ) {
                try {
                  const desktopAlert = new window.Notification(mapped.title, {
                    body: mapped.message,
                  });
                  desktopAlert.onclick = () => {
                    window.focus();
                    void openNotification(mapped);
                    desktopAlert.close();
                  };
                } catch {
                  // Ignore browser Notification API restrictions
                }
              }
            }
          } else if (eventType === 'UPDATE' && payload.new) {
            if (isSuppressedRoutineNotification(payload.new)) {
              return;
            }
            const mapped = mapStoreNotification(payload.new);
            if (!mapped) return;
            knownIdsRef.current.add(mapped.id);

            setNotifications((prev) => {
              const visible = isNotificationVisibleForRole(mapped, roleKey);
              const filtered = prev.filter((item) => item.id !== mapped.id);
              return visible
                ? [mapped, ...filtered]
                    .sort(
                      (a, b) =>
                        Date.parse(b.createdAt || 0) -
                        Date.parse(a.createdAt || 0),
                    )
                    .slice(0, 20)
                : filtered;
            });

            if (!mapped.unread) {
              dismissToast(mapped.id);
            } else if (payload.old?.is_read === true && mapped.unread) {
              triggerBellPulse();
            }
          } else if (eventType === 'DELETE' && payload.old?.id) {
            const deletedId = payload.old.id;
            knownIdsRef.current.delete(deletedId);
            setNotifications((prev) => prev.filter((item) => item.id !== deletedId));
            dismissToast(deletedId);
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'menu_items',
        },
        (payload) => {
          if (isCancelled) return;
          const eventType = payload.eventType;

          if (eventType === 'DELETE' && payload.old?.id) {
            const deletedProdId = payload.old.id;
            productStockCacheRef.current.delete(deletedProdId);
            dismissToast(`stock-alert-${deletedProdId}`);
            return;
          }

          if (
            (eventType !== 'INSERT' && eventType !== 'UPDATE') ||
            !payload.new?.id
          ) {
            return;
          }

          const row = payload.new;
          const prevCached = productStockCacheRef.current.get(row.id);
          const prevStock =
            eventType === 'INSERT'
              ? null
              : (prevCached?.stock ??
                payload.old?.stock ??
                payload.old?.stock_qty ??
                null);

          const nextStock = readProductStockValue(row);
          const nextMinStock = readProductMinStockValue(row);

          productStockCacheRef.current.set(row.id, {
            stock: nextStock,
            minStock: nextMinStock,
            isActive:
              row.is_active !== false && row.sales_type !== 'inactive',
          });

          const mappedProduct = mapProductFromDb(row);
          if (mappedProduct) {
            const existingList = Array.isArray(dbState.products)
              ? dbState.products
              : [];
            const exists = existingList.some((p) => p.id === mappedProduct.id);
            const nextProducts = exists
              ? existingList.map((p) =>
                  p.id === mappedProduct.id ? mappedProduct : p,
                )
              : [mappedProduct, ...existingList];
            dbState.products = nextProducts;
            emitDataSync('products');
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent(PRODUCTS_UPDATED_EVENT, {
                  detail: nextProducts,
                }),
              );
            }
          }

          const decision = evaluateRealtimeProductStockEvent({
            eventType,
            prevStock,
            nextRow: row,
          });

          if (decision.resolve) {
            dismissToast(`stock-alert-${row.id}`);
            const anyLowRemaining = Array.from(
              productStockCacheRef.current.entries(),
            ).some(([, info]) => {
              if (!info?.isActive || !(info.minStock > 0)) return false;
              const status = classifyProductStockAlert({
                stock: info.stock,
                minStock: info.minStock,
                isActive: info.isActive,
                trackStock: true,
              });
              return status === 'empty' || status === 'low';
            });
            if (!anyLowRemaining) {
              dismissToast('stock-alert-session-summary');
            }
            if (mappedProduct) {
              void syncProductStockNotificationToDb(mappedProduct, {
                previousStock: prevStock,
              });
            }
            return;
          }

          if (decision.trigger) {
            const settings = getOutletSettings();
            if (settings?.notifications?.lowStock !== false) {
              const stockToast = buildRealtimeStockPopupPayload(
                row,
                langRef.current,
              );
              if (stockToast) {
                pushManagedToast(stockToast);
                triggerBellPulse();
                if (settings?.notifications?.soundEnabled !== false) {
                  playNotificationChime();
                }
              }
            }
            if (mappedProduct) {
              void syncProductStockNotificationToDb(mappedProduct, {
                previousStock: prevStock,
              });
            }
          }
        },
      )
      .subscribe();

    const timersMap = toastMetaRef.current;
    const closingMap = closingTimersRef.current;
    return () => {
      isCancelled = true;
      void supabase.removeChannel(channel);
      if (bellPulseTimerRef.current) {
        clearTimeout(bellPulseTimerRef.current);
        bellPulseTimerRef.current = null;
      }
      timersMap.forEach((meta) => {
        if (meta?.timerId) clearTimeout(meta.timerId);
      });
      timersMap.clear();
      closingMap.forEach((timerId) => clearTimeout(timerId));
      closingMap.clear();
    };
  }, [
    isAuthenticated,
    user?.id,
    roleKey,
    refreshNotifications,
    triggerBellPulse,
    pushManagedToast,
    dismissToast,
    removeToastImmediately,
    openNotification,
  ]);

  const value = useMemo(
    () => ({
      notifications: formattedNotifications,
      unreadCount,
      toasts: visibleToasts,
      isBellPulsing: bellPulsing,
      isLoading,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      dismissToast,
      openNotification,
      refreshNotifications,
    }),
    [
      formattedNotifications,
      unreadCount,
      visibleToasts,
      bellPulsing,
      isLoading,
      markAsRead,
      markAllAsRead,
      clearNotifications,
      dismissToast,
      openNotification,
      refreshNotifications,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}

      <StockAlertToastStack
        toasts={visibleToasts}
        lang={lang}
        onDismiss={dismissToast}
        onPauseTimer={pauseToastTimer}
        onResumeTimer={resumeToastTimer}
        onRestock={handleRestockFromToast}
        onOpenNotification={(toast) => void openNotification(toast)}
      />
    </NotificationContext.Provider>
  );
}
