import { AuditLog } from '../types';
import { DataStore } from './dataStore';

/** Audit entries are written by the backend; the admin portal only reads them. */
export class AuditService {
  public static getAllLogs(): AuditLog[] {
    return DataStore.auditLogs;
  }
}
