'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURRENCY_SPECS,
  DEFAULT_FX_RATES,
  convertFromUsdCents,
  formatCurrencyFromUsdCents,
  getLocaleDirection,
  localMinorToUsdCents,
  pickLocalizedPair,
  resolveEffectiveFeeSchedule,
  type ActivePortalRole,
  type CurrencyCode,
  type CurrencySpec,
  type FormattedCurrencyConversion,
  type FxRateMap,
  type LocaleCode,
  type ResolvedFeeSchedule,
  type TextDirection,
  type ThemeMode,
  type UserSession,
} from '@trucker-os/shared-contracts';
import { AppShell } from '../components/AppShell';
import { FeedbackAndSafetyProvider } from './FeedbackAndSafetyContext';

export type Locale = LocaleCode;
export type Currency = CurrencyCode;
export type { ThemeMode, UserSession, FxRateMap };

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

/**
 * Joins an API base URL (e.g. `/api`) and path without duplicating `/api/`.
 */
export function buildApiUrl(base: string, path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedBase = base.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (
    normalizedBase &&
    (normalizedPath === normalizedBase || normalizedPath.startsWith(`${normalizedBase}/`))
  ) {
    return normalizedPath;
  }
  if (normalizedBase.endsWith('/api') && normalizedPath.startsWith('/api/')) {
    return `${normalizedBase}${normalizedPath.slice(4)}`;
  }
  return `${normalizedBase}${normalizedPath}`;
}

interface TruckerContextValue {
  locale: LocaleCode;
  setLocale: (l: LocaleCode) => void;
  dir: TextDirection;
  isAr: boolean;
  t: (en: string, ar: string) => string;
  currency: CurrencyCode;
  setCurrency: (c: CurrencyCode) => void;
  currencySpec: CurrencySpec;
  fxRates: FxRateMap;
  updateFxRates: (partial: Partial<FxRateMap>) => void;
  formatMoney: (usdCents: number, overrideCurrency?: CurrencyCode) => string;
  formatCents: (usdCents: number, overrideCurrency?: CurrencyCode) => string;
  convertMoney: (usdCents: number, targetCurrency?: CurrencyCode) => FormattedCurrencyConversion;
  toUsdCents: (localMinor: number, sourceCurrency?: CurrencyCode) => number;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  user: UserSession | null;
  authLoading: boolean;
  setUser: (u: UserSession | null) => void;
  setSession: (u: UserSession | null, token?: string | null) => void;
  logout: () => Promise<void>;
  refreshSession: () => Promise<UserSession | null>;
  switchActiveRole: (role: ActivePortalRole) => Promise<{ ok: boolean; redirectPath?: string; detail?: string }>;
  feeSchedule: ResolvedFeeSchedule;
  refreshFeeSchedule: () => Promise<void>;
  authFetch: (path: string, init?: RequestInit) => Promise<Response>;
  apiBase: string;
}

const Ctx = createContext<TruckerContextValue | null>(null);

export function TruckerProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>('ar');
  const [currency, setCurrencyState] = useState<CurrencyCode>('USD');
  const [theme, setThemeState] = useState<ThemeMode>('dark');
  const [fxRates, setFxRatesState] = useState<FxRateMap>(DEFAULT_FX_RATES);
  const [user, setUserState] = useState<UserSession | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [feeSchedule, setFeeSchedule] = useState<ResolvedFeeSchedule>(() =>
    resolveEffectiveFeeSchedule({})
  );
  // Session token lives strictly in JS/React memory (never persisted to localStorage)
  const accessTokenRef = useRef<string | null>(null);
  const apiBase = API_BASE_URL;

  const authFetch = useCallback(
    async (path: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (accessTokenRef.current && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${accessTokenRef.current}`);
      }
      if (!headers.has('X-Requested-With')) {
        headers.set('X-Requested-With', 'XMLHttpRequest');
      }
      const url = buildApiUrl(apiBase, path);
      if (typeof window !== 'undefined' && !path.includes('security/session-config')) {
        window.dispatchEvent(new CustomEvent('trucker:activity'));
      }
      return fetch(url, {
        ...init,
        headers,
        credentials: 'include',
      });
    },
    [apiBase]
  );

  // Hydrate UI preferences from URL ?lang= or localStorage (clean up any legacy stored user objects)
  useEffect(() => {
    try {
      const urlLang =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('lang')
          : null;
      if (urlLang === 'ar' || urlLang === 'en') {
        setLocaleState(urlLang);
        localStorage.setItem('trucker_locale', urlLang);
      } else {
        const savedLocale = localStorage.getItem('trucker_locale');
        if (savedLocale === 'ar' || savedLocale === 'en') setLocaleState(savedLocale);
      }

      const savedCurrency = localStorage.getItem('trucker_currency') as CurrencyCode | null;
      if (savedCurrency && savedCurrency in CURRENCY_SPECS) setCurrencyState(savedCurrency);

      const savedTheme = localStorage.getItem('trucker_theme') as ThemeMode | null;
      if (savedTheme === 'dark' || savedTheme === 'light' || savedTheme === 'desert') {
        setThemeState(savedTheme);
      }

      const savedFx = localStorage.getItem('trucker_fx_rates');
      if (savedFx) {
        const parsed = JSON.parse(savedFx) as Partial<FxRateMap>;
        setFxRatesState((prev) => ({
          USD: 1,
          SAR: Number(parsed.SAR) > 0 ? Number(parsed.SAR) : prev.SAR,
          YER_ADEN: Number(parsed.YER_ADEN) > 0 ? Number(parsed.YER_ADEN) : prev.YER_ADEN,
          YER_SANAA: Number(parsed.YER_SANAA) > 0 ? Number(parsed.YER_SANAA) : prev.YER_SANAA,
        }));
      }

      // Remove legacy insecure localStorage user cache if present
      localStorage.removeItem('trucker_user');
    } catch {
      // Ignore storage errors in restricted frames
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<UserSession | null> => {
    try {
      const res = await authFetch('/v2/auth/me?optional=1');
      if (!res.ok) {
        setUserState(null);
        accessTokenRef.current = null;
        return null;
      }
      const data = await res.json();
      if (data?.authenticated && data?.user) {
        const nextUser = data.user as UserSession;
        setUserState(nextUser);
        return nextUser;
      }
      setUserState(null);
      accessTokenRef.current = null;
      return null;
    } catch {
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [authFetch]);

  // Verify active server-side session on boot
  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const refreshFeeSchedule = useCallback(async () => {
    try {
      const res = await authFetch('/v2/platform/pricing/effective');
      if (!res.ok) return;
      const data = (await res.json()) as { feeSchedule?: ResolvedFeeSchedule };
      if (data?.feeSchedule) {
        setFeeSchedule(data.feeSchedule);
      }
    } catch {
      // Keep default/cached schedule gracefully
    }
  }, [authFetch]);

  // Hydrate live tier-aware fee schedule on boot and whenever active tenant changes
  useEffect(() => {
    void refreshFeeSchedule();
  }, [refreshFeeSchedule, user?.tenant_slug, user?.id]);

  // Sync live FX rates from backend oracle
  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/v2/fx/rates`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: Record<string, { rate_per_usd?: number | string }> | null) => {
        if (!active || !data) return;
        setFxRatesState((prev) => ({
          USD: 1,
          SAR: Number(data.SAR?.rate_per_usd) > 0 ? Number(data.SAR?.rate_per_usd) : prev.SAR,
          YER_ADEN:
            Number(data.YER_ADEN?.rate_per_usd) > 0
              ? Number(data.YER_ADEN?.rate_per_usd)
              : prev.YER_ADEN,
          YER_SANAA:
            Number(data.YER_SANAA?.rate_per_usd) > 0
              ? Number(data.YER_SANAA?.rate_per_usd)
              : prev.YER_SANAA,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
    try {
      localStorage.setItem('trucker_locale', next);
    } catch {}
  }, []);

  const setCurrency = useCallback((next: CurrencyCode) => {
    setCurrencyState(next);
    try {
      localStorage.setItem('trucker_currency', next);
    } catch {}
  }, []);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    try {
      localStorage.setItem('trucker_theme', next);
    } catch {}
  }, []);

  const updateFxRates = useCallback((partial: Partial<FxRateMap>) => {
    setFxRatesState((prev) => {
      const next: FxRateMap = {
        USD: 1,
        SAR: Number(partial.SAR) > 0 ? Number(partial.SAR) : prev.SAR,
        YER_ADEN: Number(partial.YER_ADEN) > 0 ? Number(partial.YER_ADEN) : prev.YER_ADEN,
        YER_SANAA: Number(partial.YER_SANAA) > 0 ? Number(partial.YER_SANAA) : prev.YER_SANAA,
      };
      try {
        localStorage.setItem('trucker_fx_rates', JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  const setSession = useCallback(
    (u: UserSession | null, token?: string | null) => {
      if (token !== undefined) {
        accessTokenRef.current = token;
      } else if (!u) {
        accessTokenRef.current = null;
      }
      setUserState(u);
      if (u?.locale === 'ar' || u?.locale === 'en') {
        setLocale(u.locale);
      }
      if (u?.currency && u.currency in CURRENCY_SPECS) {
        setCurrency(u.currency);
      }
    },
    [setCurrency, setLocale]
  );

  const setUser = useCallback(
    (u: UserSession | null) => {
      setSession(u);
    },
    [setSession]
  );

  const logout = useCallback(async () => {
    try {
      await authFetch('/v2/auth/logout', { method: 'POST' });
    } catch {
      // Clear client state even if offline
    }
    accessTokenRef.current = null;
    setUserState(null);
  }, [authFetch]);

  const switchActiveRole = useCallback(
    async (role: ActivePortalRole) => {
      try {
        const res = await authFetch('/v2/auth/switch-role', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ active_role: role }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, detail: data?.detail || 'Could not switch role.' };
        }
        if (data?.user) {
          setUserState(data.user as UserSession);
        }
        return { ok: true, redirectPath: data?.redirect_path as string | undefined };
      } catch {
        return { ok: false, detail: 'Network error switching role.' };
      }
    },
    [authFetch]
  );

  const dir = getLocaleDirection(locale);
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const t = useCallback((en: string, ar: string) => pickLocalizedPair(locale, en, ar), [locale]);

  const formatMoney = useCallback(
    (usdCents: number, overrideCurrency?: CurrencyCode) =>
      formatCurrencyFromUsdCents(usdCents, overrideCurrency ?? currency, locale, fxRates),
    [currency, locale, fxRates]
  );

  const convertMoney = useCallback(
    (usdCents: number, targetCurrency?: CurrencyCode) =>
      convertFromUsdCents(usdCents, targetCurrency ?? currency, fxRates),
    [currency, fxRates]
  );

  const toUsdCents = useCallback(
    (localMinor: number, sourceCurrency?: CurrencyCode) =>
      localMinorToUsdCents(localMinor, sourceCurrency ?? currency, fxRates),
    [currency, fxRates]
  );

  const value = useMemo<TruckerContextValue>(
    () => ({
      locale,
      setLocale,
      dir,
      isAr: locale === 'ar',
      t,
      currency,
      setCurrency,
      currencySpec: CURRENCY_SPECS[currency],
      fxRates,
      updateFxRates,
      formatMoney,
      formatCents: formatMoney,
      convertMoney,
      toUsdCents,
      theme,
      setTheme,
      user,
      authLoading,
      setUser,
      setSession,
      logout,
      refreshSession,
      switchActiveRole,
      feeSchedule,
      refreshFeeSchedule,
      authFetch,
      apiBase,
    }),
    [
      locale,
      setLocale,
      dir,
      t,
      currency,
      setCurrency,
      fxRates,
      updateFxRates,
      formatMoney,
      convertMoney,
      toUsdCents,
      theme,
      setTheme,
      user,
      authLoading,
      setUser,
      setSession,
      logout,
      refreshSession,
      switchActiveRole,
      feeSchedule,
      refreshFeeSchedule,
      authFetch,
      apiBase,
    ]
  );

  return (
    <Ctx.Provider value={value}>
      <FeedbackAndSafetyProvider>
        <AppShell
          locale={locale}
          setLocale={setLocale}
          currency={currency}
          setCurrency={setCurrency}
          fxRates={fxRates}
          theme={theme}
          setTheme={setTheme}
          user={user}
          t={t}
        >
          {children}
        </AppShell>
      </FeedbackAndSafetyProvider>
    </Ctx.Provider>
  );
}

export const useTrucker = (): TruckerContextValue => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useTrucker must be used inside TruckerProvider');
  return ctx;
};