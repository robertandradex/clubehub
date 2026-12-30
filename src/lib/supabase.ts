import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Fail closed: without real credentials every auth/data request fails.
// There is no demo/local fallback account or database.
const effectiveUrl = isSupabaseConfigured ? supabaseUrl : 'https://invalid.supabase.co';
const effectiveKey = isSupabaseConfigured ? supabaseAnonKey : 'invalid-anon-key';

const CHUNK_SIZE = 3000;

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${name}=`;
  for (const part of document.cookie.split('; ')) {
    if (part.startsWith(prefix)) {
      try { return decodeURIComponent(part.slice(prefix.length)); } catch { return null; }
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${secure}`;
}

/**
 * Session storage in cookies (chunked when needed) so the server entry
 * (src/server.ts) can validate the session + admin role before rendering
 * /admin. The cookie is not a trust boundary by itself: the server always
 * revalidates the access token against Supabase Auth and checks the
 * profiles.role row under RLS with the user's own token.
 */
const cookieStorage = {
  getItem(key: string): string | null {
    const direct = readCookie(key);
    if (direct !== null && !direct.startsWith('chunked:')) return direct;
    if (direct === null) {
      try { return window.localStorage.getItem(key); } catch { return null; }
    }
    const count = Number(direct.slice('chunked:'.length));
    if (!Number.isInteger(count) || count < 1 || count > 10) return null;
    let value = '';
    for (let i = 0; i < count; i += 1) {
      const chunk = readCookie(`${key}.${i}`);
      if (chunk === null) return null;
      value += chunk;
    }
    return value;
  },
  setItem(key: string, value: string): void {
    const maxAge = 60 * 60 * 24 * 30;
    // Clear any previous chunked value first.
    const previous = readCookie(key);
    if (previous?.startsWith('chunked:')) {
      const count = Number(previous.slice('chunked:'.length)) || 0;
      for (let i = 0; i < count; i += 1) writeCookie(`${key}.${i}`, '', 0);
    }
    if (value.length <= CHUNK_SIZE) {
      writeCookie(key, value, maxAge);
    } else {
      const chunks = Math.ceil(value.length / CHUNK_SIZE);
      writeCookie(key, `chunked:${chunks}`, maxAge);
      for (let i = 0; i < chunks; i += 1) {
        writeCookie(`${key}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE), maxAge);
      }
    }
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  },
  removeItem(key: string): void {
    const previous = readCookie(key);
    if (previous?.startsWith('chunked:')) {
      const count = Number(previous.slice('chunked:'.length)) || 0;
      for (let i = 0; i < count; i += 1) writeCookie(`${key}.${i}`, '', 0);
    }
    writeCookie(key, '', 0);
    try { window.localStorage.removeItem(key); } catch { /* ignore */ }
  },
};

// Kill any legacy demo session/database left in this browser.
if (typeof window !== 'undefined') {
  try {
    window.localStorage.removeItem('clubehub_demo_db_v1');
    window.localStorage.removeItem('clubehub_demo_session_v1');
  } catch { /* ignore */ }
}

export const supabase: SupabaseClient = createClient(effectiveUrl, effectiveKey, {
  auth: {
    storage: cookieStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const ADMIN_ROLES = ['admin', 'superadmin'] as const;

export function isAdminRole(role: unknown): boolean {
  return role === 'admin' || role === 'superadmin';
}
