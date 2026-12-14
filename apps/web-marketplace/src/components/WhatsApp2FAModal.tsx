'use client';

import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, MessageSquare, RefreshCw, ShieldCheck, X } from 'lucide-react';
import type { OtpDispatchResult, OtpPurpose, UserSession } from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';

interface WhatsApp2FAModalProps {
  open: boolean;
  onClose: () => void;
  purpose: OtpPurpose;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  /** Optional already-dispatched challenge (e.g., returned by POST /v2/auth/login) */
  initialChallenge?: OtpDispatchResult | null;
  /** Identifier/phone when user is not yet signed in */
  identifier?: string;
  onVerified: (result: {
    actionToken?: string;
    accessToken?: string;
    user?: UserSession;
    redirectPath?: string;
  }) => void;
}

export function WhatsApp2FAModal({
  open,
  onClose,
  purpose,
  titleEn,
  titleAr,
  subtitleEn,
  subtitleAr,
  initialChallenge = null,
  identifier = '',
  onVerified,
}: WhatsApp2FAModalProps) {
  const { t, locale, authFetch } = useTrucker();
  const [challenge, setChallenge] = useState<OtpDispatchResult | null>(initialChallenge);
  const [otpCode, setOtpCode] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [expiresLeft, setExpiresLeft] = useState(300);
  const [cooldownLeft, setCooldownLeft] = useState(0);

  const sendOtp = async () => {
    setSending(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/v2/auth/2fa/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose,
          identifier,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data?.detail ||
            t('Could not dispatch WhatsApp verification code.', 'تعذر إرسال رمز التحقق عبر واتساب.')
        );
        if (data?.retry_after_seconds) {
          setCooldownLeft(Number(data.retry_after_seconds));
        }
        return;
      }
      const next = data as OtpDispatchResult;
      setChallenge(next);
      setExpiresLeft(next.expires_in_seconds || 300);
      setCooldownLeft(next.resend_cooldown_seconds || 60);
    } catch {
      setErrorMsg(t('Network error sending WhatsApp code.', 'خطأ في الاتصال أثناء إرسال رمز واتساب.'));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    setOtpCode('');
    setErrorMsg('');
    if (initialChallenge) {
      setChallenge(initialChallenge);
      setExpiresLeft(initialChallenge.expires_in_seconds || 300);
      setCooldownLeft(initialChallenge.resend_cooldown_seconds || 60);
    } else {
      setChallenge(null);
      void sendOtp();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialChallenge?.challenge_id, purpose]);

  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      setExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [open]);

  if (!open) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setVerifying(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/v2/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge_id: challenge.challenge_id,
          otp_code: otpCode.trim(),
          purpose,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Invalid verification code.', 'رمز التحقق غير صحيح.'));
        return;
      }
      onVerified({
        actionToken: data.action_verification_token,
        accessToken: data.access_token,
        user: data.user,
        redirectPath: data.redirect_path,
      });
    } catch {
      setErrorMsg(t('Network error verifying OTP.', 'حدث خطأ أثناء التحقق من الرمز.'));
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="lightable-card w-full max-w-md rounded-3xl p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-emerald-500 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>{t('WHATSAPP 2FA VERIFICATION', 'التحقق الثنائي عبر واتساب')}</span>
            </div>
            <h3 className="text-lg font-extrabold">{t(titleEn, titleAr)}</h3>
            <p className="text-xs theme-muted">{t(subtitleEn, subtitleAr)}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close verification dialog', 'إغلاق نافذة التحقق')}
            className="p-2 rounded-xl border theme-surface theme-muted hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {challenge && (
          <div className="p-3.5 rounded-2xl border theme-surface space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="theme-muted">{t('WhatsApp Destination', 'رقم واتساب المسجل')}</span>
              <span className="font-mono font-bold" dir="ltr">
                {challenge.masked_destination}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="theme-muted">{t('Code Expires In', 'صلاحية الرمز')}</span>
              <span className="font-mono font-bold text-amber-500" dir="ltr">
                {formatTimer(expiresLeft)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="theme-muted">{t('Gateway Status', 'بوابة الإرسال')}</span>
              <span className="font-mono text-emerald-500">{challenge.delivery_provider}</span>
            </div>

            {challenge.sandbox_otp && (
              <div className="mt-2 pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-500 font-bold">
                    {t('Sandbox Preview Code:', 'رمز المعاينة التجريبي:')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOtpCode(challenge.sandbox_otp || '')}
                    className="font-mono text-sm font-extrabold text-emerald-500 hover:underline cursor-pointer"
                    dir="ltr"
                  >
                    {challenge.sandbox_otp} ({t('Fill', 'تعبئة')})
                  </button>
                </div>
                <p className="text-[11px] theme-muted leading-relaxed">
                  {t(challenge.message_preview_en || '', challenge.message_preview_ar || '')}
                </p>
              </div>
            )}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleVerify} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold block">
              {t('Enter 6-Digit WhatsApp Code', 'أدخل رمز التحقق المكوّن من 6 أرقام')}
            </label>
            <input
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              autoFocus
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              dir="ltr"
              className="theme-input w-full rounded-xl px-4 py-3 text-center font-mono text-2xl tracking-[0.45em] font-extrabold"
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <button
              type="button"
              disabled={sending || cooldownLeft > 0}
              onClick={sendOtp}
              className="inline-flex items-center gap-1.5 font-semibold text-amber-500 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${sending ? 'animate-spin' : ''}`} />
              <span>
                {cooldownLeft > 0
                  ? t(`Resend in ${cooldownLeft}s`, `إعادة الإرسال خلال ${cooldownLeft}ث`)
                  : t('Resend WhatsApp Code', 'إعادة إرسال الرمز')}
              </span>
            </button>
            <span className="theme-muted flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              {t('Encrypted OTP', 'رمز مشفّر')}
            </span>
          </div>

          <button
            type="submit"
            disabled={verifying || otpCode.length !== 6 || !challenge}
            className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              {verifying
                ? t('Verifying Code...', 'جاري التحقق...')
                : t('Verify & Continue', 'تأكيد والمتابعة')}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
