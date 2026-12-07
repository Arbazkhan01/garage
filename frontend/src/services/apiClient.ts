/**
 * Thin fetch wrapper for the TORQX backend (backend/ - FastAPI).
 * Base URL comes from VITE_API_URL (see .env.example), default http://127.0.0.1:8000.
 */
const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) || 'http://127.0.0.1:8000').replace(/\/$/, '');
import type { AdvanceRequirement, PastDue } from '../types';

const TOKEN_KEY = 'torqx_token';

export class ApiError extends Error {
  status: number;
  /** Machine-readable reason, e.g. 'DUE_NEEDS_APPROVAL' (the car can't go: money owed without credit). */
  code?: string;
  /** With DUE_NEEDS_APPROVAL: the amount still owed. */
  uncovered?: number;
  /** With DUE_NEEDS_APPROVAL: this bill plus the customer's old dues, and those old bills. */
  totalOwed?: number;
  pastDues?: PastDue[];
  /** With ADVANCE_NEEDED: what must be paid before work starts. */
  requirement?: AdvanceRequirement;
  constructor(message: string, status: number, body?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    if (typeof body?.code === 'string') this.code = body.code;
    if (typeof body?.uncovered === 'number') this.uncovered = body.uncovered;
    if (typeof body?.totalOwed === 'number') this.totalOwed = body.totalOwed;
    if (Array.isArray(body?.pastDues)) this.pastDues = body.pastDues;
    if (body?.code === 'ADVANCE_NEEDED') this.requirement = body as AdvanceRequirement;
  }
}

type Json = Record<string, any> | any[] | null;
let unauthorizedHandler: (() => void) | null = null;

function messageFrom(body: any, fallback: string): string {
  const detail = body?.detail;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    // FastAPI validation errors: [{loc: [...], msg: '...'}]
    return detail
      .map((d) => {
        const field = Array.isArray(d.loc) ? d.loc.filter((p: any) => p !== 'body').join('.') : '';
        return field ? `${field}: ${d.msg}` : d.msg;
      })
      .join('; ');
  }
  return fallback;
}

async function request<T>(method: string, path: string, body?: Json, query?: Record<string, any>): Promise<T> {
  const url = new URL(`${API_URL}${path}`);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    });
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = Api.getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url.toString(), { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(`Cannot reach the server at ${API_URL}. Is the backend running?`, 0);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && token) unauthorizedHandler?.(); // expired / invalid session
    throw new ApiError(messageFrom(data, `Request failed (${res.status})`), res.status, data);
  }
  return data as T;
}

export const Api = {
  baseUrl: API_URL,
  getToken: (): string | null => localStorage.getItem(TOKEN_KEY),
  setToken: (token: string | null) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY)),
  onUnauthorized: (fn: () => void) => {
    unauthorizedHandler = fn;
  },
  get: <T = any>(path: string, query?: Record<string, any>) => request<T>('GET', path, undefined, query),
  post: <T = any>(path: string, body: Json = {}) => request<T>('POST', path, body),
  put: <T = any>(path: string, body: Json = {}) => request<T>('PUT', path, body),
  patch: <T = any>(path: string, body: Json = {}) => request<T>('PATCH', path, body),
  delete: <T = any>(path: string) => request<T>('DELETE', path),
  /** A PDF from the API (with the login token) as a File named `fileName`. */
  pdf: async (path: string, fileName: string): Promise<File> => {
    const token = Api.getToken();
    let res: Response;
    try {
      res = await fetch(`${API_URL}${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    } catch {
      throw new ApiError('Cannot reach the server to make the PDF.', 0);
    }
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      throw new ApiError(messageFrom(body, `Could not make the PDF (${res.status})`), res.status, body);
    }
    return new File([await res.blob()], fileName, { type: 'application/pdf' });
  },
};

/** Save a file to the user's downloads. */
export function saveFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Human-readable message for any thrown value (for alerts / toasts). */
export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
}

/** Show an error to the user via the global toast (App listens for 'torqx:toast'). */
export function showToast(message: string): void {
  window.dispatchEvent(new CustomEvent('torqx:toast', { detail: message }));
}

export function reportError(err: unknown): void {
  console.error(err);
  showToast(errorMessage(err));
}
