import { beforeEach, describe, expect, it, vi } from 'vitest';

type Call = { url: string; init: RequestInit };

function setupGlobals(initialStore: Record<string, string> = {}) {
  const store: Record<string, string> = { ...initialStore };
  const calls: Call[] = [];
  const cookie = { value: '' };
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (k in store ? store[k] : null),
    setItem: (k: string, v: string) => { store[k] = String(v); },
    removeItem: (k: string) => { delete store[k]; },
  });
  vi.stubGlobal('document', {
    get cookie() { return cookie.value; },
    set cookie(v: string) { cookie.value = v; },
  });
  return { store, calls, cookie };
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const loginBody = (mode: 'cookie' | 'bearer') => ({
  message: 'ok',
  access_token: mode === 'cookie' ? null : 'secret-token',
  auth_mode: mode,
  user: { id: 1, name: 'u', email: 'u@x.com', role: 'company_owner', tenant_id: 't1' },
  tenant: { id: 't1', name: 'T' },
});

describe('cookie-based web auth', () => {
  beforeEach(() => { vi.resetModules(); vi.unstubAllGlobals(); });

  it('logs in without ever storing a token and sends credentials + XSRF header', async () => {
    const { store, calls, cookie } = setupGlobals({ garmentos_auth_token: 'legacy-token' });
    vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      if (url.endsWith('/auth/csrf-cookie')) { cookie.value = 'XSRF-TOKEN=abc%3D'; return new Response(null, { status: 204 }); }
      return jsonResponse(loginBody('cookie'));
    }));
    const { api } = await import('./client');

    expect(api.isAuthenticated()).toBe(false); // legacy token purged, user must sign in again
    expect(store.garmentos_auth_token).toBeUndefined();

    await api.auth.login({ email: 'u@x.com', password: 'pw' });

    expect(api.isAuthenticated()).toBe(true);
    expect(Object.values(store).join('|')).not.toContain('secret-token');
    expect(store.garmentos_auth_token).toBeUndefined();
    const loginCall = calls.find((c) => c.url.endsWith('/auth/login'))!;
    expect(loginCall.init.credentials).toBe('include');
    expect((loginCall.init.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('abc=');
    expect((loginCall.init.headers as Record<string, string>)['Authorization']).toBeUndefined();
  });

  it('refuses a bearer-mode login (site not in SANCTUM_STATEFUL_DOMAINS) instead of storing the token', async () => {
    const { store, cookie } = setupGlobals();
    cookie.value = 'XSRF-TOKEN=abc';
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(loginBody('bearer'))));
    const { api } = await import('./client');

    await expect(api.auth.login({ email: 'u@x.com', password: 'pw' })).rejects.toMatchObject({ errorCode: 'SessionNotCookie' });
    expect(api.isAuthenticated()).toBe(false);
    expect(Object.values(store).join('|')).not.toContain('secret-token');
  });
});
