'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useTrucker } from '../context/TruckerContext';
import { BrandLogo } from './BrandLogo';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

export function ResetPasswordFlow() {
  const { t, locale, authFetch, setSession } = useTrucker();

  const [step, setStep] = useState<2 | 3 | 4>(2);
  const [challengeId, setChallengeId] = useState('');
  const [maskedDest, setMaskedDest] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [provider, setProvider] = useState('SANDBOX_PREVIEW');
  const [sandboxOtp, setSandboxOtp] = useState('');

  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sessionsRevoked, setSessionsRevoked] = useState(0);

  const [expiresLeft, setExpiresLeft] = useState(300);
  const [cooldownLeft, setCooldownLeft] = useState(60);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Read challenge params safely from window.location.search
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      setChallengeId(sp.get('challenge') || '');
      setMaskedDest(sp.get('dest') || '');
      setIdentifier(sp.get('identifier') || '');
      setProvider(sp.get('provider') || 'SANDBOX_PREVIEW');
      setSandboxOtp(sp.get('preview') || '');
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setExpiresLeft((prev) => (prev > 0 ? prev - 1 : 0));
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleResend = async () => {
    if (!identifier) return;
    setResending(true);
    setErrorMsg('');
    try {
      const res = await authFetch('/v2/auth/password/forgot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, locale }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Could not resend OTP.', 'تعذر إعادة إرسال الرمز.'));
        if (data?.retry_after_seconds) setCooldownLeft(Number(data.retry_after_seconds));
        return;
      }
      setChallengeId(data.challenge_id);
      setMaskedDest(data.masked_destination || maskedDest);
      setSandboxOtp(data.sandbox_otp || '');
      setExpiresLeft(data.expires_in_seconds || 300);
      setCooldownLeft(data.resend_cooldown_seconds || 60);
    } catch {
      setErrorMsg(t('Network error resending code.', 'خطأ في الاتصال أثناء إعادة الإرسال.'));
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const res = await authFetch('/v2/auth/password/verify-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challenge_id: challengeId,
          otp_code: otpCode.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Invalid verification code.', 'رمز التحقق غير صحيح.'));
        return;
      }
      setResetToken(data.reset_token);
      setStep(3);
    } catch {
      setErrorMsg(t('Network error verifying OTP.', 'خطأ في الاتصال أثناء التحقق من الرمز.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (newPassword.length < 8) {
      setErrorMsg(t('Password must be at least 8 characters.', 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg(t('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
      return;
    }
    setLoading(true);
    try {
      const res = await authFetch('/v2/auth/password/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reset_token: resetToken,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.detail || t('Could not update password.', 'تعذر تحديث كلمة المرور.'));
        return;
      }
      setSessionsRevoked(Number(data.sessions_revoked || 0));
      setSession(null, null);
      setStep(4);
    } catch {
      setErrorMsg(t('Network error saving new password.', 'خطأ في الاتصال أثناء حفظ كلمة المرور.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="lightable-card rounded-3xl p-7 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <BrandLogo size={46} />
          </div>
          <div className="text-xs font-mono font-bold text-amber-500">
            {step === 2
              ? t('STEP 2 OF 3 · VERIFY WHATSAPP OTP', 'الخطوة 2 من 3 · التحقق من رمز واتساب')
              : step === 3
                ? t('STEP 3 OF 3 · SET NEW PASSWORD', 'الخطوة 3 من 3 · تعيين كلمة مرور جديدة')
                : t('PASSWORD UPDATED · SESSIONS INVALIDATED', 'تم تحديث كلمة المرور بنجاح')}
          </div>
          <h1 className="text-2xl font-extrabold">
            {step === 2
              ? t('Verify 6-Digit Reset Code', 'أدخل رمز التحقق المكون من 6 أرقام')
              : step === 3
                ? t('Create New Strong Password', 'أنشئ كلمة مرور جديدة قوية')
                : t('Password Reset Complete', 'اكتملت استعادة كلمة المرور')}
          </h1>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* STEP 2: Verify 6-Digit OTP */}
        {step === 2 && (
          <>
            {!challengeId ? (
              <div className="p-4 rounded-2xl border theme-surface text-xs text-center space-y-3">
                <p className="theme-muted">
                  {t(
                    'No active reset challenge found. Start from Step 1 to receive a fresh WhatsApp OTP.',
                    'لا يوجد رمز استعادة نشط حالياً. ابدأ من الخطوة الأولى لاستلام رمز واتساب جديد.'
                  )}
                </p>
                <Link
                  href="/forgot-password"
                  className="inline-block px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold"
                >
                  {t('Request Reset Code', 'طلب رمز استعادة')}
                </Link>
              </div>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="p-3.5 rounded-2xl border theme-surface space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="theme-muted">{t('Destination:', 'جهة الإرسال:')}</span>
                    <span className="font-mono font-bold" dir="ltr">{maskedDest}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="theme-muted">{t('Expires In:', 'ينتهي خلال:')}</span>
                    <span className="font-mono font-bold text-amber-500" dir="ltr">{formatTimer(expiresLeft)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="theme-muted">{t('Gateway:', 'البوابة:')}</span>
                    <span className="font-mono text-emerald-500">{provider}</span>
                  </div>
                  {sandboxOtp && (
                    <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] flex items-center justify-between">
                      <span className="text-amber-500 font-bold">{t('Sandbox OTP:', 'الرمز التجريبي:')}</span>
                      <button
                        type="button"
                        onClick={() => setOtpCode(sandboxOtp)}
                        className="font-mono font-extrabold text-emerald-500 hover:underline cursor-pointer"
                        dir="ltr"
                      >
                        {sandboxOtp} ({t('Fill', 'تعبئة')})
                      </button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('6-Digit Verification Code', 'رمز التحقق المكون من 6 أرقام')}
                  </label>
                  <input
                    required
                    inputMode="numeric"
                    maxLength={6}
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
                    disabled={resending || cooldownLeft > 0 || !identifier}
                    onClick={handleResend}
                    className="inline-flex items-center gap-1.5 font-semibold text-amber-500 disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                    <span>
                      {cooldownLeft > 0
                        ? t(`Resend in ${cooldownLeft}s`, `إعادة الإرسال خلال ${cooldownLeft}ث`)
                        : t('Resend Code', 'إعادة إرسال الرمز')}
                    </span>
                  </button>
                  <Link href="/forgot-password" className="theme-muted hover:text-amber-500">
                    {t('Change Phone/Email', 'تغيير الرقم / البريد')}
                  </Link>
                </div>

                <button
                  type="submit"
                  disabled={loading || otpCode.length !== 6}
                  className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm cursor-pointer transition-colors"
                >
                  {loading ? t('Verifying...', 'جاري التحقق...') : t('Verify Code & Continue', 'تأكيد الرمز والمتابعة')}
                </button>
              </form>
            )}
          </>
        )}

        {/* STEP 3: New Strong Password */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold block">
                {t('New Password (min 8 chars)', 'كلمة المرور الجديدة (8 أحرف على الأقل)')}
              </label>
              <input
                required
                type="password"
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••••••"
                className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold block">
                {t('Confirm New Password', 'تأكيد كلمة المرور الجديدة')}
              </label>
              <input
                required
                type="password"
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••••••"
                className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
              />
              {confirmPassword && confirmPassword !== newPassword && (
                <div className="text-[11px] font-semibold text-rose-500">
                  {t('Passwords do not match.', 'كلمتا المرور غير متطابقتين.')}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || newPassword.length < 8 || newPassword !== confirmPassword}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <KeyRound className="w-4 h-4 shrink-0" />
              <span>
                {loading
                  ? t('Updating Password...', 'جاري تحديث كلمة المرور...')
                  : t('Set New Password & Sign Out Other Devices', 'حفظ كلمة المرور وإنهاء الجلسات السابقة')}
              </span>
            </button>
          </form>
        )}

        {/* STEP 4: Confirmation Alert */}
        {step === 4 && (
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-4 text-center">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
            <div className="space-y-1">
              <div className="font-extrabold text-base text-emerald-500">
                {t('Your Password Has Been Updated', 'تم تحديث كلمة المرور بنجاح')}
              </div>
              <p className="text-xs theme-muted leading-relaxed">
                {t(
                  `All prior active sessions (${sessionsRevoked}) have been revoked for security. Sign in with your new password.`,
                  `تم إنهاء جميع الجلسات النشطة السابقة (${sessionsRevoked}) لحماية حسابك. يمكنك تسجيل الدخول الآن بكلمة المرور الجديدة.`
                )}
              </p>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-[11px] theme-muted">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>{t('WhatsApp confirmation alert logged', 'تم توثيق تنبيه التأكيد الأمني')}</span>
            </div>
            <Link
              href="/login"
              className="inline-block w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm transition-colors"
            >
              {t('Sign In with New Password', 'تسجيل الدخول بكلمة المرور الجديدة')}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
