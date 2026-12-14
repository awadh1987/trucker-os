'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Camera, CheckCircle2, MessageSquare, ShieldCheck, X } from 'lucide-react';
import { useTrucker } from '../context/TruckerContext';

/**
 * Dismissible post-registration onboarding checklist banner shown on role portals
 * until the user finishes uploading an avatar and verifying WhatsApp / 2FA.
 */
export function OnboardingChecklistBanner() {
  const { t, user, authFetch, setUser } = useTrucker();
  const [dismissed, setDismissed] = useState(false);

  if (!user || dismissed || user.onboarding_completed) return null;

  const hasAvatar = Boolean(user.avatar_url);
  const hasWhatsApp = Boolean(user.whatsapp_verified);
  const has2FA = Boolean(user.two_factor_enabled);
  const completedCount = [hasAvatar, hasWhatsApp, has2FA].filter(Boolean).length;

  const handleDismiss = async () => {
    setDismissed(true);
    try {
      const res = await authFetch('/v2/auth/profile/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ onboarding_completed: true }),
      });
      if (res.ok) setUser(await res.json());
    } catch {}
  };

  return (
    <div className="lightable-card rounded-2xl p-5 border-amber-500/40 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-semibold text-amber-500">
            {t('ACCOUNT SETUP CHECKLIST', 'قائمة استكمال إعداد الحساب')} ·{' '}
            <span className="font-mono">{completedCount}/3</span>
          </div>
          <h2 className="text-base font-extrabold">
            {t(
              `Welcome, ${user.full_name_en}! Finish securing your ${user.tenant_name_en || 'Trucker OS'} workspace.`,
              `مرحباً بك يا ${user.full_name_ar}! استكمل تأمين حساب ${user.tenant_name_ar || 'تراكر أُو إس'}.`
            )}
          </h2>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('Dismiss checklist', 'إخفاء القائمة')}
          className="p-1.5 rounded-lg border theme-surface theme-muted hover:text-[var(--text-primary)] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <Link
          href="/account#avatar"
          className="p-3.5 rounded-xl border theme-surface hover:border-amber-500/60 flex items-center justify-between gap-2 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            {hasAvatar ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <Camera className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="font-semibold">
              {t('Upload Profile Picture', 'رفع الصورة الشخصية')}
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 theme-muted rtl:rotate-180 shrink-0" />
        </Link>

        <Link
          href="/account#security"
          className="p-3.5 rounded-xl border theme-surface hover:border-amber-500/60 flex items-center justify-between gap-2 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            {hasWhatsApp ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <MessageSquare className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="font-semibold">
              {t('Verify WhatsApp Number', 'توثيق رقم واتساب')}
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 theme-muted rtl:rotate-180 shrink-0" />
        </Link>

        <Link
          href="/account#security"
          className="p-3.5 rounded-xl border theme-surface hover:border-amber-500/60 flex items-center justify-between gap-2 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            {has2FA ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            ) : (
              <ShieldCheck className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="font-semibold">
              {t('Enable Login WhatsApp 2FA', 'تفعيل التحقق الثنائي')}
            </span>
          </div>
          <ArrowRight className="w-3.5 h-3.5 theme-muted rtl:rotate-180 shrink-0" />
        </Link>
      </div>
    </div>
  );
}
