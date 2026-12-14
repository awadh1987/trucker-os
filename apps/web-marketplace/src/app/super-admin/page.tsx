'use client';
import React, { useState } from 'react';
import { useTrucker } from '../../context/TruckerContext';
import { ShieldCheck, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

export default function SuperAdminPortal() {
  const { t, formatMoney } = useTrucker();
  const [aden, setAden] = useState('2050');
  const [sanaa, setSanaa] = useState('535');
  const [saved, setSaved] = useState(false);
  const [kyc, setKyc] = useState([
    { id: 'KYC-901', name: 'Al-Saeed Overland | شركة السعيد للنقل', role: 'CARRIER', city: "Sana'a", status: 'VERIFIED' },
    { id: 'KYC-902', name: 'Marib Fuel Logistics | لوجستيات مأرب', role: 'CARRIER', city: 'Marib', status: 'PENDING' },
    { id: 'KYC-903', name: 'Hadramout Exports | حضرموت للتصدير', role: 'SHIPPER', city: 'Al Mukalla', status: 'PENDING' },
  ]);

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center gap-2 text-amber-500 text-xs font-bold">
        <ShieldCheck className="w-4 h-4" />{t('PLATFORM GOVERNANCE & TREASURY', 'حوكمة المنصة والخزينة')}
      </div>
      <h1 className="text-3xl font-extrabold">{t('Platform Super Admin Control Tower', 'لوحة تحكم الإدارة العليا للمنصة')}</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { en: '30d Freight Volume', ar: 'حجم الشحن الشهري', val: formatMoney(148500000) },
          { en: 'Verified Organizations', ar: 'الشركات الموثقة', val: '1,284' },
          { en: 'Active Escrow Pool', ar: 'محفظة الضمان المالي', val: formatMoney(34200000) },
          { en: 'AI Dispatch Agents', ar: 'وكلاء الذكاء الاصطناعي', val: '4 / 4 Online' },
        ].map((k, i) => (
          <div key={i} className="lightable-card rounded-2xl p-5">
            <div className="text-xs theme-muted font-semibold">{t(k.en, k.ar)}</div>
            <div className="text-2xl font-extrabold font-mono mt-1">{k.val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lightable-card rounded-2xl p-6 space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2"><RefreshCw className="w-4 h-4 text-amber-500" />{t('Dual-Zone FX Oracle', 'تسعير الصرف المزدوج')}</h2>
          <div><label className="text-xs block mb-1">YER Aden (1 USD =)</label><input value={aden} onChange={(e) => setAden(e.target.value)} className="theme-input w-full rounded-xl px-3 py-2 font-mono text-sm" /></div>
          <div><label className="text-xs block mb-1">YER Sana&apos;a (1 USD =)</label><input value={sanaa} onChange={(e) => setSanaa(e.target.value)} className="theme-input w-full rounded-xl px-3 py-2 font-mono text-sm" /></div>
          <button onClick={() => { setSaved(true); setTimeout(() => setSaved(false), 2500); }} className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm">
            {saved ? t('FX Published!', 'تم النشر!') : t('Publish FX Snapshot', 'نشر أسعار الصرف')}
          </button>
        </div>

        <div className="lightable-card rounded-2xl p-6 lg:col-span-2 space-y-3">
          <h2 className="font-bold text-lg">{t('KYB / KYC Verification Queue', 'طلبات توثيق الشركات والسائقين')}</h2>
          {kyc.map((o) => (
            <div key={o.id} className="p-4 rounded-xl border theme-surface flex items-center justify-between gap-3">
              <div><div className="font-bold text-sm">{o.name}</div><div className="text-xs theme-muted">{o.id} • {o.role} • {o.city}</div></div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500">{o.status}</span>
                {o.status === 'PENDING' && (
                  <>
                    <button onClick={() => setKyc((p) => p.map((x) => (x.id === o.id ? { ...x, status: 'VERIFIED' } : x)))} className="p-1.5 rounded-lg bg-emerald-500/15 text-emerald-500"><CheckCircle2 className="w-4 h-4" /></button>
                    <button onClick={() => setKyc((p) => p.map((x) => (x.id === o.id ? { ...x, status: 'REJECTED' } : x)))} className="p-1.5 rounded-lg bg-rose-500/15 text-rose-500"><XCircle className="w-4 h-4" /></button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}