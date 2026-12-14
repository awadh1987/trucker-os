'use client';
import React, { useEffect, useState } from 'react';
import { useTrucker } from '../../context/TruckerContext';
import { Truck, UserPlus, CheckCircle2, Power, AlertCircle } from 'lucide-react';

export default function TruckerAdminPortal() {
  const { t, formatMoney, apiBase } = useTrucker();
  const [avail, setAvail] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [drv, setDrv] = useState({ nameAr: '', nameEn: '', phone: '+967', license: '', idNo: '', gcc: true });
  const [trk, setTrk] = useState({ plate: '', country: 'YE', type: 'FLATBED_12M', model: '', payload: '30000', daily: '450', perKm: '2.20' });
  const [fleet, setFleet] = useState<any[]>([]);

  const loadFleet = async () => {
    try {
      const res = await fetch(`${apiBase}/v2/fleet/registered-units`);
      if (res.ok) setFleet(await res.json());
    } catch {}
  };

  useEffect(() => { loadFleet(); }, [apiBase]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setErr(''); setMsg('');
    try {
      const res = await fetch(`${apiBase}/v2/fleet/register-driver-and-truck`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          driver_name_ar: drv.nameAr || drv.nameEn,
          driver_name_en: drv.nameEn,
          phone_e164: drv.phone,
          license_number: drv.license,
          national_id_or_passport: drv.idNo,
          gcc_cross_border_approved: drv.gcc,
          plate_country_iso2: trk.country,
          plate_number: trk.plate,
          truck_type: trk.type,
          make_model: trk.model || 'Heavy Commercial Truck',
          payload_capacity_kg: parseInt(trk.payload || '30000', 10),
          daily_rental_rate_usd: parseFloat(trk.daily || '450'),
          per_km_rate_usd: parseFloat(trk.perKm || '2.20'),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Registration failed');
      setFleet((prev) => [data, ...prev]);
      setTrk({ ...trk, plate: '', model: '' });
      setDrv({ ...drv, nameAr: '', nameEn: '', license: '', idNo: '' });
      setMsg(t('Saved to database! Driver & Truck are now live on the marketplace.', 'تم الحفظ في قاعدة البيانات! السائق والشاحنة منشوران الآن في السوق المباشر.'));
    } catch (ex: any) {
      setErr(ex.message || 'Error saving registration');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-6">
      <div className="lightable-card rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">{t('Truckers & Fleet Admin Portal', 'بوابة إدارة الشاحنات والسائقين')}</h1>
          <p className="text-xs theme-muted mt-1">{t('Live database-connected Driver & Truck onboarding for Yemen & GCC.', 'تسجيل السائقين والشاحنات مع ربط مباشر بقاعدة البيانات لليمن والخليج.')}</p>
        </div>
        <button onClick={() => setAvail(!avail)} className={`px-5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 cursor-pointer ${avail ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500/20 text-rose-500'}`}>
          <Power className="w-4 h-4" />{avail ? t('AVAILABLE NOW', 'متاح للنقل الآن') : t('NOT AVAILABLE', 'غير متاح')}
        </button>
      </div>

      {msg && <div className="p-4 rounded-xl bg-emerald-500/15 text-emerald-500 font-bold text-sm flex items-center gap-2"><CheckCircle2 className="w-5 h-5" />{msg}</div>}
      {err && <div className="p-4 rounded-xl bg-rose-500/15 text-rose-500 font-bold text-sm flex items-center gap-2"><AlertCircle className="w-5 h-5" />{err}</div>}

      <form onSubmit={onSubmit} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lightable-card rounded-2xl p-6 space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2"><UserPlus className="w-5 h-5 text-amber-500" />{t('1. Driver Registration Form', '1. نموذج تسجيل السائق')}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder={t('Driver Name (Arabic)*', 'اسم السائق (عربي)*')} value={drv.nameAr} onChange={(e) => setDrv({ ...drv, nameAr: e.target.value })} className="theme-input rounded-xl px-3 py-2 text-sm" />
            <input placeholder={t('Driver Name (English)', 'اسم السائق (إنجليزي)')} value={drv.nameEn} onChange={(e) => setDrv({ ...drv, nameEn: e.target.value })} className="theme-input rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="+967771234567" value={drv.phone} onChange={(e) => setDrv({ ...drv, phone: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
            <input required placeholder={t('Heavy License No.*', 'رقم رخصة القيادة*')} value={drv.license} onChange={(e) => setDrv({ ...drv, license: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
          </div>
          <input placeholder={t('National ID / Passport No.', 'رقم الهوية أو الجواز')} value={drv.idNo} onChange={(e) => setDrv({ ...drv, idNo: e.target.value })} className="theme-input w-full rounded-xl px-3 py-2 font-mono text-sm" />
          <label className="flex items-center gap-2 text-xs font-semibold"><input type="checkbox" checked={drv.gcc} onChange={(e) => setDrv({ ...drv, gcc: e.target.checked })} className="accent-amber-500" />{t('GCC / Al Wadeeah Cross-Border Visa Approved', 'تصريح عبور حدودي (منفذ الوديعة / الخليج)')}</label>
        </div>

        <div className="lightable-card rounded-2xl p-6 space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2"><Truck className="w-5 h-5 text-amber-500" />{t('2. Truck Registration Form', '2. نموذج تسجيل الشاحنة')}</h2>
          <div className="grid grid-cols-2 gap-3">
            <select value={trk.country} onChange={(e) => setTrk({ ...trk, country: e.target.value })} className="theme-input rounded-xl px-3 py-2 text-sm"><option value="YE">Yemen (YE)</option><option value="SA">Saudi Arabia (SA)</option><option value="OM">Oman (OM)</option></select>
            <input required placeholder="YE-ADE-99210 *" value={trk.plate} onChange={(e) => setTrk({ ...trk, plate: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={trk.type} onChange={(e) => setTrk({ ...trk, type: e.target.value })} className="theme-input rounded-xl px-3 py-2 text-sm"><option value="FLATBED_12M">12m Flatbed (سطحة)</option><option value="REEFER_53">Reefer (براد)</option><option value="CURTAINSIDE">Curtainside (ستارة)</option><option value="LOWBED_HEAVY">Lowbed (لوبد)</option></select>
            <input placeholder="Mercedes Actros 3340" value={trk.model} onChange={(e) => setTrk({ ...trk, model: e.target.value })} className="theme-input rounded-xl px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" placeholder="Payload kg" value={trk.payload} onChange={(e) => setTrk({ ...trk, payload: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
            <input type="number" placeholder="Daily $" value={trk.daily} onChange={(e) => setTrk({ ...trk, daily: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
            <input type="number" step="0.05" placeholder="$/km" value={trk.perKm} onChange={(e) => setTrk({ ...trk, perKm: e.target.value })} className="theme-input rounded-xl px-3 py-2 font-mono text-sm" />
          </div>
          <button disabled={saving} type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-sm cursor-pointer">
            {saving ? t('Saving to Database...', 'جاري الحفظ في قاعدة البيانات...') : t('Save Driver & Publish Truck', 'حفظ السائق ونشر الشاحنة')}
          </button>
        </div>
      </form>

      <div className="lightable-card rounded-2xl p-6 space-y-3">
        <h2 className="font-bold text-lg">{t('Live Database Fleet & Assigned Drivers', 'الأسطول المسجل في قاعدة البيانات والسائقون')} ({fleet.length})</h2>
        {fleet.map((f: any) => (
          <div key={f.id || f.plate} className="p-4 rounded-xl border theme-surface flex flex-wrap items-center justify-between gap-3">
            <div><div className="font-mono font-bold text-amber-500 text-sm">{f.plate} • {f.type}</div><div className="font-bold">{f.model}</div><div className="text-xs theme-muted">{f.driver} • {f.license}</div></div>
            <div className="font-mono font-extrabold text-lg">{formatMoney(f.rate)}/{t('day', 'يوم')}</div>
          </div>
        ))}
      </div>
    </div>
  );
}