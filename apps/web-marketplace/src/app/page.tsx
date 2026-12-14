'use client';
import React from 'react';
import Link from 'next/link';
import { useTrucker } from '../context/TruckerContext';
import { ArrowUpRight, Truck, Package, Building2 } from 'lucide-react';

export default function HomePage() {
  const { t, formatMoney } = useTrucker();
  const trucks = [
    { plate: 'YE-SAN-41092', model: 'Mercedes Actros 3340', cityEn: "Sana'a", cityAr: 'صنعاء', tons: 30, rate: 42000 },
    { plate: 'YE-ADE-88214', model: 'Volvo FH16 540 Reefer', cityEn: 'Aden Port', cityAr: 'ميناء عدن', tons: 26, rate: 55000 },
    { plate: 'SA-RYD-7741', model: 'Scania R450 Highline', cityEn: 'Al Wadeeah Border', cityAr: 'منفذ الوديعة', tons: 28.5, rate: 48000 },
  ];
  const loads = [
    { ref: 'TRK-YE-2026-1001', titleEn: '24 Pallets Wheat Flour & Sugar', titleAr: '24 طبلية دقيق قمح وسكر', routeEn: "Al Hudaydah → Sana'a", routeAr: 'الحديدة ← صنعاء', rate: 145000 },
    { ref: 'TRK-GCC-2026-1002', titleEn: 'Chilled Pharmaceuticals (+4°C)', titleAr: 'أدوية ومشتقات ألبان مبردة', routeEn: 'Jeddah → Aden Free Zone', routeAr: 'جدة ← المنطقة الحرة عدن', rate: 380000 },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-10">
      <section className="lightable-card rounded-3xl p-8 sm:p-10">
        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500">{t('YEMEN & GCC FREIGHT OS', 'منصة الشحن والنقل الذكية لليمن والخليج')}</span>
        <h1 className="text-3xl sm:text-5xl font-extrabold mt-4 leading-tight">{t('Move Cargo Across Yemen & the GCC with Live GPS & Escrow.', 'انقل بضائعك عبر اليمن والخليج بتتبع حي وضمان مالي.')}</h1>
        <p className="theme-muted mt-3 max-w-2xl">{t('Sana’a, Aden, Al Hudaydah, Taiz, Al Wadeeah, Riyadh & Jeddah — unified in Arabic & English with 4-currency settlement.', 'صنعاء، عدن، الحديدة، تعز، منفذ الوديعة، الرياض وجدة — باللغتين العربية والإنجليزية وتسوية بـ 4 عملات.')}</p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          { href: '/truck-portal', en: 'Truckers & Drivers Admin', ar: 'بوابة الشاحنات والسائقين', descEn: 'Register drivers & trucks, toggle 1-tap availability & QuickPay.', descAr: 'سجل السائقين والشاحنات، فعّل الجاهزية الفورية والمحفظة.', icon: Truck },
          { href: '/shipper-portal', en: 'Shippers & Traders Admin', ar: 'بوابة التجار والشاحنين', descEn: 'Post loads, book direct truck rentals & manage milestone escrow.', descAr: 'انشر الشحنات، استأجر الشاحنات مباشرة وأدر الضمان المالي.', icon: Package },
          { href: '/super-admin', en: 'Platform Super Admin', ar: 'لوحة الإدارة العليا', descEn: 'KYB/KYC approvals, dual-zone YER FX rates & GAAP ledgers.', descAr: 'توثيق الشركات، أسعار صرف عدن وصنعاء، والقيود المحاسبية.', icon: Building2 },
        ].map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.href} href={c.href} className="lightable-card rounded-2xl p-6 flex flex-col justify-between group">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-500"><Icon className="w-5 h-5" /></div>
                  <ArrowUpRight className="w-5 h-5 theme-muted group-hover:text-amber-500" />
                </div>
                <h2 className="font-bold text-lg">{t(c.en, c.ar)}</h2>
                <p className="text-xs theme-muted mt-2">{t(c.descEn, c.descAr)}</p>
              </div>
            </Link>
          );
        })}
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h3 className="font-extrabold text-xl">{t('Available Trucks', 'الشاحنات المتاحة الآن')}</h3>
          {trucks.map((tr) => (
            <div key={tr.plate} className="lightable-card rounded-2xl p-4 flex items-center justify-between">
              <div><div className="font-mono text-xs text-amber-500 font-bold">{tr.plate}</div><div className="font-bold">{tr.model}</div><div className="text-xs theme-muted">{t(tr.cityEn, tr.cityAr)} • {tr.tons} Tons</div></div>
              <div className="font-mono font-extrabold text-amber-500">{formatMoney(tr.rate)}/{t('day', 'يوم')}</div>
            </div>
          ))}
        </div>
        <div className="space-y-3">
          <h3 className="font-extrabold text-xl">{t('Open Freight Loads', 'الشحنات المفتوحة')}</h3>
          {loads.map((ld) => (
            <div key={ld.ref} className="lightable-card rounded-2xl p-4 flex items-center justify-between">
              <div><div className="font-mono text-xs text-amber-500 font-bold">{ld.ref}</div><div className="font-bold">{t(ld.titleEn, ld.titleAr)}</div><div className="text-xs theme-muted">{t(ld.routeEn, ld.routeAr)}</div></div>
              <div className="font-mono font-extrabold text-emerald-500">{formatMoney(ld.rate)}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}