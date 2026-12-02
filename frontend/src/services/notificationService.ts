import { NotificationItem } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

/** Notifications are created by the backend whenever something happens (booking, QC, payment, ...). */
export class NotificationService {
  public static getUserNotifications(_userId?: string): NotificationItem[] {
    return DataStore.notifications;
  }

  public static getUnreadCount(_userId?: string): number {
    return DataStore.notifications.filter((n) => !n.read).length;
  }

  public static async markAsRead(id: string): Promise<void> {
    await Api.post(`/api/notifications/${id}/read`);
    await DataStore.refresh();
  }

  public static async markAllAsRead(_userId?: string): Promise<void> {
    await Api.post('/api/notifications/read-all');
    await DataStore.refresh();
  }
}
