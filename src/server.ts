import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}


// ── Server-side gate for /admin ─────────────────────────────────────────────
// Runs before SSR: without a Supabase session cookie whose access token
// validates against Supabase Auth AND whose profiles.role (read under RLS
// with the user's own token) is admin/superadmin, /admin never renders.
function parseCookies(header: string | null): Map<string, string> {
  const cookies = new Map<string, string>();
  if (!header) return cookies;
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    const name = part.slice(0, eq).trim();
    try { cookies.set(name, decodeURIComponent(part.slice(eq + 1).trim())); } catch { /* ignore */ }
  }
  return cookies;
}

function sessionAccessToken(cookies: Map<string, string>): string | null {
  for (const [name, value] of cookies) {
    if (!/^sb-.+-auth-token$/.test(name)) continue;
    let raw = value;
    if (raw.startsWith('chunked:')) {
      const count = Number(raw.slice('chunked:'.length));
      if (!Number.isInteger(count) || count < 1 || count > 10) return null;
      raw = '';
      for (let i = 0; i < count; i += 1) {
        const chunk = cookies.get(`${name}.${i}`);
        if (chunk === undefined) return null;
        raw += chunk;
      }
    }
    try {
      const session = JSON.parse(raw);
      if (typeof session?.access_token === 'string' && session.access_token) {
        return session.access_token;
      }
    } catch { return null; }
  }
  return null;
}

async function isAuthorizedAdmin(request: Request): Promise<boolean> {
  const supabaseUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '').trim();
  if (!supabaseUrl || !anonKey) return false; // fail closed

  const token = sessionAccessToken(parseCookies(request.headers.get('cookie')));
  if (!token) return false;

  const headers = { apikey: anonKey, Authorization: `Bearer ${token}` };
  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, { headers });
    if (!userRes.ok) return false;
    const user = (await userRes.json()) as { id?: string };
    if (!user?.id) return false;

    const profileRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?select=role&id=eq.${encodeURIComponent(user.id)}`,
      { headers: { ...headers, Accept: 'application/json' } },
    );
    if (!profileRes.ok) return false;
    const rows = (await profileRes.json()) as Array<{ role?: string }>;
    const role = rows?.[0]?.role;
    return role === 'admin' || role === 'superadmin';
  } catch {
    return false; // fail closed on any network/parse error
  }
}

function redirectToLogin(request: Request): Response {
  const url = new URL('/login', request.url);
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), 'Cache-Control': 'no-store' },
  });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      if (!(await isAuthorizedAdmin(request))) {
        return redirectToLogin(request);
      }
    }
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
