'use client';
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTrucker } from '../../context/TruckerContext';
import { Camera, CheckCircle2, LogOut, ShieldCheck, UserCircle2 } from 'lucide-react';

export default function UserAccountControlPanel() {
  const { t, user, setUser, apiBase } = useTrucker();
  const router = useRouter();
  const [nameAr, setNameAr] = useState(user?.full_name_ar || '');
  const [nameEn, setNameEn] = useState(user?.full_name_en || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [avatar, setAvatar] = useState(user?.avatar_url || '');
  const [newPw, setNewPw] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (user) {
      setNameAr(user.full_name_ar || '');
      setNameEn(user.full_name_en || '');
      setPhone(user.phone || '');
      setAvatar(user.avatar_url || '');
    }
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="lightable-card rounded-3xl p-8 text-center space-y-4">
          <UserCircle2 className="w-12 h-12 mx-auto text-amber-500" />
          <p className="font-bold text-base">
            {t('Sign in to access your Account Control Panel', 'سجل الدخول للوصول إلى لوحة تحكم حسابك')}
          </p>
          <button
            type="button"
            onClick={() => router.push('/login')}
            className="px-6 py-2.5 rounded-xl bg-amber-500 text-slate-950 font-extrabold text-sm cursor-pointer"
          >
            {t('Go to Sign In & Password Reset', 'الانتقال لتسجيل الدخول')}
          </button>
        </div>
      </div>
    );
  }

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAvatar(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`${apiBase}/v2/auth/profile/update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: user.id,
        full_name_ar: nameAr,
        full_name_en: nameEn,
        phone,
        avatar_url: avatar,
        new_password: newPw,
      }),
    });
    if (res.ok) {
      const updated = await res.json();
      setUser(updated);
      setNewPw('');
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <div className="lightable-card rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <label className="relative cursor-pointer group">
            <input type="file" accept="image/*" onChange={onFile} className="hidden" />
            {avatar ? (
              <img
                src={avatar}
                alt={nameEn || nameAr}
                className="w-16 h-16 rounded-2xl object-cover border border-amber-500/40"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-amber-500 text-xl font-extrabold">
                {(nameAr || nameEn || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}
            <span className="absolute -bottom-1 -end-1 p-1 rounded-full bg-amber-500 text-slate-950">
              <Camera className="w-3.5 h-3.5" />
            </span>
          </label>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold">{t(user.full_name_en, user.full_name_ar)}</h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-500">
                {user.role}
              </span>
            </div>
            <div className="text-xs theme-muted font-mono mt-0.5">
              {user.email} • {user.phone}
            </div>
            <div className="text-[11px] theme-muted mt-1">
              {t('Click photo to upload a new profile picture', 'اضغط على الصورة لرفع صورة شخصية جديدة')}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setUser(null);
            router.push('/login');
          }}
          className="px-4 py-2 rounded-xl border border-rose-500/40 text-rose-500 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          {t('Sign Out', 'تسجيل الخروج')}
        </button>
      </div>

      {saved && (
        <div className="p-4 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {t('Profile & security settings updated!', 'تم تحديث الملف الشخصي وإعدادات الأمان!')}
        </div>
      )}

      <form onSubmit={onSave} className="lightable-card rounded-3xl p-6 space-y-4">
        <h2 className="font-bold text-lg flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-amber-500" />
          {t('User Profile & Password Self-Management', 'إدارة بيانات الحساب وتغيير كلمة المرور')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-xs font-semibold block">{t('Full Name (Arabic)', 'الاسم الكامل (عربي)')}</label>
            <input
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold block">{t('Full Name (English)', 'الاسم الكامل (إنجليزي)')}</label>
            <input
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold block">{t('Mobile / WhatsApp', 'رقم الجوال / واتساب')}</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold block">
              {t('New Password (leave blank to keep current)', 'كلمة مرور جديدة (اتركها فارغة للإبقاء على الحالية)')}
            </label>
            <input
              type="password"
              minLength={6}
              placeholder="••••••••"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              className="theme-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer"
        >
          {t('Save Account Changes', 'حفظ التغييرات')}
        </button>
      </form>
    </div>
  );
}