'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  FileCheck2,
  Lock,
  Package,
  ShieldCheck,
  Snowflake,
  Truck,
} from 'lucide-react';
import {
  EQUIPMENT_CATEGORIES,
  MASTER_EQUIPMENT_CATALOG,
  type TruckUnitSummary,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';
import { MediaFrame } from './MediaFrame';
import { CorridorRateEstimator } from './CorridorRateEstimator';
import { SubscriptionPricingShowcase } from './SubscriptionPricingShowcase';

export function ForShippersLanding() {
  const { t, formatMoney, apiBase } = useTrucker();
  const [readyTrucks, setReadyTrucks] = useState<TruckUnitSummary[]>([]);

  useEffect(() => {
    let active = true;
    fetch(`${apiBase}/v2/marketplace/overview`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.trucks) {
          setReadyTrucks(data.trucks.slice(0, 3));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [apiBase]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
      {/* Editorial Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 space-y-6">
          <div className="text-xs font-semibold text-amber-500 tracking-wide">
            {t('SHIPPERS, COMMODITY TRADERS & FREIGHT BROKERS', 'بوابة الشاحنين والتجار ووسطاء الشحن')}
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.12] tracking-tight">
            {t(
              'Source Verified Capacity Across Yemen & GCC Without Brokerage Blind Spots.',
              'وفّر شاحنات موثوقة بين اليمن والخليج بضمان مالي وتتبع كامل.'
            )}
          </h1>
          <p className="text-base theme-muted leading-relaxed">
            {t(
              'Publish freight loads for competitive bidding or directly rent vetted flatbeds, reefers, and container chassis. Every shipment is protected by milestone escrow, digital ePOD verification, and guest PII masking.',
              'انشر شحناتك للمنافسة بين الناقلين أو استأجر مباشرة شاحنات سطحات وبرادات وشاسيهات حاويات معتمدة، مع ضمان مالي مرحلي وإثبات تسليم رقمي وإخفاء بيانات الاتصال عن الضيوف.'
            )}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/shipper-portal"
              className="px-6 py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm whitespace-nowrap flex items-center gap-2 transition-colors"
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>{t('Publish a Shipment', 'انشر شحنة الآن')}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>
            <Link
              href="/market?tab=trucks"
              className="px-5 py-3.5 rounded-xl border theme-surface text-sm font-bold whitespace-nowrap hover:border-amber-500/60 transition-colors"
            >
              {t('Rent Available Trucks', 'استأجر شاحنة جاهزة')}
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs theme-muted pt-2 border-t border-[var(--border-subtle)]">
            <span>{t('KYC-Verified Fleets', 'أساطيل موثّقة')}</span>
            <span>·</span>
            <span>{t('USD / SAR / YER Dual-Zone Quotes', 'تسعير بـ 4 عملات')}</span>
            <span>·</span>
            <span>{t('48-Hour Post-ePOD Escrow Release', 'تحرير الضمان بعد إثبات التسليم')}</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <MediaFrame
            src="/images/media_aden_port_terminal.jpg"
            alt={t('Aden Port container terminal and freight dispatch', 'ميناء عدن ومنصة تحميل الحاويات')}
            aspectClassName="aspect-[16/10]"
            className="rounded-3xl border border-[var(--border-subtle)] shadow-2xl"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono text-amber-300">
                {t('PORT-TO-INLAND & CROSS-BORDER DISPATCH', 'شحن من الموانئ وإلى الممرات الحدودية')}
              </div>
              <div className="text-lg font-bold">
                {t('Direct Truck Rental + Competitive Load Bidding', 'تأجير شاحنات مباشر + عروض أسعار تنافسية')}
              </div>
            </div>
          </MediaFrame>
        </div>
      </section>

      {/* Two Booking Modes Comparison */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="lightable-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div className="text-xs font-mono theme-muted">
              {t('MODE 01 · INSTANT CAPACITY', 'النمط 01 · سعة فورية')}
            </div>
            <h2 className="text-2xl font-extrabold">
              {t('Direct Truck Rental & Tender', 'التأجير المباشر للشاحنات المتاحة')}
            </h2>
            <p className="text-sm theme-muted leading-relaxed">
              {t(
                'Need an urgent reefer in Aden or a 40ft container chassis at Al Hudaydah? Filter live trucks by equipment class, GPS proximity, and daily rate, then send a binding rental tender in seconds.',
                'تحتاج براد عاجل في عدن أو شاسيه حاويات 40 قدم في الحديدة؟ صفِّ الشاحنات الحية حسب نوع المعدة والموقع والسعر اليومي وأرسل طلب استئجار ملزم خلال ثوانٍ.'
              )}
            </p>
          </div>
          <Link
            href="/market?tab=trucks"
            className="inline-flex items-center gap-2 text-sm font-bold text-amber-500 hover:underline"
          >
            <span>{t('Explore Live Trucks in Marketplace', 'استعرض الشاحنات المتاحة في السوق')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </Link>
        </div>

        <div className="lightable-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="w-11 h-11 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="text-xs font-mono theme-muted">
              {t('MODE 02 · COMPETITIVE DISCOVERY', 'النمط 02 · تسعير تنافسي')}
            </div>
            <h2 className="text-2xl font-extrabold">
              {t('Publish Freight Loads for Sealed Bids', 'نشر الشحنات لاستقبال عروض الأسعار')}
            </h2>
            <p className="text-sm theme-muted leading-relaxed">
              {t(
                'Post origin, destination, tonnage, and target USD budget. Verified fleet operators compete with transparent bids while your company phone and warehouse gate details stay masked until booking.',
                'أدرج نقطة الانطلاق والوجهة والوزن والميزانية المستهدفة ليتنافس الناقلون المعتمدون بعروض شفافة، مع إخفاء رقم هاتفك وبيانات المستودع حتى تأكيد الترسية.'
              )}
            </p>
          </div>
          <Link
            href="/shipper-portal"
            className="inline-flex items-center gap-2 text-sm font-bold text-amber-500 hover:underline"
          >
            <span>{t('Open Shipper & Broker Portal', 'افتح بوابة الشاحنين والوسطاء')}</span>
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </Link>
        </div>
      </section>

      {/* Embedded Instant Corridor Rate Estimator */}
      <CorridorRateEstimator />

      {/* Cold-Chain, Customs & Security Proof Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5">
          <MediaFrame
            src="/images/media_reefer_cold_chain.jpg"
            alt={t('Refrigerated medical and perishable cold-chain transport', 'نقل مبرد للأدوية والمواد الغذائية')}
            aspectClassName="aspect-[4/3]"
            className="rounded-3xl h-full border border-[var(--border-subtle)]"
          >
            <div className="space-y-1">
              <div className="text-xs font-mono text-amber-300">
                {t('PHARMA & PERISHABLE TELEMETRY', 'تتبع السلسلة الباردة والأدوية')}
              </div>
              <div className="text-base font-bold">
                {t('Continuous -18°C / +4°C Reefer Verification', 'مراقبة مستمرة لدرجات التبريد -18° / +4°')}
              </div>
            </div>
          </MediaFrame>
        </div>

        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            {
              icon: ShieldCheck,
              titleEn: 'Escrow Trust Account',
              titleAr: 'حساب أمانة الضمان المالي',
              descEn:
                'Funds stay ring-fenced in Account 1010 until verified delivery—never released prematurely.',
              descAr:
                'تبقى أموال الشحنة محمية في حساب الضمان حتى تأكيد التسليم الفعلي دون أي مخاطرة.',
            },
            {
              icon: Lock,
              titleEn: 'Guest PII Masking',
              titleAr: 'حماية خصوصية بيانات الشاحن',
              descEn:
                'Public marketplace visitors see route and cargo specs only; direct contacts unlock exclusively for KYC-verified partners.',
              descAr:
                'تظهر تفاصيل المسار والحمولة للعامة بينما تبقى أرقام الهواتف والبيانات الحساسة محجوبة عن الضيوف.',
            },
            {
              icon: Snowflake,
              titleEn: '22 Specialized Equipment Classes',
              titleAr: '22 نوع شاحنة ومعدة متخصصة',
              descEn:
                'Filter flatbeds, step-decks, lowboys, curtainsiders, dual-temp pharma reefers, container chassis, tankers, and car/livestock carriers.',
              descAr:
                'تصفية دقيقة للسطحات واللوبويد والستائر وبرادات الأدوية وشاسيهات الحاويات والصهاريج وناقلات السيارات والمواشي.',
            },
            {
              icon: FileCheck2,
              titleEn: 'Audit-Ready GAAP Invoices',
              titleAr: 'فواتير متوافقة مع US GAAP',
              descEn:
                'Every freight order produces balanced double-entry receipts across USD, SAR, YER Aden, and YER Sana’a.',
              descAr:
                'كل شحنة تُصدر قيوداً محاسبية متوازنة وفواتير جاهزة للمراجعة بجميع العملات الأربع.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.titleEn} className="lightable-card rounded-2xl p-5 space-y-2.5">
                <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-500 flex items-center justify-center">
                  <Icon className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-base">{t(item.titleEn, item.titleAr)}</h3>
                <p className="text-xs theme-muted leading-relaxed">{t(item.descEn, item.descAr)}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* 22-Type Commercial Equipment Coverage */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-500">
              {t('FULL FLEET COVERAGE · 22 EQUIPMENT TYPES', 'تغطية شاملة · 22 نوع معدة وشاحنة')}
            </div>
            <h2 className="text-2xl font-extrabold">
              {t('Match Every Commodity to the Right Commercial Trailer', 'طابق كل بضاعة مع الشاحنة والمقطورة المناسبة')}
            </h2>
          </div>
          <Link
            href="/shipper-portal"
            className="text-xs font-bold text-amber-500 hover:underline whitespace-nowrap"
          >
            {t('Publish Shipment Now →', 'انشر شحنتك الآن ←')}
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {EQUIPMENT_CATEGORIES.map((cat) => {
            const items = MASTER_EQUIPMENT_CATALOG.filter((eq) => eq.category === cat.id);
            return (
              <div key={cat.id} className="lightable-card rounded-2xl p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                  <h3 className="text-sm font-extrabold text-[var(--text-primary)]">
                    {t(cat.labelEn, cat.labelAr)}
                  </h3>
                  <span className="font-mono text-[11px] font-bold text-amber-500">
                    {items.length}
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs">
                  {items.map((eq) => (
                    <li key={eq.code} className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {t(eq.nameEn, eq.nameAr)}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums theme-muted">
                        {eq.typicalPayloadMinTons}–{eq.typicalPayloadMaxTons}t
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Ready Trucks Strip */}
      {readyTrucks.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-amber-500">
                {t('READY FLEET CAPACITY', 'شاحنات جاهزة للتحميل الفوري')}
              </div>
              <h2 className="text-2xl font-extrabold">
                {t('Verified Trucks Ready for Direct Rental Today', 'شاحنات معتمدة جاهزة للاستئجار المباشر اليوم')}
              </h2>
            </div>
            <Link
              href="/market?tab=trucks"
              className="text-sm font-bold text-amber-500 hover:underline flex items-center gap-1"
            >
              <span>{t('View All Available Trucks', 'عرض كافة الشاحنات')}</span>
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {readyTrucks.map((truck) => (
              <Link
                key={truck.id}
                href={`/${truck.slug}`}
                className="lightable-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-amber-500/60 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono theme-muted">
                    <span>{truck.plate}</span>
                    <span>{truck.type}</span>
                  </div>
                  <h3 className="font-bold text-base">{truck.model}</h3>
                  <div className="text-xs theme-muted">
                    {t(
                      truck.corridorLabelEn || truck.city_en || 'Yemen Corridor',
                      truck.corridorLabelAr || truck.city_ar || 'ممرات اليمن'
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between">
                  <div>
                    <div className="text-[11px] theme-muted">{t('Daily Rate', 'الأجر اليومي')}</div>
                    <div className="font-mono font-extrabold text-amber-500">
                      {formatMoney(truck.rate)}
                    </div>
                  </div>
                  <span className="text-xs font-bold text-emerald-500">
                    {t('Inspect & Rent →', 'معاينة واستئجار ←')}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
      {/* Shipper, Enterprise WMS & White-Label Plans */}
      <SubscriptionPricingShowcase defaultCategory="SHIPPER_ENTERPRISE" compact />
    </div>
  );
}
