import { createContext, useContext } from 'react';

export const NotificationContext = createContext(null);

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    return {
      notifications: [],
      unreadCount: 0,
      toasts: [],
      isBellPulsing: false,
      isLoading: false,
      markAsRead: async () => {},
      markAllAsRead: async () => {},
      dismissToast: () => {},
      openNotification: async () => {},
      refreshNotifications: async () => [],
    };
  }
  return ctx;
}
