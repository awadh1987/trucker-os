'use client';

import React from 'react';
import { useTrucker } from '../context/TruckerContext';

export function evaluatePasswordStrength(password: string): {
  score: 0 | 1 | 2 | 3 | 4;
  labelEn: string;
  labelAr: string;
  barClass: string;
} {
  if (!password) {
    return { score: 0, labelEn: 'Enter password', labelAr: 'أدخل كلمة المرور', barClass: 'bg-slate-600' };
  }
  let score = 0;
  if (password.length >= 8) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1;

  if (score <= 1) {
    return { score: 1, labelEn: 'Weak (min 8 chars + numbers)', labelAr: 'ضعيفة (8 أحرف وأرقام على الأقل)', barClass: 'bg-rose-500' };
  }
  if (score === 2) {
    return { score: 2, labelEn: 'Fair — add uppercase or symbol', labelAr: 'متوسطة — أضف حرفاً كبيراً أو رمزاً', barClass: 'bg-amber-500' };
  }
  if (score === 3) {
    return { score: 3, labelEn: 'Strong password', labelAr: 'كلمة مرور قوية', barClass: 'bg-sky-500' };
  }
  return { score: 4, labelEn: 'Enterprise-grade strength', labelAr: 'قوية جداً (مستوى مؤسسي)', barClass: 'bg-emerald-500' };
}

export function PasswordStrengthMeter({ password }: { password: string }) {
  const { t } = useTrucker();
  const res = evaluatePasswordStrength(password);
  if (!password) return null;

  return (
    <div className="space-y-1.5 pt-1">
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className={`h-1.5 rounded-full transition-colors ${
              res.score >= idx ? res.barClass : 'bg-slate-700/40'
            }`}
          />
        ))}
      </div>
      <div className="text-[11px] font-semibold theme-muted">
        {t(res.labelEn, res.labelAr)}
      </div>
    </div>
  );
}
