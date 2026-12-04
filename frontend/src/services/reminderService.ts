import { ReminderRow, ReminderStage } from '../types';
import { Api } from './apiClient';

/** Payment reminders: today's WhatsApp list, marking one as sent, and customers to call personally (invoices.manage). */
export class ReminderService {
  static today(): Promise<ReminderRow[]> {
    return Api.get<ReminderRow[]>('/api/dues/reminders/today');
  }

  /** Staff sent the WhatsApp message. Sending it twice the same day logs it once. */
  static markSent(customerKey: string, stage: ReminderStage): Promise<{ added: number }> {
    return Api.post<{ added: number }>('/api/dues/reminders', { customerKey, stage });
  }

  static callList(): Promise<ReminderRow[]> {
    return Api.get<ReminderRow[]>('/api/dues/call-list');
  }
}

/** wa.me link with the reminder text filled in (Indian numbers: last 10 digits). */
export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/91${phone.replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent(text)}`;

export const STAGE_LABEL: Record<ReminderStage, string> = {
  due_tomorrow: 'Due tomorrow',
  due_today: 'Due today',
  overdue: 'Late',
  final: 'Final reminder',
};
