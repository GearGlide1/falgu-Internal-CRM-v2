// Holds the login, the language and everything this login may see.
// After every change the app reloads /api/bootstrap, so all screens stay in step with the server.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setLoggedOutHandler, setToken, ApiError } from './api';
import { translate, type Lang } from './i18n';
import type { Bootstrap, User } from './types';

type Ctx = {
  ready: boolean; user: User | null; data: Bootstrap | null; loading: boolean; error: string | null;
  online: boolean; lang: Lang; setLang: (l: Lang) => void; t: (key: string, vars?: Record<string, string | number>) => string;
  errText: (e: unknown) => string;
  login: (identifier: string, password: string, keep: boolean) => Promise<void>; logout: () => void; refresh: () => Promise<boolean>;
};
const C = createContext<Ctx | null>(null);
const TOKEN_KEY = 'fcp.token', LANG_KEY = 'fcp.lang';

const readToken = () => {
  try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY); } catch { return null; }
};
const writeToken = (v: string | null, keep: boolean) => {
  try {
    localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY);
    if (v) (keep ? localStorage : sessionStorage).setItem(TOKEN_KEY, v);
  } catch { /* private mode */ }
};

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [data, setData] = useState<Bootstrap | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  const [lang, setLangState] = useState<Lang>(() => {
    try { const l = localStorage.getItem(LANG_KEY); if (l === 'hi' || l === 'en') return l; } catch { /* ignore */ }
    return 'en';
  });

  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
  const errText = useCallback((e: unknown) => {
    if (e instanceof ApiError) {
      if (e.code === 'offline') return translate(lang, 'cantReach');
      if (e.code === 'timeout') return 'The server took too long to respond. Please try again.';
      if (e.status === 404) return 'The sign-in API is unavailable. Please restart the app server.';
      if (e.code === 'bad_password' || e.code === 'wrong_team') return translate(lang, 'badLogin');
      return e.message;
    }
    return e instanceof Error ? e.message : String(e);
  }, [lang]);

  useEffect(() => {
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  useEffect(() => { document.documentElement.dataset.lang = lang; document.documentElement.lang = lang; }, [lang]);

  const clear = useCallback(() => { setToken(null); setUser(null); setData(null); setError(null); writeToken(null, true); }, []);

  const refresh = useCallback(async (): Promise<boolean> => {
    setLoading(true); setError(null);
    try {
      const b = await api<Bootstrap>('GET', '/api/bootstrap');
      setData(b); setUser(b.user);
      return true;
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 401)) setError(errText(e));
      return false;
    } finally { setLoading(false); }
  }, [errText]);

  useEffect(() => {
    setLoggedOutHandler(clear);
    (async () => {
      const tok = readToken();
      if (tok) {
        setToken(tok);
        try { const b = await api<Bootstrap>('GET', '/api/bootstrap'); setData(b); setUser(b.user); }
        catch (e) { if (e instanceof ApiError && e.status === 401) clear(); else setError(errText(e)); }
      }
      setReady(true);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = useCallback(async (identifier: string, password: string, keep: boolean) => {
    const trimmed = identifier.trim();
    const isEmail = trimmed.includes('@');
    const payload = isEmail
      ? { phone: trimmed, email: trimmed.toLowerCase(), password }
      : { phone: trimmed, password };
    const r = await api<{ token: string; user: User }>('POST', '/api/auth/login', payload);
    setToken(r.token); writeToken(r.token, keep); setUser(r.user);
    await refresh();
  }, [refresh]);

  const logout = useCallback(() => { clear(); }, [clear]);
  const setLang = useCallback((l: Lang) => { setLangState(l); try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ } }, []);

  const value = useMemo(() => ({ ready, user, data, loading, error, online, lang, setLang, t, errText, login, logout, refresh }),
    [ready, user, data, loading, error, online, lang, setLang, t, errText, login, logout, refresh]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useSession() {
  const c = useContext(C);
  if (!c) throw new Error('useSession outside SessionProvider');
  return c;
}
