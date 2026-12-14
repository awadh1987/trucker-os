'use client';
import React, { createContext, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Globe, Moon, ShieldCheck, Sun, Sparkles, Truck, Package, Search, LayoutGrid, UserCircle2, LogIn } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';

export type Locale = 'en' | 'ar';
export type Currency = 'USD' | 'SAR' | 'YER_ADEN' | 'YER_SANAA';
export type ThemeMode = 'dark' | 'light' | 'desert';

export interface UserSession {
  id: string; email: string; phone: string;
  full_name_ar: string; full_name_en: string;
  role: string; avatar_url: string;
}

interface TruckerContextValue {
  locale: Locale; setLocale: (l: Locale) => void;
  currency: Currency; setCurrency: (c: Currency) => void;
  theme: ThemeMode; setTheme: (t: ThemeMode) => void;
  user: UserSession | null; setUser: (u: UserSession | null) => void;
  formatMoney: (usdCents: number) => string;
  formatCents: (usdCents: number) => string;
  isAr: boolean;
  t: (en: string, ar: string) => string;
  apiBase: string;
}

const FX: Record<Currency, { r: number; en: string; ar: string }> = {
  USD: { r: 1, en: 'USD', ar: 'دولار' },
  SAR: { r: 3.75, en: 'SAR', ar: 'ر.س' },
  YER_ADEN: { r: 2050, en: 'YER Aden', ar: 'ر.ي عدن' },
  YER_SANAA: { r: 535, en: "YER Sana'a", ar: 'ر.ي صنعاء' },
};

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const Ctx = createContext<TruckerContextValue | null>(null);

export function TruckerProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>('ar');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [user, setUserState] = useState<UserSession | null>(null);
  const pathname = usePathname();
  const apiBase = API_BASE_URL;

  useEffect(() => {
    try {
      const saved = localStorage.getItem('trucker_user');
      if (saved) setUserState(JSON.parse(saved));
    } catch {}
  }, []);

  const setUser = (u: UserSession | null) => {
    setUserState(u);
    try {
      if (u) localStorage.setItem('trucker_user', JSON.stringify(u));
      else localStorage.removeItem('trucker_user');
    } catch {}
  };

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const t = (en: string, ar: string) => (locale === 'ar' ? ar : en);
  const formatMoney = (usdCents: number) => {
    const fx = FX[currency];
    const amt = (usdCents / 100) * fx.r;
    const str = amt >= 1000 ? Math.round(amt).toLocaleString('en-US') : amt.toFixed(2);
    return `${str} ${locale === 'ar' ? fx.ar : fx.en}`;
  };

  const links = [
    { href: '/', en: 'Marketplace', ar: 'السوق المفتوح', icon: LayoutGrid },
    { href: '/search', en: 'Yemen & GCC Map', ar: 'خريطة اليمن والخليج', icon: Search },
    { href: '/truck-portal', en: 'Trucker Admin', ar: 'بوابة الشاحنات', icon: Truck },
    { href: '/shipper-portal', en: 'Shipper Admin', ar: 'بوابة التجار', icon: Package },
    { href: '/super-admin', en: 'Super Admin', ar: 'الإدارة العليا', icon: ShieldCheck },
  ];

  return (
    <Ctx.Provider value={{ locale, setLocale, currency, setCurrency, theme, setTheme, user, setUser, formatMoney, formatCents: formatMoney, isAr: locale === 'ar', t, apiBase }}>
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-50 border-b theme-surface backdrop-blur-xl">
          <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandLogo size={38} />
              <div>
                <div className="font-bold text-sm">{t('Trucker OS', 'تراكر أُو إس')}</div>
                <div className="text-[10px] font-mono text-amber-500">trucker-ye.online</div>
              </div>
            </Link>

            <nav className="flex flex-wrap items-center gap-1">
              {links.map((l) => {
                const Icon = l.icon;
                const active = pathname === l.href;
                return (
                  <Link key={l.href} href={l.href} className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${active ? 'bg-amber-500 text-slate-950' : 'hover:bg-amber-500/15 hover:text-amber-500'}`}>
                    <Icon className="w-3.5 h-3.5" /><span>{t(l.en, l.ar)}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <div className="flex rounded-xl border p-0.5 theme-surface">
                <button onClick={() => setTheme('dark')} className={`p-1.5 rounded-lg ${theme === 'dark' ? 'bg-amber-500 text-slate-950' : ''}`}><Moon className="w-3.5 h-3.5" /></button>
                <button onClick={() => setTheme('light')} className={`p-1.5 rounded-lg ${theme === 'light' ? 'bg-amber-500 text-slate-950' : ''}`}><Sun className="w-3.5 h-3.5" /></button>
                <button onClick={() => setTheme('desert')} className={`p-1.5 rounded-lg ${theme === 'desert' ? 'bg-amber-500 text-slate-950' : ''}`}><Sparkles className="w-3.5 h-3.5" /></button>
              </div>
              <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)} className="theme-input rounded-xl px-2 py-1 text-xs font-bold">
                <option value="USD">USD</option><option value="SAR">SAR</option>
                <option value="YER_ADEN">YER Aden</option><option value="YER_SANAA">YER Sana&apos;a</option>
              </select>
              <button onClick={() => setLocale(locale === 'ar' ? 'en' : 'ar')} className="px-2.5 py-1 rounded-xl border theme-surface text-xs font-bold flex items-center gap-1">
                <Globe className="w-3.5 h-3.5 text-amber-500" />{locale === 'ar' ? 'EN' : 'عربي'}
              </button>
              {user ? (
                <Link href="/account" className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-500 text-xs font-bold flex items-center gap-1.5">
                  {user.avatar_url ? <img src={user.avatar_url} alt="" className="w-5 h-5 rounded-full object-cover" /> : <UserCircle2 className="w-4 h-4" />}
                  <span className="max-w-[90px] truncate">{t(user.full_name_en, user.full_name_ar)}</span>
                </Link>
              ) : (
                <Link href="/login" className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold flex items-center gap-1">
                  <LogIn className="w-3.5 h-3.5" /><span>{t('Sign In', 'دخول')}</span>
                </Link>
              )}
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
      </div>
    </Ctx.Provider>
  );
}
export const useTrucker = () => { const c = useContext(Ctx); if (!c) throw new Error('Missing provider'); return c; };