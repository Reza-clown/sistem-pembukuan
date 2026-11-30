import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import { BellRing, ChevronRight, X } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from './authStore';
import { NotificationContext } from './notificationStore';
import { normalizeRoleKey } from '../constants/permissions';
import {
  checkAndTriggerTaxDueNotification,
  cleanupOldReadNotifications,
  fetchStoreNotifications,
  formatRelativeTime,
  isNotificationVisibleForRole,
  mapStoreNotification,
  markAllStoreNotificationsAsRead,
  markStoreNotificationAsRead,
} from '../services/notificationService';
import { getOutletSettings } from '../services/outletSettingsService';
import { dbState, emitDataSync } from '../lib/workspaceSync';
import { playNotificationChime } from '../utils/notificationSound';

const DEFAULT_DOCUMENT_TITLE = 'PumpkinutFood';
const TOAST_DURATION_MS = 5000;
const BELL_PULSE_DURATION_MS = 2600;

export function NotificationProvider({ children }) {
  const navigate = useNavigate();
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
  const toastTimersRef = useRef(new Map());
  const bellPulseTimerRef = useRef(null);
  const knownIdsRef = useRef(new Set());

  const clearToastTimer = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
  }, []);

  const dismissToast = useCallback(
    (toastId) => {
      clearToastTimer(toastId);
      setToasts((prev) => prev.filter((t) => t.id !== toastId));
    },
    [clearToastTimer],
  );

  const pushRealtimeToast = useCallback(
    (notif) => {
      if (!notif?.id) return;
      clearToastTimer(notif.id);
      setToasts((prev) =>
        [notif, ...prev.filter((t) => t.id !== notif.id)].slice(0, 3),
      );
      const timer = setTimeout(() => {
        dismissToast(notif.id);
      }, TOAST_DURATION_MS);
      toastTimersRef.current.set(notif.id, timer);
    },
    [clearToastTimer, dismissToast],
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
    if (!isAuthenticated || !user?.id || !supabase) {
      setNotifications([]);
      return [];
    }
    setIsLoading(true);
    try {
      const items = await fetchStoreNotifications({ limit: 50, roleKey });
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
    setNotifications((prev) => {
      const next = prev.map((item) =>
        item.id === notifId
          ? { ...item, isRead: true, unread: false, readAt }
          : item,
      );
      dbState.notifications = next;
      emitDataSync('notifications');
      return next;
    });
    try {
      await markStoreNotificationAsRead(notifId);
    } catch {
      // Abaikan gangguan sementara jaringan; sinkronisasi berikutnya akan menyelaraskan.
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => n.unread).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const readAt = new Date().toISOString();
    setNotifications((prev) => {
      const next = prev.map((item) => ({
        ...item,
        isRead: true,
        unread: false,
        readAt: item.readAt || readAt,
      }));
      dbState.notifications = next;
      emitDataSync('notifications');
      return next;
    });
    try {
      await markAllStoreNotificationsAsRead(unreadIds);
    } catch {
      // Abaikan gangguan sementara jaringan.
    }
  }, [notifications]);

  const openNotification = useCallback(
    async (notif) => {
      if (!notif) return;
      dismissToast(notif.id);
      if (notif.unread) {
        await markAsRead(notif.id);
      }
      if (notif.targetRoute && typeof notif.targetRoute === 'string') {
        navigate(notif.targetRoute);
      }
    },
    [dismissToast, markAsRead, navigate],
  );

  // Pembaruan teks waktu relatif tiap 1 menit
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
    () => (isAuthenticated ? toasts : []),
    [isAuthenticated, toasts],
  );
  const bellPulsing = isAuthenticated && isBellPulsing;

  const unreadCount = useMemo(
    () => formattedNotifications.filter((item) => item.unread).length,
    [formattedNotifications],
  );

  // Indikator jumlah notifikasi belum terbaca di judul tab browser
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

  // Inisialisasi sesi + pembersihan >14 hari + pengingat pajak + subscribe Realtime
  useEffect(() => {
    if (!isAuthenticated || !user?.id || !supabase) {
      initUserIdRef.current = null;
      knownIdsRef.current.clear();
      return undefined;
    }

    let isCancelled = false;

    const initializeAndSubscribe = async () => {
      if (initUserIdRef.current !== user.id) {
        initUserIdRef.current = user.id;
        await cleanupOldReadNotifications();
        if (['owner', 'manager', 'supervisor'].includes(roleKey)) {
          await checkAndTriggerTaxDueNotification();
        }
      }
      if (!isCancelled) {
        await refreshNotifications();
      }
    };

    void initializeAndSubscribe();

    const channel = supabase
      .channel('store-notifications')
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
            const mapped = mapStoreNotification(payload.new);
            if (!mapped || !isNotificationVisibleForRole(mapped, roleKey)) {
              return;
            }
            const isBrandNew = !knownIdsRef.current.has(mapped.id);
            knownIdsRef.current.add(mapped.id);

            setNotifications((prev) => {
              const next = [
                mapped,
                ...prev.filter((item) => item.id !== mapped.id),
              ].slice(0, 50);
              dbState.notifications = next;
              emitDataSync('notifications');
              return next;
            });

            if (isBrandNew && mapped.unread) {
              triggerBellPulse();
              pushRealtimeToast(mapped);

              const settings = getOutletSettings();
              if (settings?.notifications?.soundEnabled !== false) {
                playNotificationChime();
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
                  // Abaikan batasan Notification API browser.
                }
              }
            }
          } else if (eventType === 'UPDATE' && payload.new) {
            const mapped = mapStoreNotification(payload.new);
            if (!mapped) return;
            setNotifications((prev) => {
              const next = isNotificationVisibleForRole(mapped, roleKey)
                ? prev.map((item) => (item.id === mapped.id ? mapped : item))
                : prev.filter((item) => item.id !== mapped.id);
              dbState.notifications = next;
              emitDataSync('notifications');
              return next;
            });
          } else if (eventType === 'DELETE' && payload.old?.id) {
            const deletedId = payload.old.id;
            knownIdsRef.current.delete(deletedId);
            setNotifications((prev) => {
              const next = prev.filter((item) => item.id !== deletedId);
              dbState.notifications = next;
              emitDataSync('notifications');
              return next;
            });
            dismissToast(deletedId);
          }
        },
      )
      .subscribe();

    const timersMap = toastTimersRef.current;
    return () => {
      isCancelled = true;
      void supabase.removeChannel(channel);
      if (bellPulseTimerRef.current) {
        clearTimeout(bellPulseTimerRef.current);
      }
      timersMap.forEach((timer) => clearTimeout(timer));
      timersMap.clear();
    };
  }, [
    isAuthenticated,
    user?.id,
    roleKey,
    refreshNotifications,
    triggerBellPulse,
    pushRealtimeToast,
    dismissToast,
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
      dismissToast,
      openNotification,
      refreshNotifications,
    ],
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}

      {/* Toast Pop-up Real-time saat Notifikasi Baru Masuk */}
      {visibleToasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="pointer-events-none fixed bottom-5 right-4 z-[60] flex w-[calc(100vw-32px)] max-w-sm flex-col gap-2.5 sm:right-5"
        >
          {visibleToasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto app-toast-enter overflow-hidden rounded-2xl border border-[var(--app-primary-border)] bg-[var(--app-surface-elevated)] p-3.5 shadow-xl"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--app-primary-light)] text-[var(--app-primary-accent)]">
                  <BellRing className="h-4 w-4" aria-hidden="true" />
                </span>

                <button
                  type="button"
                  onClick={() => void openNotification(toast)}
                  className="min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-[var(--app-primary-accent)]"
                >
                  <p className="text-xs font-extrabold text-[var(--app-text-primary)]">
                    {toast.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[var(--app-text-secondary)]">
                    {toast.message}
                  </p>
                  <span className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-[var(--app-primary-accent)]">
                    <span>
                      {toast.targetRoute ? 'Buka halaman terkait' : 'Tandai dibaca'}
                    </span>
                    <ChevronRight className="h-3 w-3" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Tutup notifikasi"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--app-text-muted)] transition-colors hover:bg-[var(--app-surface-secondary)] hover:text-[var(--app-text-primary)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </NotificationContext.Provider>
  );
}
