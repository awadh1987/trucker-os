'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Building2,
  Check,
  Crown,
  Globe,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_HYBRID_GUARDRAILS,
  calculateSubscriptionTotalCents,
  resolveEffectiveFeeSchedule,
  type GlobalFeeGuardrailsInput,
  type PromoDiscountCode,
  type SubscriptionBillingCycle,
  type SubscriptionTierCategory,
  type SubscriptionTierRecord,
  type TenantSubscriptionState,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';
import { useFeedbackAndSafety, useSafeAction } from '../context/FeedbackAndSafetyContext';
import { TwelveCycleLoader } from './TwelveCycleLoader';

interface SubscriptionPricingShowcaseProps {
  mode?: 'public' | 'tenant-billing' | 'register-picker';
  defaultCategory?: SubscriptionTierCategory | 'ALL';
  selectedTierId?: string;
  onSelectTier?: (tier: SubscriptionTierRecord, cycle: SubscriptionBillingCycle) => void;
  compact?: boolean;
}

const CATEGORY_TABS: { id: SubscriptionTierCategory | 'ALL'; en: string; ar: string }[] = [
  { id: 'ALL', en: 'All Plans', ar: 'جميع الباقات' },
  { id: 'CARRIER_FLEET', en: 'Carrier & Fleet', ar: 'الناقلون والأساطيل' },
  { id: 'SHIPPER_ENTERPRISE', en: 'Shipper & Enterprise', ar: 'الشاحنون والمؤسسات' },
  { id: 'BROKER_3PL', en: 'Broker & 3PL', ar: 'الوساطة و3PL' },
  { id: 'WHITE_LABEL', en: 'White-Label Subdomain', ar: 'الهوية الخاصة والنطاق' },
];

export function SubscriptionPricingShowcase({
  mode = 'public',
  defaultCategory = 'ALL',
  selectedTierId,
  onSelectTier,
  compact = false,
}: SubscriptionPricingShowcaseProps) {
  const { t, formatMoney, currency, user, authFetch, refreshFeeSchedule } = useTrucker();
  const { notifyAction } = useFeedbackAndSafety();

  const [tiers, setTiers] = useState<SubscriptionTierRecord[]>([]);
  const [promos, setPromos] = useState<PromoDiscountCode[]>([]);
  const [pricingConfig, setPricingConfig] = useState<GlobalFeeGuardrailsInput>(
    DEFAULT_HYBRID_GUARDRAILS
  );
  const [activeSub, setActiveSub] = useState<TenantSubscriptionState | null>(null);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState<SubscriptionTierCategory | 'ALL'>(defaultCategory);
  const [billingCycle, setBillingCycle] = useState<SubscriptionBillingCycle>('ANNUAL');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<PromoDiscountCode | null>(null);
  const [activeCheckoutTierId, setActiveCheckoutTierId] = useState<string | null>(null);

  const loadPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/v2/platform/plans', { credentials: 'include' });
      if (res.ok) {
        const json = await res.json();
        setTiers(Array.isArray(json.tiers) ? json.tiers : []);
        setPromos(Array.isArray(json.promos) ? json.promos : []);
        if (json.pricingConfig) {
          setPricingConfig(json.pricingConfig as GlobalFeeGuardrailsInput);
        }
      }
      if (user) {
        const subRes = await authFetch('/v2/platform/subscription/me');
        if (subRes.ok) {
          const subJson = await subRes.json();
          setActiveSub((subJson.subscription as TenantSubscriptionState) || null);
        }
      }
    } catch {
      // Non-blocking fallback
    } finally {
      setLoading(false);
    }
  }, [authFetch, user]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  const filteredTiers = useMemo(() => {
    return tiers.filter((tier) => category === 'ALL' || tier.category === category);
  }, [tiers, category]);

  const handleApplyPromo = () => {
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setAppliedPromo(null);
      return;
    }
    const found = promos.find((p) => p.code.toUpperCase() === clean && p.active);
    if (!found) {
      notifyAction({
        kind: 'WARNING',
        titleEn: 'Invalid Promo Code',
        titleAr: 'كود الخصم غير صالح',
        detailEn: `Code "${clean}" is not active or has reached its limit.`,
        detailAr: `الكود "${clean}" غير نشط أو تجاوز الحد الأقصى للاستخدام.`,
      });
      return;
    }
    setAppliedPromo(found);
    notifyAction({
      kind: 'SAVED',
      titleEn: `Promo ${found.code} Applied (${found.discountPct}% Off)`,
      titleAr: `تم تطبيق كود الخصم ${found.code} (${found.discountPct}%)`,
      detailEn: found.descriptionEn,
      detailAr: found.descriptionAr,
      refCode: found.code,
    });
  };

  const executeCheckout = useCallback(
    async (idempotencyKey: string, tier: SubscriptionTierRecord) => {
      setActiveCheckoutTierId(tier.id);
      try {
        const res = await authFetch('/v2/platform/subscription/checkout', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': idempotencyKey,
          },
          body: JSON.stringify({
            tierId: tier.id,
            billingCycle,
            promoCode: appliedPromo?.code || '',
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          notifyAction({
            kind: 'ERROR',
            titleEn: 'Subscription Activation Failed',
            titleAr: 'تعذر تفعيل الباقة',
            detailEn: json?.detail || 'Please try again.',
            detailAr: json?.detail || 'يرجى المحاولة مجدداً.',
          });
          return;
        }
        if (json.subscription) {
          setActiveSub(json.subscription as TenantSubscriptionState);
        }
        await refreshFeeSchedule();
        notifyAction({
          kind: 'PAYMENT',
          titleEn: `${tier.nameEn} Activated`,
          titleAr: `تم تفعيل ${tier.nameAr}`,
          detailEn: `US GAAP GL 4040 journal posted (${formatMoney(json.quote?.netPayableCents || 0)}). Your discounted per-operation fees are now active.`,
          detailAr: `تم ترحيل القيد المحاسبي لحساب 4040 (${formatMoney(json.quote?.netPayableCents || 0)}) وتفعيل خصومات العمولات التشغيلية فوراً.`,
          refCode: json.invoiceNumber,
        });
      } catch {
        notifyAction({
          kind: 'ERROR',
          titleEn: 'Network Error',
          titleAr: 'خطأ في الاتصال',
          detailEn: 'Could not reach the billing ledger.',
          detailAr: 'تعذر الوصول إلى نظام الفوترة.',
        });
      } finally {
        setActiveCheckoutTierId(null);
      }
    },
    [appliedPromo?.code, authFetch, billingCycle, formatMoney, notifyAction, refreshFeeSchedule]
  );

  const safeCheckout = useSafeAction(executeCheckout, {
    showOverlay: true,
    overlayLabelEn: 'Activating subscription & posting GAAP invoice...',
    overlayLabelAr: 'جاري تفعيل الاشتراك وترحيل الفاتورة المحاسبية...',
  });

  if (loading) {
    return (
      <div className="theme-card rounded-3xl p-8 flex justify-center">
        <TwelveCycleLoader
          variant="inline"
          label={t('Loading live subscription plans...', 'جاري تحميل باقات الاشتراك الحية...')}
        />
      </div>
    );
  }

  return (
    <section id="subscription-plans" className="space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-mono font-bold text-amber-500 inline-flex items-center gap-1.5">
            <Crown className="w-4 h-4 shrink-0" />
            <span>
              {t(
                `TRANSPARENT 4-CURRENCY SUBSCRIPTIONS · DISPLAYING ${currency}`,
                `باقات شفافة بـ 4 عملات حية · العرض بعملة ${currency}`
              )}
            </span>
          </div>
          <h2 className={`${compact ? 'text-xl' : 'text-2xl sm:text-3xl'} font-extrabold tracking-tight`}>
            {mode === 'tenant-billing'
              ? t('Organization Subscription & Billing Tier', 'باقة اشتراك المؤسسة والفوترة')
              : t('Scale from Single Truck to Sovereign White-Label Network', 'خطط مرنة من شاحنة واحدة إلى شبكة مؤسسية بهوية خاصة')}
          </h2>
          <p className="text-xs sm:text-sm theme-muted max-w-2xl">
            {t(
              'Hybrid pricing that rewards scale: higher subscription tiers automatically lower your per-operation Marketplace Take-Rate (from 3.50% down to 1.50%) and 48h QuickPay fees (from 2.50% down to 1.50%) across USD, SAR, YER Aden & YER Sanaa.',
              'تسعير هجين يكافئ النمو: الباقات الأعلى تخفض تلقائياً عمولة السوق المفتوح (من 3.50% حتى 1.50%) ورسوم السداد السريع 48 ساعة (من 2.50% حتى 1.50%) بجميع العملات الأربع.'
            )}
          </p>
        </div>

        {/* Billing Cycle Toggle + Promo Input */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border theme-surface p-1 gap-1 text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle('MONTHLY')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer transition-colors ${
                billingCycle === 'MONTHLY'
                  ? 'bg-amber-500 text-slate-950'
                  : 'theme-muted hover:text-[var(--text-primary)]'
              }`}
            >
              {t('Monthly', 'شهري')}
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('ANNUAL')}
              className={`px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                billingCycle === 'ANNUAL'
                  ? 'bg-amber-500 text-slate-950'
                  : 'theme-muted hover:text-[var(--text-primary)]'
              }`}
            >
              <span>{t('Annual', 'سنوي')}</span>
              <span className="text-[10px] font-mono opacity-90">-20%–25%</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <input
              value={promoInput}
              onChange={(e) => setPromoInput(e.target.value)}
              placeholder={t('Promo code (e.g. YEMEN2026)', 'كود خصم (مثل YEMEN2026)')}
              dir="ltr"
              className="theme-input rounded-xl px-3 py-1.5 text-xs font-mono w-44"
            />
            <button
              type="button"
              onClick={handleApplyPromo}
              className="px-3 py-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Tag className="w-3.5 h-3.5" />
              <span>{t('Apply', 'تطبيق')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Active Subscription Banner (when signed in) */}
      {activeSub && mode !== 'register-picker' && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              <strong className="text-emerald-300">
                {t('Active Plan:', 'الباقة النشطة:')}
              </strong>{' '}
              {t(activeSub.tierNameEn, activeSub.tierNameAr)} ({activeSub.billingCycle}) ·{' '}
              <span className="font-mono">{activeSub.lastInvoiceNumber}</span>
            </span>
          </div>
          <span className="font-mono text-[11px] theme-muted">
            {t('Renews', 'التجديد')}: {activeSub.currentPeriodEnd.slice(0, 10)}
          </span>
        </div>
      )}

      {/* Category Filter Tabs */}
      {mode !== 'register-picker' && (
        <div className="flex flex-wrap gap-1.5">
          {CATEGORY_TABS.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 border-amber-500'
                    : 'border-[var(--border-subtle)] theme-surface theme-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {t(cat.en, cat.ar)}
              </button>
            );
          })}
        </div>
      )}

      {/* Tiers Grid */}
      <div className={`grid grid-cols-1 md:grid-cols-2 ${compact ? 'xl:grid-cols-3' : 'xl:grid-cols-3'} gap-5`}>
        {filteredTiers.map((tier) => {
          const quote = calculateSubscriptionTotalCents(tier, billingCycle, appliedPromo);
          const tierFee = resolveEffectiveFeeSchedule({
            guardrails: pricingConfig,
            activeTier: tier,
            tiersCatalog: tiers,
          });
          const isFreeTier = tier.monthlyPriceCents === 0;
          const isCurrent = activeSub?.tierId === tier.id;
          const isPicked = selectedTierId === tier.id || selectedTierId === tier.code;
          const isBusy = safeCheckout.busy && activeCheckoutTierId === tier.id;

          return (
            <div
              key={tier.id}
              className={`rounded-3xl p-6 flex flex-col justify-between gap-5 border transition-all ${
                tier.isPopular || isPicked
                  ? 'lightable-card border-amber-500/60 shadow-lg shadow-amber-500/10'
                  : 'theme-card border-[var(--border-subtle)]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-500">
                      {tier.category === 'CARRIER_FLEET' && <Truck className="w-3.5 h-3.5" />}
                      {tier.category === 'SHIPPER_ENTERPRISE' && <Building2 className="w-3.5 h-3.5" />}
                      {tier.category === 'BROKER_3PL' && <Zap className="w-3.5 h-3.5" />}
                      {tier.category === 'WHITE_LABEL' && <Globe className="w-3.5 h-3.5" />}
                      <span>{tier.code}</span>
                    </div>
                    <h3 className="text-lg font-extrabold leading-snug">
                      {t(tier.nameEn, tier.nameAr)}
                    </h3>
                    <p className="text-xs theme-muted leading-relaxed">
                      {t(tier.taglineEn, tier.taglineAr)}
                    </p>
                  </div>
                  {tier.isPopular && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-extrabold whitespace-nowrap inline-flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      <span>{t('Most Popular', 'الأكثر طلباً')}</span>
                    </span>
                  )}
                </div>

                {/* Live 4-Currency Price Display */}
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-4 space-y-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-extrabold font-mono text-amber-500" dir="ltr">
                      {isFreeTier ? t('Free ($0)', 'مجاني ($0)') : formatMoney(quote.effectiveMonthlyCents)}
                    </span>
                    <span className="text-xs theme-muted">
                      / {t('month', 'شهرياً')}
                    </span>
                  </div>
                  {!isFreeTier && billingCycle === 'ANNUAL' && (
                    <div className="text-[11px] text-emerald-400 font-semibold">
                      {t(
                        `Billed ${formatMoney(quote.netPayableCents)}/yr · Save ${tier.annualDiscountPct}%`,
                        `فوترة سنوية ${formatMoney(quote.netPayableCents)} · وفّر ${tier.annualDiscountPct}%`
                      )}
                    </div>
                  )}
                  {isFreeTier && (
                    <div className="text-[11px] text-emerald-400 font-semibold">
                      {t(
                        'Pay-as-you-go · Zero monthly fee',
                        'ادفع حسب الاستخدام · بدون رسوم شهرية'
                      )}
                    </div>
                  )}
                  {quote.promoDiscountCents > 0 && appliedPromo && !isFreeTier && (
                    <div className="text-[11px] text-amber-400 font-mono">
                      {appliedPromo.code}: -{formatMoney(quote.promoDiscountCents)}
                    </div>
                  )}
                  <div className="text-[11px] theme-muted pt-1">
                    {isFreeTier
                      ? t('Instant access · Upgrade anytime', 'تفعيل فوري · قابل للترقية بأي وقت')
                      : t(
                          `${tier.trialDays}-day trial · ${tier.gracePeriodDays}-day grace period`,
                          `تجربة ${tier.trialDays} يوماً · مهلة سماح ${tier.gracePeriodDays} أيام`
                        )}
                  </div>
                </div>

                {/* Per-Operation Fee Perks Strip (Hybrid Monetization Advantage) */}
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3 space-y-2">
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">
                    {t('Per-Operation Fee Rates (GL 4020 / 4030)', 'العمولات التشغيلية للباقة (4020 / 4030)')}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-2">
                      <span className="text-[10px] theme-muted block">
                        {t('Marketplace Take-Rate', 'عمولة السوق')}
                      </span>
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <strong className="text-sm text-[var(--text-primary)]">
                          {(tierFee.effectiveMarketplaceBps / 100).toFixed(2)}%
                        </strong>
                        {tierFee.marketplaceDiscountBps > 0 && (
                          <span className="text-[10px] font-bold text-emerald-400">
                            -{(tierFee.marketplaceDiscountBps / 100).toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/80 px-2.5 py-2">
                      <span className="text-[10px] theme-muted block">
                        {t('48h QuickPay Fee', 'السداد السريع 48 س')}
                      </span>
                      <div className="flex items-baseline gap-1.5 font-mono">
                        <strong className="text-sm text-[var(--text-primary)]">
                          {(tierFee.effectiveQuickpayBps / 100).toFixed(2)}%
                        </strong>
                        {tierFee.quickpayDiscountBps > 0 && (
                          <span className="text-[10px] font-bold text-emerald-400">
                            -{(tierFee.quickpayDiscountBps / 100).toFixed(2)}%
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-secondary)] px-0.5">
                    <span>{t('AI Voice Allowance:', 'المساعد الصوتي الذكي:')}</span>
                    <strong className="text-[var(--text-primary)]">
                      {tierFee.aiVoiceMinutesPerMonth < 0
                        ? t('Unlimited', 'غير محدود')
                        : `${tierFee.aiVoiceMinutesPerMonth} ${t('min/mo', 'دقيقة/شهر')}`}
                    </strong>
                  </div>
                </div>

                {/* Quotas Summary */}
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                  <div className="rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5">
                    <span className="theme-muted block">{t('Trucks', 'الشاحنات')}</span>
                    <strong>{tier.quotas.maxTrucks < 0 ? t('Unlimited', 'غير محدود') : tier.quotas.maxTrucks}</strong>
                  </div>
                  <div className="rounded-xl border border-[var(--border-subtle)] px-2.5 py-1.5">
                    <span className="theme-muted block">{t('Shipments/mo', 'الشحنات/شهر')}</span>
                    <strong>
                      {tier.quotas.maxShipmentsPerMonth < 0
                        ? t('Unlimited', 'غير محدود')
                        : tier.quotas.maxShipmentsPerMonth}
                    </strong>
                  </div>
                </div>

                {/* Feature Bullets */}
                <ul className="space-y-2 text-xs">
                  {(t('en', 'ar') === 'ar' ? tier.featuresAr : tier.featuresEn).map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action CTA */}
              <div className="pt-2">
                {mode === 'register-picker' && onSelectTier ? (
                  <button
                    type="button"
                    onClick={() => onSelectTier(tier, billingCycle)}
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                      isPicked
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {isPicked
                      ? t('Selected for Registration ✓', 'محددة للتسجيل ✓')
                      : t('Select This Plan', 'اختيار هذه الباقة')}
                  </button>
                ) : user ? (
                  <button
                    type="button"
                    disabled={safeCheckout.busy || isCurrent}
                    onClick={() => void safeCheckout.run(tier)}
                    className={`w-full py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${
                      isCurrent
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {isBusy && <TwelveCycleLoader variant="button" size={16} />}
                    <span>
                      {isCurrent
                        ? t('Current Active Plan', 'باقتك الحالية النشطة')
                        : t('Activate / Upgrade Now', 'تفعيل أو ترقية الآن')}
                    </span>
                  </button>
                ) : (
                  <Link
                    href={`/register?plan=${encodeURIComponent(tier.code)}&cycle=${billingCycle}`}
                    className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{t('Start Free Trial', 'ابدأ التجربة المجانية')}</span>
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
