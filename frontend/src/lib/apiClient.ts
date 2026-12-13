import { supabaseClient } from './supabaseClient';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:4000';

export const isBackendApiConfigured = Boolean(
  import.meta.env.VITE_API_BASE_URL && !String(import.meta.env.VITE_API_BASE_URL).includes('your-')
);

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!isBackendApiConfigured) {
    throw new TypeError('Backend API URL is not configured; falling back to Supabase direct client.');
  }

  const headers = new Headers(init.headers);
  headers.set('X-Requested-With', 'XMLHttpRequest');

  // Attach unique idempotency request_id on all mutating calls
  const method = (init.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD' && !headers.has('X-Request-Id')) {
    const requestId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    headers.set('X-Request-Id', requestId);
  }

  if (supabaseClient) {
    const { data } = await supabaseClient.auth.getSession();
    if (data.session?.access_token) {
      headers.set('Authorization', `Bearer ${data.session.access_token}`);
    }
  }

  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `API request failed (${response.status})`);
  }

  return (await response.json()) as T;
}
