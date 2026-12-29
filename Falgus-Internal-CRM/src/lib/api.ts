// Every call to the server goes through here. Errors come back as { error: { code, message } }.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

let token: string | null = null;
let onLoggedOut: (() => void) | null = null;
export const setToken = (t: string | null) => { token = t; };
export const setLoggedOutHandler = (fn: () => void) => { onLoggedOut = fn; };

export async function api<T = unknown>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 30000);
  try {
    res = await fetch(BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'ngrok-skip-browser-warning': '1',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw new ApiError(0, 'timeout', 'The server took too long to respond');
    }
    throw new ApiError(0, 'offline', 'No internet, or the server is unreachable');
  } finally {
    window.clearTimeout(timeout);
  }
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const e = (data && data.error) || {};
    if (res.status === 401 && token && path !== '/api/auth/login') onLoggedOut?.();
    throw new ApiError(res.status, e.code || 'error', e.message || `Error ${res.status}`);
  }
  return data as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const res = await fetch(BASE + path, {
    method: 'GET',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new ApiError(res.status, 'pdf_error', 'The PDF could not be generated');
  }
  return res.blob();
}
