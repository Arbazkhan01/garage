import { ContactMessage, ContactMessageStatus } from '../types';
import { Api } from './apiClient';
import { DataStore } from './dataStore';

export interface ContactFormInput {
  name: string;
  phone: string;
  email?: string;
  message: string;
  /** Honeypot field: must stay empty (bots fill it in). */
  website?: string;
}

/** Website contact form: anyone can send; admins read and follow up. */
export class ContactService {
  public static async send(input: ContactFormInput): Promise<void> {
    await Api.post('/api/contact', { ...input });
  }

  /** Admin only (loaded into DataStore for admins). */
  public static getAll(): ContactMessage[] {
    return DataStore.contactMessages;
  }

  public static async setStatus(id: string, status: ContactMessageStatus): Promise<void> {
    await Api.patch(`/api/contact/${id}`, { status });
    await DataStore.refresh();
  }
}
