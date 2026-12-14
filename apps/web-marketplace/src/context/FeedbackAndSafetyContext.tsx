'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Info,
  LogOut,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useTrucker } from './TruckerContext';
import { TwelveCycleLoader } from '../components/TwelveCycleLoader';

export type ActionFeedbackKind =
  | 'SAVING'
  | 'SAVED'
  | 'UPDATED'
  | 'ARCHIVED'
  | 'RESTORED'
  | 'DELETED'
  | 'PAYMENT'
  | 'EXPORTED'
  | 'IMPORTED'
  | 'WARNING'
  | 'ERROR';

export interface ActionFeedbackInput {
  kind: ActionFeedbackKind;
  titleEn: string;
  titleAr: string;
  detailEn?: string;
  detailAr?: string;
  refCode?: string;
  durationMs?: number;
}

interface ActiveToast extends ActionFeedbackInput {
  id: string;
  createdAt: number;
}

interface UnsavedModalState {
  open: boolean;
  labelEn: string;
  labelAr: string;
  onConfirm: (() => void) | null;
}

interface FeedbackAndSafetyContextValue {
  notifyAction: (input: ActionFeedbackInput) => string;
  dismissToast: (id: string) => void;
  beginBusy: (labelEn?: string, labelAr?: string) => () => void;
  registerDirtyForm: (key: string, dirty: boolean) => void;
  hasUnsavedChanges: boolean;
  confirmDiscardIfDirty: (onProceed: () => void, labelEn?: string, labelAr?: string) => void;
  sessionTimeoutMinutes: number;
  sessionWarningMinutes: number;
  refreshWatchdogConfig: () => Promise<void>;
}

const FeedbackCtx = createContext<FeedbackAndSafetyContextValue | null>(null);

const ACTIVITY_STORAGE_KEY = 'trucker_last_activity_ts';
const ACTIVITY_CHANNEL_NAME = 'trucker_os_session_sync';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `idem-${crypto.randomUUID()}`;
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function FeedbackAndSafetyProvider({ children }: { children: React.ReactNode }) {
  const { t, isAr, user, authFetch, setSession, logout } = useTrucker();
  const pathname = usePathname();
  const router = useRouter();

  // 1. Branded Action Feedback Toast Stack
  const [toasts, setToasts] = useState<ActiveToast[]>([]);
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notifyAction = useCallback(
    (input: ActionFeedbackInput): string => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const toast: ActiveToast = { ...input, id, createdAt: Date.now() };
      setToasts((prev) => [toast, ...prev].slice(0, 4));
      const ttl =
        input.durationMs ??
        (input.kind === 'ERROR' || input.kind === 'WARNING' ? 6200 : 4200);
      if (ttl > 0) {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, ttl);
      }
      return id;
    },
    []
  );

  // 2. Smart 150ms-Threshold 12-Cycle Global Loader
  const busyCountRef = useRef(0);
  const busyTimerRef = useRef<number | null>(null);
  const [busyOverlay, setBusyOverlay] = useState<{
    visible: boolean;
    labelEn: string;
    labelAr: string;
  }>({ visible: false, labelEn: '', labelAr: '' });

  const beginBusy = useCallback((labelEn = 'Processing request...', labelAr = 'جاري تنفيذ العملية...') => {
    busyCountRef.current += 1;
    let released = false;
    if (busyCountRef.current === 1) {
      if (busyTimerRef.current) window.clearTimeout(busyTimerRef.current);
      busyTimerRef.current = window.setTimeout(() => {
        if (busyCountRef.current > 0) {
          setBusyOverlay({ visible: true, labelEn, labelAr });
        }
      }, 150);
    } else {
      setBusyOverlay((prev) => (prev.visible ? { visible: true, labelEn, labelAr } : prev));
    }
    return () => {
      if (released) return;
      released = true;
      busyCountRef.current = Math.max(0, busyCountRef.current - 1);
      if (busyCountRef.current === 0) {
        if (busyTimerRef.current) {
          window.clearTimeout(busyTimerRef.current);
          busyTimerRef.current = null;
        }
        setBusyOverlay({ visible: false, labelEn: '', labelAr: '' });
      }
    };
  }, []);

  // Subtle top route-transition progress pulse when navigating between pages
  const [routePulsing, setRoutePulsing] = useState(false);
  const prevPathRef = useRef(pathname);
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      setRoutePulsing(true);
      const timer = window.setTimeout(() => setRoutePulsing(false), 320);
      return () => window.clearTimeout(timer);
    }
  }, [pathname]);

  // 3. Unsaved Form Changes Guard
  const dirtyFormsRef = useRef<Set<string>>(new Set());
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [unsavedModal, setUnsavedModal] = useState<UnsavedModalState>({
    open: false,
    labelEn: 'You have unsaved changes.',
    labelAr: 'لديك تعديلات غير محفوظة.',
    onConfirm: null,
  });

  const registerDirtyForm = useCallback((key: string, dirty: boolean) => {
    if (dirty) {
      dirtyFormsRef.current.add(key);
    } else {
      dirtyFormsRef.current.delete(key);
    }
    setHasUnsavedChanges(dirtyFormsRef.current.size > 0);
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [hasUnsavedChanges]);

  const confirmDiscardIfDirty = useCallback(
    (onProceed: () => void, labelEn?: string, labelAr?: string) => {
      if (dirtyFormsRef.current.size === 0) {
        onProceed();
        return;
      }
      setUnsavedModal({
        open: true,
        labelEn: labelEn || 'You have unsaved changes that will be lost if you leave.',
        labelAr: labelAr || 'لديك تعديلات غير محفوظة ستفقدها إذا غادرت الآن.',
        onConfirm: onProceed,
      });
    },
    []
  );

  // 4. Network Connectivity & Auto-Recovery Banner
  const [networkState, setNetworkState] = useState<'ONLINE' | 'OFFLINE' | 'RECOVERED'>('ONLINE');
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!navigator.onLine) setNetworkState('OFFLINE');
    let recoverTimer: number | null = null;

    const handleOffline = () => {
      if (recoverTimer) window.clearTimeout(recoverTimer);
      setNetworkState('OFFLINE');
    };
    const handleOnline = () => {
      setNetworkState('RECOVERED');
      recoverTimer = window.setTimeout(() => setNetworkState('ONLINE'), 3500);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (recoverTimer) window.clearTimeout(recoverTimer);
    };
  }, []);

  // 5. 30-Minute Cross-Tab Session Inactivity Watchdog
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(30);
  const [sessionWarningMinutes, setSessionWarningMinutes] = useState(2);
  const [warningOpen, setWarningOpen] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(120);
  const [extendingSession, setExtendingSession] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const loggingOutRef = useRef(false);

  const refreshWatchdogConfig = useCallback(async () => {
    try {
      const res = await fetch('/api/v2/platform/security/session-config', {
        credentials: 'include',
      });
      if (!res.ok) return;
      const json = await res.json();
      const timeout = Number(json?.settings?.inactivityTimeoutMinutes);
      const warn = Number(json?.settings?.warningBeforeMinutes);
      if (Number.isFinite(timeout) && timeout >= 5 && timeout <= 120) {
        setSessionTimeoutMinutes(timeout);
      }
      if (Number.isFinite(warn) && warn >= 1 && warn <= 10) {
        setSessionWarningMinutes(warn);
      }
    } catch {
      // Keep safe 30m/2m defaults
    }
  }, []);

  useEffect(() => {
    void refreshWatchdogConfig();
  }, [refreshWatchdogConfig]);

  const broadcastActivity = useCallback((ts: number, forceSync = false) => {
    // Throttle cross-tab writes to once every 4 seconds unless forced
    if (!forceSync && ts - lastActivityRef.current < 4000) {
      lastActivityRef.current = ts;
      return;
    }
    lastActivityRef.current = ts;
    try {
      localStorage.setItem(ACTIVITY_STORAGE_KEY, String(ts));
    } catch {
      // ignore storage errors
    }
    try {
      channelRef.current?.postMessage({ type: 'ACTIVITY', ts });
    } catch {
      // ignore BroadcastChannel errors
    }
  }, []);

  const handleForcedTimeoutLogout = useCallback(async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setWarningOpen(false);
    try {
      channelRef.current?.postMessage({ type: 'FORCE_LOGOUT' });
    } catch {}
    await logout();
    loggingOutRef.current = false;
    router.push('/login?expired=1');
  }, [logout, router]);

  const handleContinueSession = useCallback(async () => {
    if (extendingSession) return;
    setExtendingSession(true);
    try {
      const res = await authFetch('/v2/auth/session/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        const json = await res.json();
        if (json?.user) {
          setSession(json.user, json.access_token);
        }
        const now = Date.now();
        broadcastActivity(now, true);
        setWarningOpen(false);
        notifyAction({
          kind: 'SAVED',
          titleEn: 'Session Extended',
          titleAr: 'تم تمديد الجلسة بنجاح',
          detailEn: `Active for another ${sessionTimeoutMinutes} minutes.`,
          detailAr: `جلستك نشطة لمدة ${sessionTimeoutMinutes} دقيقة إضافية.`,
        });
      } else {
        await handleForcedTimeoutLogout();
      }
    } catch {
      await handleForcedTimeoutLogout();
    } finally {
      setExtendingSession(false);
    }
  }, [
    authFetch,
    broadcastActivity,
    extendingSession,
    handleForcedTimeoutLogout,
    notifyAction,
    sessionTimeoutMinutes,
    setSession,
  ]);

  // Setup activity listeners + BroadcastChannel / storage cross-tab sync when authenticated
  useEffect(() => {
    if (!user) {
      setWarningOpen(false);
      return;
    }

    const now = Date.now();
    lastActivityRef.current = now;
    broadcastActivity(now, true);

    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(ACTIVITY_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (ev: MessageEvent) => {
        if (ev.data?.type === 'ACTIVITY' && typeof ev.data.ts === 'number') {
          if (ev.data.ts > lastActivityRef.current) {
            lastActivityRef.current = ev.data.ts;
            setWarningOpen(false);
          }
        } else if (ev.data?.type === 'FORCE_LOGOUT') {
          setWarningOpen(false);
          void logout().then(() => router.push('/login?expired=1'));
        }
      };
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === ACTIVITY_STORAGE_KEY && ev.newValue) {
        const parsed = Number(ev.newValue);
        if (Number.isFinite(parsed) && parsed > lastActivityRef.current) {
          lastActivityRef.current = parsed;
          setWarningOpen(false);
        }
      }
    };

    const onUserActivity = () => {
      // Do not silently dismiss the warning modal on accidental mouse move — require explicit Continue Session
      if (warningOpen) return;
      broadcastActivity(Date.now());
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'scroll', 'touchstart', 'click'];
    for (const evt of events) {
      window.addEventListener(evt, onUserActivity, { passive: true });
    }
    window.addEventListener('trucker:activity', onUserActivity);
    window.addEventListener('storage', onStorage);

    const interval = window.setInterval(() => {
      const timeoutMs = sessionTimeoutMinutes * 60_000;
      const warnMs = sessionWarningMinutes * 60_000;
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = timeoutMs - elapsed;

      if (remainingMs <= 0) {
        setRemainingSeconds(0);
        void handleForcedTimeoutLogout();
      } else if (remainingMs <= warnMs) {
        setWarningOpen(true);
        setRemainingSeconds(Math.ceil(remainingMs / 1000));
      } else {
        setWarningOpen(false);
      }
    }, 1000);

    return () => {
      window.clearInterval(interval);
      for (const evt of events) {
        window.removeEventListener(evt, onUserActivity);
      }
      window.removeEventListener('trucker:activity', onUserActivity);
      window.removeEventListener('storage', onStorage);
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [
    broadcastActivity,
    handleForcedTimeoutLogout,
    logout,
    router,
    sessionTimeoutMinutes,
    sessionWarningMinutes,
    user,
    warningOpen,
  ]);

  const value = useMemo<FeedbackAndSafetyContextValue>(
    () => ({
      notifyAction,
      dismissToast,
      beginBusy,
      registerDirtyForm,
      hasUnsavedChanges,
      confirmDiscardIfDirty,
      sessionTimeoutMinutes,
      sessionWarningMinutes,
      refreshWatchdogConfig,
    }),
    [
      notifyAction,
      dismissToast,
      beginBusy,
      registerDirtyForm,
      hasUnsavedChanges,
      confirmDiscardIfDirty,
      sessionTimeoutMinutes,
      sessionWarningMinutes,
      refreshWatchdogConfig,
    ]
  );

  const mm = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const ss = String(remainingSeconds % 60).padStart(2, '0');

  return (
    <FeedbackCtx.Provider value={value}>
      {/* Subtle Top Kinetic Route Transition Bar */}
      {routePulsing && (
        <div
          className="fixed top-0 inset-x-0 z-[130] h-[3px] bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500 animate-pulse pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Network Connectivity & Auto-Recovery Banner */}
      {networkState !== 'ONLINE' && (
        <div
          className={`fixed top-16 inset-x-0 z-[115] flex justify-center px-4 pointer-events-none`}
        >
          <div
            className={`pointer-events-auto inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-extrabold shadow-xl backdrop-blur-md border ${
              networkState === 'OFFLINE'
                ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
                : 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
            }`}
          >
            {networkState === 'OFFLINE' ? (
              <>
                <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
                <span>
                  {t(
                    'Connection interrupted — waiting to reconnect automatically...',
                    'انقطع الاتصال بالإنترنت — جاري إعادة الاتصال تلقائياً...'
                  )}
                </span>
              </>
            ) : (
              <>
                <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  {t('Back online — workspace synchronized.', 'عاد الاتصال بالإنترنت — تمت المزامنة.')}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      {children}

      {/* Branded 12-Cycle Global Overlay Loader (appears only when action > 150ms) */}
      {busyOverlay.visible && (
        <TwelveCycleLoader
          variant="overlay"
          label={t(busyOverlay.labelEn, busyOverlay.labelAr)}
          sublabel={t('Trucker OS · Please wait a moment', 'تراكر أُو إس · يرجى الانتظار لحظة')}
        />
      )}

      {/* Universal Branded Bilingual Action Popups / Toast Stack */}
      {toasts.length > 0 && (
        <div
          className={`fixed bottom-5 z-[125] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none ${
            isAr ? 'left-5' : 'right-5'
          }`}
          role="region"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const style = getToastAppearance(toast.kind);
            return (
              <div
                key={toast.id}
                className={`pointer-events-auto rounded-2xl border backdrop-blur-xl bg-slate-950/92 shadow-2xl p-3.5 flex items-start gap-3 transition-all ${style.borderClass}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${style.iconBgClass}`}>
                  {style.icon}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-100 leading-snug">
                      {t(toast.titleEn, toast.titleAr)}
                    </p>
                    <button
                      type="button"
                      onClick={() => dismissToast(toast.id)}
                      className="text-slate-400 hover:text-slate-100 p-0.5 cursor-pointer"
                      aria-label={t('Dismiss notification', 'إغلاق التنبيه')}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(toast.detailEn || toast.detailAr) && (
                    <p className="text-[11px] text-slate-300 leading-relaxed">
                      {t(toast.detailEn || '', toast.detailAr || toast.detailEn || '')}
                    </p>
                  )}
                  {toast.refCode && (
                    <div className="pt-1">
                      <span
                        className="inline-block px-2 py-0.5 rounded-md bg-white/5 border border-white/10 font-mono text-[10px] font-bold text-amber-400"
                        dir="ltr"
                      >
                        {toast.refCode}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 30-Minute Session Inactivity Warning Modal (Minute 28 / 2m Remaining) */}
      {warningOpen && user && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full rounded-3xl border border-amber-500/40 bg-slate-950/95 shadow-2xl p-6 sm:p-7 space-y-5 text-slate-100">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center shrink-0">
                <Clock className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-mono font-bold text-amber-400 uppercase">
                  {t('SECURITY WATCHDOG · AUTO-LOGOUT', 'حماية الجلسة · تسجيل خروج تلقائي')}
                </p>
                <h2 className="text-lg font-extrabold">
                  {t('Session Expiring Soon', 'جلستك على وشك الانتهاء')}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t(
                    'For your account security, you will be signed out automatically due to inactivity unless you extend your session.',
                    'لحماية أمان حسابك، سيتم تسجيل خروجك تلقائياً بسبب الخمول ما لم تقم بتمديد الجلسة.'
                  )}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 py-4 text-center space-y-1">
              <div className="text-[11px] text-amber-300 font-semibold">
                {t('Time Remaining', 'الوقت المتبقي')}
              </div>
              <div className="text-4xl font-mono font-extrabold text-amber-400 tracking-wider" dir="ltr">
                {mm}:{ss}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={extendingSession}
                onClick={() => void handleContinueSession()}
                className="py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {extendingSession ? (
                  <TwelveCycleLoader variant="button" size={16} />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
                <span>{t('Continue Session', 'متابعة الجلسة')}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleForcedTimeoutLogout()}
                className="py-3 px-4 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('Log Out Now', 'تسجيل الخروج الآن')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Unsaved Form Changes Confirmation Modal */}
      {unsavedModal.open && (
        <div
          className="fixed inset-0 z-[135] flex items-center justify-center bg-slate-950/70 backdrop-blur-md p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full rounded-3xl border border-amber-500/35 bg-slate-950/95 shadow-2xl p-6 space-y-4 text-slate-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold">
                  {t('Unsaved Changes Detected', 'توجد تعديلات غير محفوظة')}
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t(unsavedModal.labelEn, unsavedModal.labelAr)}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setUnsavedModal((prev) => ({ ...prev, open: false, onConfirm: null }))}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                {t('Stay & Keep Editing', 'البقاء وحفظ التعديلات')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const cb = unsavedModal.onConfirm;
                  setUnsavedModal((prev) => ({ ...prev, open: false, onConfirm: null }));
                  cb?.();
                }}
                className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 font-bold text-xs cursor-pointer"
              >
                {t('Discard Changes', 'تجاهل التعديلات')}
              </button>
            </div>
          </div>
        </div>
      )}
    </FeedbackCtx.Provider>
  );
}

function getToastAppearance(kind: ActionFeedbackKind) {
  switch (kind) {
    case 'SAVING':
      return {
        borderClass: 'border-amber-500/40',
        iconBgClass: 'bg-amber-500/15 text-amber-400',
        icon: <TwelveCycleLoader variant="button" size={18} />,
      };
    case 'SAVED':
    case 'UPDATED':
      return {
        borderClass: 'border-emerald-500/40',
        iconBgClass: 'bg-emerald-500/15 text-emerald-400',
        icon: <CheckCircle2 className="w-4 h-4" />,
      };
    case 'PAYMENT':
      return {
        borderClass: 'border-emerald-500/50',
        iconBgClass: 'bg-emerald-500/20 text-emerald-300',
        icon: <CreditCard className="w-4 h-4" />,
      };
    case 'ARCHIVED':
      return {
        borderClass: 'border-sky-500/40',
        iconBgClass: 'bg-sky-500/15 text-sky-400',
        icon: <Archive className="w-4 h-4" />,
      };
    case 'RESTORED':
      return {
        borderClass: 'border-sky-500/40',
        iconBgClass: 'bg-sky-500/15 text-sky-400',
        icon: <RotateCcw className="w-4 h-4" />,
      };
    case 'DELETED':
      return {
        borderClass: 'border-rose-500/45',
        iconBgClass: 'bg-rose-500/15 text-rose-400',
        icon: <Trash2 className="w-4 h-4" />,
      };
    case 'EXPORTED':
      return {
        borderClass: 'border-amber-500/40',
        iconBgClass: 'bg-amber-500/15 text-amber-400',
        icon: <Download className="w-4 h-4" />,
      };
    case 'IMPORTED':
      return {
        borderClass: 'border-emerald-500/40',
        iconBgClass: 'bg-emerald-500/15 text-emerald-400',
        icon: <Upload className="w-4 h-4" />,
      };
    case 'WARNING':
      return {
        borderClass: 'border-amber-500/55',
        iconBgClass: 'bg-amber-500/20 text-amber-300',
        icon: <AlertTriangle className="w-4 h-4" />,
      };
    case 'ERROR':
      return {
        borderClass: 'border-rose-500/55',
        iconBgClass: 'bg-rose-500/20 text-rose-300',
        icon: <ShieldAlert className="w-4 h-4" />,
      };
    default:
      return {
        borderClass: 'border-slate-500/40',
        iconBgClass: 'bg-slate-500/15 text-slate-300',
        icon: <Info className="w-4 h-4" />,
      };
  }
}

export function useFeedbackAndSafety(): FeedbackAndSafetyContextValue {
  const ctx = useContext(FeedbackCtx);
  if (!ctx) {
    throw new Error('useFeedbackAndSafety must be used inside FeedbackAndSafetyProvider');
  }
  return ctx;
}

/**
 * Platform-wide Anti-Double-Click Protection Hook.
 * Locks immediately on first click/tap, generates a unique `Idempotency-Key`,
 * engages the 12-cycle loader when requested, and blocks duplicate submissions until settled.
 */
export function useSafeAction<TArgs extends unknown[], TResult>(
  fn: (idempotencyKey: string, ...args: TArgs) => Promise<TResult>,
  options?: {
    showOverlay?: boolean;
    overlayLabelEn?: string;
    overlayLabelAr?: string;
  }
) {
  const { beginBusy } = useFeedbackAndSafety();
  const lockRef = useRef(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (...args: TArgs): Promise<TResult | undefined> => {
      if (lockRef.current) return undefined;
      lockRef.current = true;
      setBusy(true);
      const release = options?.showOverlay
        ? beginBusy(options.overlayLabelEn, options.overlayLabelAr)
        : null;
      const idemKey = generateIdempotencyKey();
      try {
        return await fn(idemKey, ...args);
      } finally {
        release?.();
        lockRef.current = false;
        setBusy(false);
      }
    },
    [beginBusy, fn, options?.overlayLabelAr, options?.overlayLabelEn, options?.showOverlay]
  );

  return { run, busy };
}

/**
 * Registers a form as dirty with the global Unsaved Form Changes Guard.
 */
export function useUnsavedChangesGuard(formKey: string, isDirty: boolean) {
  const { registerDirtyForm, confirmDiscardIfDirty } = useFeedbackAndSafety();

  useEffect(() => {
    registerDirtyForm(formKey, isDirty);
    return () => {
      registerDirtyForm(formKey, false);
    };
  }, [formKey, isDirty, registerDirtyForm]);

  return { confirmDiscardIfDirty };
}
