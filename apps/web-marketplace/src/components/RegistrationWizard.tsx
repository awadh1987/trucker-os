'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  Loader2,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import {
  CURRENCY_CODES,
  CURRENCY_SPECS,
  normalizeSlug,
  type CurrencyCode,
  type RegistrationTrack,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';
import {
  useFeedbackAndSafety,
  useUnsavedChangesGuard,
} from '../context/FeedbackAndSafetyContext';
import { HubSearchCombobox } from './HubSearchCombobox';
import { EquipmentSelect } from './EquipmentSelect';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';

const TRACK_CARDS: {
  id: RegistrationTrack;
  icon: typeof Truck;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  rolesEn: string;
  rolesAr: string;
}[] = [
  {
    id: 'TRUCKER',
    icon: Truck,
    titleEn: 'Individual Trucker / Owner-Operator',
    titleAr: 'سائق مستقل / مالك شاحنة',
    descEn: 'Register yourself and your truck to receive direct rentals, bid on loads, and unlock 40% fuel advances.',
    descAr: 'سجّل بياناتك وشاحنتك لاستقبال طلبات التأجير المباشر والمزايدة على الشحنات وسلف الوقود حتى 40%.',
    rolesEn: 'DRIVER · CARRIER',
    rolesAr: 'سائق · ناقل',
  },
  {
    id: 'FLEET',
    icon: Building2,
    titleEn: 'Fleet / Carrier Company',
    titleAr: 'شركة نقل / أسطول شاحنات',
    descEn: 'Reserve your branded `/slug` portal, onboard multi-truck fleets, and manage dispatch & GAAP settlements.',
    descAr: 'احجز رابط شركتك الخاص، أدر أسطول شاحناتك وسائقيك، وتابع الإرسال والتسويات المحاسبية.',
    rolesEn: 'CARRIER ADMIN · DISPATCHER',
    rolesAr: 'إدارة أسطول · إرسال',
  },
  {
    id: 'SHIPPER',
    icon: Package,
    titleEn: 'Shipper / Trader / Enterprise',
    titleAr: 'تاجر / شاحن / مؤسسة',
    descEn: 'Publish escrow-backed freight loads, rent verified capacity, and allocate sub-user seats for your warehouse team.',
    descAr: 'انشر الشحنات المضمونة، استأجر شاحنات موثقة، وأضف مقاعد لفريق المستودعات والمشتريات.',
    rolesEn: 'SHIPPER ADMIN · WAREHOUSE',
    rolesAr: 'شاحن · مستودعات',
  },
  {
    id: 'HYBRID',
    icon: Layers,
    titleEn: 'Broker / Hybrid 3PL Partner',
    titleAr: 'وسيط شحن / شريك 3PL مزدوج',
    descEn: 'Dual-role HYBRID organization operating both as a Shipper client of carriers and as a Carrier/Broker for shippers.',
    descAr: 'حساب مزدوج يتيح لمؤسستك العمل كشاحن يستأجر الشاحنات وناقل/وسيط يخدم التجار دون إعادة تسجيل دخول.',
    rolesEn: 'CARRIER · SHIPPER · BROKER',
    rolesAr: 'ناقل · شاحن · وسيط',
  },
];

const CARGO_CATEGORIES = [
  { code: 'FOOD_STAPLES', en: 'Grain, Flour & Food Staples', ar: 'حبوب ودقيق ومواد غذائية' },
  { code: 'PHARMA_COLD_CHAIN', en: 'Pharma & Cold-Chain (+4°C / -18°C)', ar: 'أدوية وسلاسل تبريد' },
  { code: 'CONTAINERIZED_RETAIL', en: 'Containerized Commercial Retail', ar: 'حاويات وبضائع تجارية' },
  { code: 'SOLAR_ENERGY', en: 'Solar, Batteries & Electronics', ar: 'طاقة شمسية وإلكترونيات' },
  { code: 'HEAVY_MACHINERY', en: 'Construction & Heavy Machinery', ar: 'معدات ثقيلة ومواد بناء' },
];

export function RegistrationWizard() {
  const { t, locale, apiBase, authFetch, setSession } = useTrucker();
  const { notifyAction, beginBusy } = useFeedbackAndSafety();
  const router = useRouter();

  const [track, setTrack] = useState<RegistrationTrack>('SHIPPER');
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>('');
  const [selectedPlanCycle, setSelectedPlanCycle] = useState<string>('ANNUAL');

  // Step 1: Identity
  const [fullNameAr, setFullNameAr] = useState('');
  const [fullNameEn, setFullNameEn] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+967');

  // Step 2: Role-specific operational details
  const [companyNameAr, setCompanyNameAr] = useState('');
  const [companyNameEn, setCompanyNameEn] = useState('');
  const [tenantSlug, setTenantSlug] = useState('');
  const [slugStatus, setSlugStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    reason?: string;
    suggestions?: string[];
  }>({ checking: false, available: null });
  const [commercialRegId, setCommercialRegId] = useState('');
  const [homeHub, setHomeHub] = useState('YE-ADE');
  const [fleetSize, setFleetSize] = useState('5');
  const [seatCount, setSeatCount] = useState('5');
  const [cargoCategory, setCargoCategory] = useState('FOOD_STAPLES');

  // Trucker-specific fields
  const [driverLicense, setDriverLicense] = useState('');
  const [truckType, setTruckType] = useState('FLATBED_12M');
  const [plateNumber, setPlateNumber] = useState('');
  const [truckModel, setTruckModel] = useState('');
  const [vinOrChassis, setVinOrChassis] = useState('');
  const [dailyRateUsd, setDailyRateUsd] = useState('450');
  const [gccApproved, setGccApproved] = useState(true);

  // Step 3: Preferences & Password
  const [preferredCurrency, setPreferredCurrency] = useState<CurrencyCode>('USD');
  const [payoutCurrency, setPayoutCurrency] = useState<CurrencyCode>('USD');
  const [preferredLocale, setPreferredLocale] = useState<'ar' | 'en'>(locale);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [enable2fa, setEnable2fa] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useUnsavedChangesGuard(
    'registration-wizard',
    !submitting && Boolean(fullNameAr.trim() || email.trim() || companyNameEn.trim())
  );

  // Deep-link support (?role=trucker|fleet|shipper|hybrid & ?plan=FLEET_PRO_3PL&cycle=ANNUAL)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const r = (sp.get('role') || sp.get('track') || '').toLowerCase();
      if (r === 'trucker' || r === 'driver') setTrack('TRUCKER');
      else if (r === 'fleet' || r === 'carrier') setTrack('FLEET');
      else if (r === 'hybrid' || r === 'broker' || r === '3pl') setTrack('HYBRID');
      else if (r === 'shipper' || r === 'trader') setTrack('SHIPPER');
      const plan = (sp.get('plan') || '').trim().toUpperCase();
      if (plan) setSelectedPlanCode(plan);
      const cycle = (sp.get('cycle') || '').trim().toUpperCase();
      if (cycle === 'MONTHLY' || cycle === 'ANNUAL') setSelectedPlanCycle(cycle);
    }
  }, []);

  // Auto-suggest slug from English company name if user hasn't manually edited slug
  useEffect(() => {
    if (track === 'TRUCKER') return;
    if (companyNameEn && !tenantSlug) {
      setTenantSlug(normalizeSlug(companyNameEn));
    }
  }, [companyNameEn, tenantSlug, track]);

  // Debounced live slug availability check
  useEffect(() => {
    const cleaned = normalizeSlug(tenantSlug);
    if (!cleaned || cleaned.length < 3) {
      setSlugStatus({ checking: false, available: null });
      return;
    }
    setSlugStatus((prev) => ({ ...prev, checking: true }));
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`${apiBase}/v2/tenants/check-slug?slug=${encodeURIComponent(cleaned)}`);
        const data = await res.json();
        setSlugStatus({
          checking: false,
          available: Boolean(data.available),
          reason: data.reason,
          suggestions: data.suggestions,
        });
      } catch {
        setSlugStatus({ checking: false, available: null });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [tenantSlug, apiBase]);

  const validateStep1 = (): boolean => {
    setErrorMsg('');
    if (fullNameAr.trim().length < 2) {
      setErrorMsg(t('Please enter your full name.', 'يرجى إدخال الاسم الكامل.'));
      return false;
    }
    if (!email.includes('@')) {
      setErrorMsg(t('Please enter a valid email address.', 'يرجى إدخال بريد إلكتروني صحيح.'));
      return false;
    }
    if (phone.trim().length < 8) {
      setErrorMsg(t('Please enter a valid WhatsApp phone number (+967 / +966...).', 'يرجى إدخال رقم واتساب صحيح (+967 / +966...).'));
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setErrorMsg('');
    if (track === 'TRUCKER') {
      if (driverLicense.trim().length < 4 || plateNumber.trim().length < 3) {
        setErrorMsg(
          t('Please enter your heavy driver license and truck plate number.', 'يرجى إدخال رقم رخصة القيادة الثقيلة ورقم لوحة الشاحنة.')
        );
        return false;
      }
      return true;
    }
    if (companyNameAr.trim().length < 2 && companyNameEn.trim().length < 2) {
      setErrorMsg(t('Please enter your company or trading name.', 'يرجى إدخال اسم الشركة أو النشاط التجاري.'));
      return false;
    }
    if (tenantSlug.trim().length >= 3 && slugStatus.available === false) {
      setErrorMsg(t('Please choose an available organization slug before continuing.', 'يرجى اختيار رابط مؤسسة متاح قبل المتابعة.'));
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');
    if (password.length < 8) {
      setErrorMsg(t('Password must be at least 8 characters long.', 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t('Passwords do not match.', 'كلمتا المرور غير متطابقتين.'));
      return;
    }

    setSubmitting(true);
    const release = beginBusy('Creating your Trucker OS workspace...', 'جاري إنشاء حسابك وبوابة مؤسستك...');
    const idemKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `reg-${crypto.randomUUID()}`
        : `reg-${Date.now()}`;
    try {
      const res = await authFetch('/v2/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idemKey,
        },
        body: JSON.stringify({
          track,
          full_name_ar: fullNameAr.trim(),
          full_name_en: fullNameEn.trim() || fullNameAr.trim(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
          password,
          company_name_ar: companyNameAr.trim() || fullNameAr.trim(),
          company_name_en: companyNameEn.trim() || fullNameEn.trim() || fullNameAr.trim(),
          tenant_slug: normalizeSlug(tenantSlug || companyNameEn || fullNameEn || fullNameAr),
          commercial_reg_id: commercialRegId.trim(),
          home_hub_code: homeHub,
          fleet_size: Number(fleetSize) || 1,
          seat_count: Number(seatCount) || 1,
          cargo_category: cargoCategory,
          driver_license: driverLicense.trim(),
          truck_type: truckType,
          plate_number: plateNumber.trim(),
          truck_model: truckModel.trim() || vinOrChassis.trim() || 'Heavy Commercial Truck',
          daily_rate_usd: Number(dailyRateUsd) || 450,
          gcc_approved: gccApproved,
          currency: preferredCurrency,
          payout_currency: payoutCurrency,
          locale: preferredLocale,
          enable_whatsapp_2fa: enable2fa,
          selected_plan_code: selectedPlanCode || undefined,
          selected_plan_cycle: selectedPlanCycle,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.detail || t('Registration failed. Please review your details.', 'فشل إنشاء الحساب. يرجى مراجعة البيانات.');
        setErrorMsg(msg);
        notifyAction({ kind: 'ERROR', titleEn: 'Registration Error', titleAr: 'تعذر إنشاء الحساب', detailEn: msg, detailAr: msg });
        return;
      }
      setSession(data.user, data.access_token);
      notifyAction({
        kind: 'SAVED',
        titleEn: 'Account Created Successfully',
        titleAr: 'تم إنشاء الحساب بنجاح',
        detailEn: selectedPlanCode
          ? `Workspace provisioned with ${selectedPlanCode} free trial.`
          : 'Welcome to Trucker OS.',
        detailAr: selectedPlanCode
          ? `تم تفعيل البوابة مع تجربة مجانية لباقة ${selectedPlanCode}.`
          : 'مرحباً بك في منصة تراكر أُو إس.',
      });
      router.push(data.redirect_path || '/account');
    } catch {
      setErrorMsg(t('Network error completing registration.', 'خطأ في الاتصال أثناء إتمام التسجيل.'));
    } finally {
      release();
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-amber-500">
            {t('MULTI-ROLE & HYBRID 3PL ONBOARDING', 'التسجيل الموحد للناقلين والشاحنين وشركاء 3PL')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t('Create Your Trucker OS Account', 'أنشئ حسابك على منصة تراكر أُو إس')}
          </h1>
          <p className="text-sm theme-muted">
            {t(
              'Select your operational track, reserve your public organization slug, and launch directly into your portal.',
              'اختر مسار عملك، احجز رابط مؤسستك العام، وابدأ التشغيل مباشرة عبر بوابتك المخصصة.'
            )}
          </p>
        </div>
        <div className="text-xs theme-muted">
          {t('Already registered?', 'لديك حساب بالفعل؟')}{' '}
          <Link href="/login" className="font-bold text-amber-500 hover:underline">
            {t('Sign In →', 'تسجيل الدخول ←')}
          </Link>
        </div>
      </div>

      {selectedPlanCode && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span>
            <strong className="text-amber-400">{t('Selected Subscription Plan:', 'الباقة المختارة:')}</strong>{' '}
            <span className="font-mono font-bold">{selectedPlanCode}</span> ({selectedPlanCycle})
          </span>
          <Link href="/enterprise#subscription-plans" className="text-amber-400 font-bold hover:underline">
            {t('Change Plan', 'تغيير الباقة')}
          </Link>
        </div>
      )}

      {/* 4-Track Role Selector */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {TRACK_CARDS.map((card) => {
          const Icon = card.icon;
          const active = track === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => {
                setTrack(card.id);
                setErrorMsg('');
              }}
              className={`text-start p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                active
                  ? 'border-amber-500 bg-amber-500/10 ring-1 ring-amber-500/40'
                  : 'lightable-card hover:border-amber-500/40'
              }`}
            >
              <div className="space-y-2">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    active ? 'bg-amber-500 text-slate-950' : 'bg-amber-500/15 text-amber-500'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="font-extrabold text-sm leading-snug">
                  {t(card.titleEn, card.titleAr)}
                </div>
                <p className="text-[11px] theme-muted leading-relaxed">
                  {t(card.descEn, card.descAr)}
                </p>
              </div>
              <div className="text-[10px] font-mono font-bold text-amber-500 pt-2 border-t border-[var(--border-subtle)]">
                {t(card.rolesEn, card.rolesAr)}
              </div>
            </button>
          );
        })}
      </div>

      {/* 3-Step Wizard Container */}
      <div className="lightable-card rounded-3xl p-6 sm:p-8 space-y-6">
        {/* Step Indicator */}
        <div className="grid grid-cols-3 gap-2 pb-4 border-b border-[var(--border-subtle)] text-xs">
          {(
            [
              { n: 1, en: '1. Identity & WhatsApp', ar: '1. الهوية ورقم واتساب' },
              {
                n: 2,
                en: track === 'TRUCKER' ? '2. License & Truck Specs' : '2. Organization & Slug',
                ar: track === 'TRUCKER' ? '2. الرخصة وبيانات الشاحنة' : '2. المؤسسة والرابط العام',
              },
              { n: 3, en: '3. Currency & Security', ar: '3. العملة وكلمة المرور' },
            ] as const
          ).map((item) => {
            const isCurrent = step === item.n;
            const isDone = step > item.n;
            return (
              <div
                key={item.n}
                className={`p-3 rounded-xl border transition-colors font-bold flex items-center gap-2 ${
                  isCurrent
                    ? 'border-amber-500 bg-amber-500/10 text-amber-500'
                    : isDone
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                      : 'theme-surface theme-muted'
                }`}
              >
                {isDone && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span className="truncate">{t(item.en, item.ar)}</span>
              </div>
            );
          })}
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1: Identity & WhatsApp */}
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {t('Full Name (Arabic) *', 'الاسم الكامل (بالعربية) *')}
                </label>
                <input
                  required
                  value={fullNameAr}
                  onChange={(e) => setFullNameAr(e.target.value)}
                  placeholder="مثال: سالم عبدالله الحضرمي"
                  className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {t('Full Name (English)', 'الاسم الكامل (بالإنجليزية)')}
                </label>
                <input
                  value={fullNameEn}
                  onChange={(e) => setFullNameEn(e.target.value)}
                  placeholder="e.g. Salem Abdullah Al-Hadrami"
                  dir="ltr"
                  className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {t('Work or Personal Email *', 'البريد الإلكتروني *')}
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="dispatch@company.ye"
                  dir="ltr"
                  className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {t('WhatsApp Phone Number (Used for OTP & 2FA) *', 'رقم واتساب (يُستخدم لرموز التحقق 2FA) *')}
                </label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+967771234567"
                  dir="ltr"
                  className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Role-Specific Operational Details */}
          {step === 2 && track === 'TRUCKER' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Heavy Driver License / CDL Number *', 'رقم رخصة القيادة الثقيلة *')}
                  </label>
                  <input
                    required
                    value={driverLicense}
                    onChange={(e) => setDriverLicense(e.target.value)}
                    placeholder="YE-HVY-77401"
                    dir="ltr"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Truck Plate Number *', 'رقم لوحة الشاحنة *')}
                  </label>
                  <input
                    required
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    placeholder="YE-ADE-55210"
                    dir="ltr"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                  />
                </div>

                <div className="min-w-0">
                  <EquipmentSelect
                    value={truckType}
                    onChange={(code) => setTruckType(code)}
                    locale={locale}
                    label={t('Truck / Trailer Equipment Class (22 Types)', 'نوع الشاحنة / المقطورة (22 نوعاً)')}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Make, Model & VIN', 'الطراز ورقم الهيكل (VIN)')}
                  </label>
                  <input
                    value={truckModel}
                    onChange={(e) => setTruckModel(e.target.value)}
                    placeholder="Mercedes Actros 3340 · VIN WDB934..."
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <HubSearchCombobox
                    value={homeHub}
                    onChange={(code) => {
                      if (code) setHomeHub(code);
                    }}
                    locale={locale}
                    label={t('Home Corridor / Primary Hub (104 Yemen & GCC Hubs)', 'مركز التشغيل الرئيسي (104 محور في اليمن والخليج)')}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Target Daily Charter Rate (USD)', 'الأجر اليومي المستهدف (دولار)')}
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={5000}
                    value={dailyRateUsd}
                    onChange={(e) => setDailyRateUsd(e.target.value)}
                    dir="ltr"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={gccApproved}
                  onChange={(e) => setGccApproved(e.target.checked)}
                  className="accent-amber-500 w-4 h-4"
                />
                <span>
                  {t(
                    'Approved for GCC Cross-Border Corridors (Al Wadeeah / Shahn)',
                    'مصرّح بالعبور الحدودي للخليج (منفذ الوديعة / منفذ شحن)'
                  )}
                </span>
              </label>
            </div>
          )}

          {step === 2 && track !== 'TRUCKER' && (
            <div className="space-y-4">
              {track === 'HYBRID' && (
                <div className="p-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-xs space-y-1">
                  <div className="font-extrabold text-amber-500">
                    {t('Dual-Role HYBRID 3PL Mode Active', 'تفعيل حساب 3PL المزدوج (HYBRID)')}
                  </div>
                  <p className="theme-muted leading-relaxed">
                    {t(
                      'Your organization receives unified access to Shipper, Carrier, and Broker workspaces so you can both publish overflow loads and rent out your own fleet under one US GAAP ledger.',
                      'تحصل مؤسستك على صلاحية موحدة لبوابات الشاحن والناقل والوسيط لنشر الشحنات وتشغيل أسطولك ضمن دفتر محاسبي موحد.'
                    )}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Company Legal Name (Arabic) *', 'الاسم القانوني للشركة (عربي) *')}
                  </label>
                  <input
                    required
                    value={companyNameAr}
                    onChange={(e) => setCompanyNameAr(e.target.value)}
                    placeholder="مثال: شركة البحر الأحمر للشحن واللوجستيات"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Company Legal Name (English) *', 'الاسم القانوني للشركة (إنجليزي) *')}
                  </label>
                  <input
                    required
                    value={companyNameEn}
                    onChange={(e) => setCompanyNameEn(e.target.value)}
                    placeholder="e.g. Red Sea Freight & Logistics"
                    dir="ltr"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Live Public Slug Reservation */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold block">
                  {t('Reserve Public Organization & White-Label Login Slug', 'احجز الرابط العام وبوابة الدخول الخاصة بمؤسستك')}
                </label>
                <div className="flex items-center rounded-xl border theme-input overflow-hidden" dir="ltr">
                  <span className="px-3 py-2.5 text-xs font-mono theme-muted border-e border-[var(--border-subtle)] bg-[var(--bg-app)]">
                    trucker-ye.online/
                  </span>
                  <input
                    value={tenantSlug}
                    onChange={(e) => setTenantSlug(normalizeSlug(e.target.value))}
                    placeholder="red-sea-logistics"
                    className="flex-1 bg-transparent px-3 py-2.5 font-mono text-sm focus:outline-none"
                  />
                  <div className="px-3">
                    {slugStatus.checking ? (
                      <Loader2 className="w-4 h-4 animate-spin theme-muted" />
                    ) : slugStatus.available === true ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    ) : slugStatus.available === false ? (
                      <AlertCircle className="w-4 h-4 text-rose-500" />
                    ) : null}
                  </div>
                </div>
                {slugStatus.available === true && (
                  <div className="text-[11px] font-semibold text-emerald-500">
                    {t(
                      `Available! Your white-label login will be live at /${normalizeSlug(tenantSlug)}/login`,
                      `متاح! ستعمل بوابة الدخول الخاصة بشركتك على /${normalizeSlug(tenantSlug)}/login`
                    )}
                  </div>
                )}
                {slugStatus.available === false && (
                  <div className="text-[11px] text-rose-500 space-y-1">
                    <div>{slugStatus.reason}</div>
                    {slugStatus.suggestions && slugStatus.suggestions.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="theme-muted">{t('Try:', 'جرّب:')}</span>
                        {slugStatus.suggestions.map((sug) => (
                          <button
                            key={sug}
                            type="button"
                            onClick={() => setTenantSlug(sug)}
                            className="px-2 py-0.5 rounded-md border theme-surface font-mono text-amber-500 cursor-pointer"
                          >
                            {sug}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Commercial Reg / DOT / Tax ID', 'السجل التجاري / الرقم الضريبي')}
                  </label>
                  <input
                    value={commercialRegId}
                    onChange={(e) => setCommercialRegId(e.target.value)}
                    placeholder="CR-YE-2026-8812"
                    dir="ltr"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <HubSearchCombobox
                    value={homeHub}
                    onChange={(code) => {
                      if (code) setHomeHub(code);
                    }}
                    locale={locale}
                    label={t('Primary Hub / Warehouse (110 Yemen & GCC Hubs)', 'المركز الرئيسي / المستودع (110 محور)')}
                  />
                </div>

                {track === 'SHIPPER' ? (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Primary Cargo Category', 'نوع البضائع الرئيسي')}
                    </label>
                    <select
                      value={cargoCategory}
                      onChange={(e) => setCargoCategory(e.target.value)}
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
                    >
                      {CARGO_CATEGORIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {t(c.en, c.ar)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Active Fleet Size (Trucks)', 'حجم الأسطول (عدد الشاحنات)')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={fleetSize}
                      onChange={(e) => setFleetSize(e.target.value)}
                      dir="ltr"
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                    />
                  </div>
                )}
              </div>

              {(track === 'SHIPPER' || track === 'HYBRID') && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Team / Sub-User Seat Count', 'عدد مقاعد فريق العمل والمستخدمين الفرعيين')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={seatCount}
                      onChange={(e) => setSeatCount(e.target.value)}
                      dir="ltr"
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 font-mono text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Secondary Dispatch / VIN Note (Optional)', 'ملاحظات إضافية للتشغيل (اختياري)')}
                    </label>
                    <input
                      value={vinOrChassis}
                      onChange={(e) => setVinOrChassis(e.target.value)}
                      placeholder={t('e.g. Bonded warehouse in Aden Free Zone', 'مثال: مستودع جمركي في المنطقة الحرة عدن')}
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Currency, Locale & Strong Password */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Default Display Currency', 'عملة العرض الافتراضية')}
                  </label>
                  <select
                    value={preferredCurrency}
                    onChange={(e) => setPreferredCurrency(e.target.value as CurrencyCode)}
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {locale === 'ar' ? CURRENCY_SPECS[c].nameAr : CURRENCY_SPECS[c].nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Preferred Settlement / Escrow Currency', 'عملة التسوية / الضمان المفضلة')}
                  </label>
                  <select
                    value={payoutCurrency}
                    onChange={(e) => setPayoutCurrency(e.target.value as CurrencyCode)}
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
                  >
                    {CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>
                        {locale === 'ar' ? CURRENCY_SPECS[c].nameAr : CURRENCY_SPECS[c].nameEn}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Preferred Interface Language', 'لغة الواجهة الافتراضية')}
                  </label>
                  <select
                    value={preferredLocale}
                    onChange={(e) => setPreferredLocale(e.target.value as 'ar' | 'en')}
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm cursor-pointer"
                  >
                    <option value="ar">العربية (RTL)</option>
                    <option value="en">English (LTR)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Create Strong Password (min 8 chars) *', 'أنشئ كلمة مرور قوية (8 أحرف على الأقل) *')}
                  </label>
                  <input
                    required
                    type="password"
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <PasswordStrengthMeter password={password} />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Confirm Password *', 'تأكيد كلمة المرور *')}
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
                  {confirmPassword && confirmPassword !== password && (
                    <div className="text-[11px] font-semibold text-rose-500">
                      {t('Passwords do not match yet.', 'كلمتا المرور غير متطابقتين.')}
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-start gap-3 p-4 rounded-2xl border theme-surface cursor-pointer">
                <input
                  type="checkbox"
                  checked={enable2fa}
                  onChange={(e) => setEnable2fa(e.target.checked)}
                  className="accent-emerald-500 w-4 h-4 mt-0.5"
                />
                <div className="space-y-0.5 text-xs">
                  <div className="font-bold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      {t(
                        'Enable WhatsApp 2FA at every login (Opt-in)',
                        'تفعيل التحقق الثنائي عبر واتساب عند كل تسجيل دخول (اختياري)'
                      )}
                    </span>
                  </div>
                  <p className="theme-muted">
                    {t(
                      'Note: WhatsApp 2FA is automatically enforced on sensitive actions (password changes, QuickPay withdrawals, and payout wallet edits).',
                      'ملاحظة: يُفرض التحقق الثنائي عبر واتساب تلقائياً عند الإجراءات الحساسة مثل تغيير كلمة المرور أو سحب السداد السريع أو تعديل المحفظة.'
                    )}
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-[var(--border-subtle)]">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setStep((prev) => (prev === 3 ? 2 : 1));
                }}
                className="px-4 py-2.5 rounded-xl border theme-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                <span>{t('Previous Step', 'الخطوة السابقة')}</span>
              </button>
            ) : (
              <Link href="/login" className="text-xs font-semibold theme-muted hover:text-amber-500">
                {t('Back to Sign In', 'العودة لتسجيل الدخول')}
              </Link>
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={() => {
                  if (step === 1 && validateStep1()) setStep(2);
                  else if (step === 2 && validateStep2()) setStep(3);
                }}
                className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>{t('Continue', 'متابعة')}</span>
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  {submitting
                    ? t('Provisioning Workspace...', 'جاري تهيئة حسابك ومؤسستك...')
                    : t('Complete Registration & Enter Portal', 'إتمام التسجيل والدخول للبوابة')}
                </span>
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
