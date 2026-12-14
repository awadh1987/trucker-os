'use client';

import React, { useEffect, useState } from 'react';
import { Download, Monitor, Smartphone } from 'lucide-react';
import { useTrucker } from '../context/TruckerContext';

type BinaryStatus = {
  available: boolean;
  sizeLabel?: string;
};

const APK_PATH = '/downloads/trucker-driver-wms.apk';
const EXE_PATH = '/downloads/trucker-desktop-setup.exe';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AppDownloadSection() {
  const { isAr, t } = useTrucker();
  const [apkStatus, setApkStatus] = useState<BinaryStatus>({ available: false });
  const [exeStatus, setExeStatus] = useState<BinaryStatus>({ available: false });
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function probe(url: string, setter: (s: BinaryStatus) => void) {
      try {
        const res = await fetch(url, { method: 'HEAD', cache: 'no-store' });
        if (!active) return;
        if (res.ok) {
          const len = Number(res.headers.get('content-length') || 0);
          setter({ available: true, sizeLabel: formatBytes(len) });
        } else {
          setter({ available: false });
        }
      } catch {
        if (active) setter({ available: false });
      }
    }

    probe(APK_PATH, setApkStatus);
    probe(EXE_PATH, setExeStatus);

    return () => {
      active = false;
    };
  }, []);

  const handleUnavailableClick = (labelEn: string, labelAr: string) => {
    const label = t(labelEn, labelAr);
    setNotice(
      t(
        `${label} is not uploaded to public/downloads/ yet. Upload the compiled binary to enable direct download.`,
        `ملف ${label} غير مرفوع على الخادم بعد. ارفع الملف إلى public/downloads/ لتفعيل التحميل المباشر.`
      )
    );
  };

  return (
    <section
      id="download-apps"
      dir={isAr ? 'rtl' : 'ltr'}
      className="lightable-card rounded-3xl p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800/60 pb-5">
        <div className="space-y-1.5">
          <span className="inline-block rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-400">
            {t('OFFICIAL CLIENT BUILDS • v4.0.0', 'تطبيقات المنصة الرسمية • v4.0.0')}
          </span>
          <h2 className="text-2xl font-extrabold tracking-tight">
            {t(
              'Download Trucker Driver & WMS (APK) & Windows App (.exe)',
              'تحميل تطبيق السائقين والمستودعات (APK) وتطبيق سطح المكتب (.exe)'
            )}
          </h2>
          <p className="text-sm theme-muted max-w-2xl">
            {t(
              'Offline-first GPS telemetry, barcode & ePOD scanning for Android, plus Windows desktop access for dispatch & operations.',
              'تتبع GPS ومزامنة أوفلاين ومسح الباركود وبوليصة التسليم للأندرويد، مع إصدار سطح المكتب لنظام ويندوز.'
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-2xl border theme-surface p-5 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                <Smartphone className="w-4 h-4" />
                {t('Android • Driver & WMS', 'أندرويد • السائق والمستودع')}
              </span>
              <span className="rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-mono text-slate-300">
                {apkStatus.available
                  ? apkStatus.sizeLabel || 'APK Ready'
                  : t('Pending Upload', 'بانتظار الرفع')}
              </span>
            </div>
            <h3 className="text-lg font-bold">
              {t('Trucker Driver & WMS (APK)', 'تطبيق السائقين والمستودعات (APK)')}
            </h3>
            <p className="text-xs theme-muted leading-relaxed">
              {t(
                'Android package (online.truckerye.mobile) with offline SQLite sync, seal/BOL camera capture, and GPS telemetry.',
                'حزمة أندرويد (online.truckerye.mobile) مع مزامنة محلية أوفلاين وتصوير الأختام وبوالص الشحن وتتبع الموقع.'
              )}
            </p>
          </div>

          {apkStatus.available ? (
            <a
              href={APK_PATH}
              download="trucker-driver-wms.apk"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-3 text-sm font-extrabold text-slate-950 transition-colors"
            >
              <Download className="w-4 h-4" />
              {t('Download Android APK', 'تحميل ملف APK للأندرويد')}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => handleUnavailableClick('Android APK', 'APK للأندرويد')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border theme-surface hover:border-emerald-500/60 px-4 py-3 text-sm font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              {t('Download Android APK (Not Uploaded Yet)', 'تحميل ملف APK (قريباً / غير مرفوع)')}
            </button>
          )}
        </div>

        <div className="rounded-2xl border theme-surface p-5 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-400">
                <Monitor className="w-4 h-4" />
                {t('Windows • Desktop (.exe)', 'ويندوز • سطح المكتب (.exe)')}
              </span>
              <span className="rounded-md bg-slate-800 px-2.5 py-0.5 text-xs font-mono text-slate-300">
                {exeStatus.available
                  ? exeStatus.sizeLabel || 'EXE Ready'
                  : t('Pending Upload', 'بانتظار الرفع')}
              </span>
            </div>
            <h3 className="text-lg font-bold">
              {t('Trucker Windows Installer (.exe)', 'تطبيق سطح المكتب لنظام ويندوز (.exe)')}
            </h3>
            <p className="text-xs theme-muted leading-relaxed">
              {t(
                'Windows desktop installer for dispatch, fleet, shipper, and operations teams on trucker-ye.online.',
                'ملف تثبيت ويندوز لفرق التشغيل والأسطول والشاحنين والمتابعة على منصة trucker-ye.online.'
              )}
            </p>
          </div>

          {exeStatus.available ? (
            <a
              href={EXE_PATH}
              download="trucker-desktop-setup.exe"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 hover:bg-sky-400 px-4 py-3 text-sm font-extrabold text-slate-950 transition-colors"
            >
              <Download className="w-4 h-4" />
              {t('Download Windows (.exe)', 'تحميل برنامج ويندوز (.exe)')}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => handleUnavailableClick('Windows .exe', 'ويندوز .exe')}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border theme-surface hover:border-sky-500/60 px-4 py-3 text-sm font-bold transition-colors"
            >
              <Download className="w-4 h-4" />
              {t('Download Windows .exe (Not Uploaded Yet)', 'تحميل برنامج .exe (قريباً / غير مرفوع)')}
            </button>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-medium text-amber-200">
          {notice}
        </div>
      )}
    </section>
  );
}

export default AppDownloadSection;
