'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTrucker } from '../../context/TruckerContext';
import { BrandLogo } from '../../components/BrandLogo';
import { KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';

export default function LoginAndResetPage() {
  const { t, apiBase, setUser } = useTrucker();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [step, setStep] = useState<1 | 2>(1);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ identifier: '', password: '', fullNameAr: '', fullNameEn: '', email: '', phone: '+967', role: 'SHIPPER_ADMIN', otp: '', newPassword: '' });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const res = await fetch(`${apiBase}/v2/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: form.identifier, password: form.password }) });
    const data = await res.json();
    if (!res.ok) return setErr(data.detail || 'Login failed');
    setUser(data); router.push('/account');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const res = await fetch(`${apiBase}/v2/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ full_name_ar: form.fullNameAr, full_name_en: form.fullNameEn, email: form.email, phone: form.phone, password: form.password, role: form.role }) });
    const data = await res.json();
    if (!res.ok) return setErr(data.detail || 'Registration failed');
    setUser(data); router.push('/account');
  };

  const handleResetReq = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const res = await fetch(`${apiBase}/v2/auth/password-reset/request`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: form.identifier }) });
    const data = await res.json();
    if (!res.ok) return setErr(data.detail || 'Account not found');
    setMsg(t(`OTP Sent! Demo verification code: ${data.demo_otp}`, `تم إرسال رمز التحقق! الرمز التجريبي: ${data.demo_otp}`));
    setStep(2);
  };

  const handleResetConfirm = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    const res = await fetch(`${apiBase}/v2/auth/password-reset/confirm`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: form.identifier, otp_code: form.otp, new_password: form.newPassword }) });
    const data = await res.json();
    if (!res.ok) return setErr(data.detail || 'Invalid OTP');
    setMsg(t('Password updated! You can sign in now.', 'تم تغيير كلمة المرور بنجاح! يمكنك الدخول الآن.'));
    setMode('login'); setStep(1);
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="lightable-card rounded-3xl p-8 space-y-5">
        <div className="flex flex-col items-center text-center gap-2">
          <BrandLogo size={52} />
          <h1 className="text-2xl font-extrabold">{t('Trucker OS Account Access', 'بوابة الدخول وإدارة الحساب')}</h1>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl border theme-surface text-xs font-bold">
          <button onClick={() => { setMode('login'); setErr(''); }} className={`py-2 rounded-lg ${mode === 'login' ? 'bg-amber-500 text-slate-950' : ''}`}>{t('Sign In', 'دخول')}</button>
          <button onClick={() => { setMode('register'); setErr(''); }} className={`py-2 rounded-lg ${mode === 'register' ? 'bg-amber-500 text-slate-950' : ''}`}>{t('Register', 'حساب جديد')}</button>
          <button onClick={() => { setMode('reset'); setStep(1); setErr(''); }} className={`py-2 rounded-lg ${mode === 'reset' ? 'bg-amber-500 text-slate-950' : ''}`}>{t('Reset PW', 'استعادة كلمة المرور')}</button>
        </div>

        {msg && <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-bold flex items-center gap-2"><CheckCircle2 className="w-4 h-4 shrink-0" />{msg}</div>}
        {err && <div className="p-3 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0" />{err}</div>}

        {mode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <input required placeholder={t('Email or Phone (+967...)', 'البريد الإلكتروني أو رقم الهاتف')} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2.5 text-sm" />
            <input required type="password" placeholder={t('Password', 'كلمة المرور')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2.5 text-sm" />
            <div className="flex justify-end">
              <button type="button" onClick={() => { setMode('reset'); setStep(1); }} className="text-xs text-amber-500 font-bold flex items-center gap-1"><KeyRound className="w-3.5 h-3.5" />{t('Forgot / Self-Reset Password?', 'نسيت كلمة المرور؟ استعادة ذاتية')}</button>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm">{t('Sign In to Portal', 'تسجيل الدخول')}</button>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <input required placeholder={t('Full Name (Arabic)*', 'الاسم الكامل (عربي)*')} value={form.fullNameAr} onChange={(e) => setForm({ ...form, fullNameAr: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
            <input placeholder={t('Full Name (English)', 'الاسم الكامل (إنجليزي)')} value={form.fullNameEn} onChange={(e) => setForm({ ...form, fullNameEn: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
            <input required type="email" placeholder="name@company.com" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
            <input required placeholder="+967771234567" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 font-mono text-sm" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm">
              <option value="SHIPPER_ADMIN">{t('Shipper / Trader (تاجر / شاحن)', 'تاجر / شاحن')}</option>
              <option value="CARRIER_ADMIN">{t('Truck Owner / Fleet (مالك شاحنة / أسطول)', 'مالك شاحنة / أسطول')}</option>
              <option value="DRIVER">{t('Commercial Driver (سائق شاحنة)', 'سائق شاحنة')}</option>
            </select>
            <input required type="password" minLength={6} placeholder={t('Create Password (min 6 chars)', 'كلمة المرور (6 أحرف على الأقل)')} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm">{t('Create Account', 'إنشاء الحساب')}</button>
          </form>
        )}

        {mode === 'reset' && step === 1 && (
          <form onSubmit={handleResetReq} className="space-y-3">
            <p className="text-xs theme-muted">{t('Enter your registered email or phone number to receive a 6-digit self-reset code.', 'أدخل بريدك الإلكتروني أو رقم هاتفك المسجل لإرسال رمز استعادة كلمة المرور.')}</p>
            <input required placeholder={t('Email or Phone (+967...)', 'البريد أو الهاتف')} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2.5 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm">{t('Send Reset OTP', 'إرسال رمز الاستعادة')}</button>
          </form>
        )}

        {mode === 'reset' && step === 2 && (
          <form onSubmit={handleResetConfirm} className="space-y-3">
            <input required placeholder={t('6-Digit OTP Code', 'رمز التحقق المكون من 6 أرقام')} value={form.otp} onChange={(e) => setForm({ ...form, otp: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2.5 font-mono text-sm" />
            <input required type="password" minLength={6} placeholder={t('New Password (min 6 chars)', 'كلمة المرور الجديدة')} value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2.5 text-sm" />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-extrabold text-sm">{t('Confirm New Password', 'تأكيد كلمة المرور الجديدة')}</button>
          </form>
        )}
      </div>
    </div>
  );
}