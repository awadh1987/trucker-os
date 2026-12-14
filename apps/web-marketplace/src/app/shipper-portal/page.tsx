'use client';
import React, { useEffect, useState } from 'react';
import { useTrucker } from '../../context/TruckerContext';
import { Package, PlusCircle, ShieldCheck, CheckCircle2 } from 'lucide-react';

export default function ShipperAdminPortal() {
  const { t, formatMoney, apiBase } = useTrucker();
  const [posted, setPosted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ titleAr: '', origin: 'Al Hudaydah Port | ميناء الحديدة', dest: "Sana'a Industrial Zone | المنطقة الصناعية صنعاء", weight: '24000', rate: '1450' });
  const [loads, setLoads] = useState<any[]>([]);

  useEffect(() => {
    fetch(`${apiBase}/v2/shipments/live`).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setLoads(d); }).catch(() => {});
  }, [apiBase]);

  const onPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`${apiBase}/v2/shipments/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title_ar: form.titleAr,
          origin_label: form.origin,
          destination_label: form.dest,
          cargo_weight_kg: parseInt(form.weight || '24000', 10),
          target_rate_usd: parseFloat(form.rate || '1450'),
        }),
      });
      if (res.ok) {
        const created = await res.json();
        setLoads((prev) => [created, ...prev]);
        setForm({ ...form, titleAr: '' });
        setPosted(true);
        setTimeout(() => setPosted(false), 3500);
      }
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="lightable-card rounded-2xl p-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold">{t('Shippers & Traders Admin Portal', 'بوابة إدارة التجار والشاحنين')}</h1>
        <p className="text-xs theme-muted mt-1">{t('Database-connected freight publishing, carrier bidding & milestone escrow.', 'نشر الشحنات مع حفظ مباشر في قاعدة البيانات وعروض الناقلين والضمان المالي.')}</p>
      </div>

      {posted && <div className="p-4 rounded-xl bg-emerald-500/15 text-emerald-500 font-bold text-sm flex items-center gap-2"><CheckCircle2 className="w-5 h-5" />{t('Saved to database & published!', 'تم الحفظ في قاعدة البيانات ونشر الشحنة!')}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={onPost} className="lightable-card rounded-2xl p-6 space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2"><PlusCircle className="w-5 h-5 text-amber-500" />{t('Post New Shipment', 'نشر شحنة جديدة')}</h2>
          <input required placeholder={t('Cargo Description (e.g. 24 Pallets Flour)*', 'وصف البضاعة (مثال: 24 طبلية دقيق)*')} value={form.titleAr} onChange={(e) => setForm({ ...form, titleAr: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
          <input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
          <input value={form.dest} onChange={(e) => setForm({ ...form, dest: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" placeholder="Weight kg" value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
            <input type="number" placeholder="Target USD ($)" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
          </div>
          <button disabled={saving} type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm">{saving ? t('Publishing...', 'جاري النشر...') : t('Publish Shipment Now', 'نشر الشحنة الآن')}</button>
        </form>

        <div className="lightable-card rounded-2xl p-6 lg:col-span-2 space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2"><Package className="w-5 h-5 text-amber-500" />{t('Live Database Shipments', 'الشحنات النشطة في قاعدة البيانات')} ({loads.length})</h2>
          {loads.map((s) => (
            <div key={s.id || s.ref} className="p-4 rounded-xl border theme-surface flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2"><span className="font-mono text-xs text-amber-500 font-bold">{s.ref}</span><span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-500">{s.status}</span></div>
                <div className="font-bold mt-1">{t(s.titleEn, s.titleAr)}</div>
                <div className="text-xs theme-muted">{s.route} • {s.bids} {t('Bids', 'عروض')}</div>
              </div>
              <div className="text-end">
                <div className="font-mono font-extrabold text-lg">{formatMoney(s.rate)}</div>
                <div className="text-[11px] text-emerald-500 flex items-center gap-1 justify-end"><ShieldCheck className="w-3.5 h-3.5" />{t('Escrow Protected', 'محمي بالضمان')}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}