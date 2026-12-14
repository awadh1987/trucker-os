'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CmsGalleryItem, CmsMediaAsset, HomeCmsConfig } from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';
import {
  useFeedbackAndSafety,
  useSafeAction,
  useUnsavedChangesGuard,
} from '../context/FeedbackAndSafetyContext';
import { TwelveCycleLoader } from './TwelveCycleLoader';

type CmsSectionTab = 'hero' | 'announcement' | 'gallery' | 'metrics' | 'library';

export function HomeMediaCmsPanel() {
  const { t, authFetch } = useTrucker();
  const { notifyAction } = useFeedbackAndSafety();

  const [cms, setCms] = useState<HomeCmsConfig | null>(null);
  const [canRevert, setCanRevert] = useState(false);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<CmsSectionTab>('hero');
  const [previewLang, setPreviewLang] = useState<'en' | 'ar'>('en');
  const [isDirty, setIsDirty] = useState(false);

  // Media upload target selector ('hero' | gallery item id | 'library')
  const [uploadTarget, setUploadTarget] = useState<string>('hero');
  const [uploadAltEn, setUploadAltEn] = useState('');
  const [uploadAltAr, setUploadAltAr] = useState('');

  useUnsavedChangesGuard('home-media-cms-editor', isDirty);

  const loadCms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/v2/platform/cms/home');
      if (res.ok) {
        const json = await res.json();
        setCms(json.cms as HomeCmsConfig);
        setCanRevert(Boolean(json.canRevert));
        setIsDirty(false);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadCms();
  }, [loadCms]);

  const mutateCms = (updater: (draft: HomeCmsConfig) => HomeCmsConfig) => {
    setCms((prev) => (prev ? updater(prev) : prev));
    setIsDirty(true);
  };

  const publishAction = useSafeAction(
    async (idempotencyKey) => {
      if (!cms) return;
      const res = await authFetch('/v2/platform/cms/home', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ action: 'PUBLISH', cms }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyAction({
          kind: 'ERROR',
          titleEn: 'CMS Publish Failed',
          titleAr: 'فشل نشر محتوى الصفحة الرئيسية',
          detailEn: json?.detail || 'Check all URLs and try again.',
          detailAr: json?.detail || 'تحقق من الروابط وحاول مجدداً.',
        });
        return;
      }
      setCms(json.cms as HomeCmsConfig);
      setCanRevert(Boolean(json.canRevert));
      setIsDirty(false);
      notifyAction({
        kind: 'SAVED',
        titleEn: `Home CMS v${json.cms?.version} Published Live`,
        titleAr: `تم نشر الصفحة الرئيسية (الإصدار ${json.cms?.version})`,
        detailEn: 'All visitors now see your updated hero, banner, metrics, and gallery.',
        detailAr: 'يشاهد جميع الزوار الآن التحديثات الجديدة مباشرة.',
        refCode: `CMS-v${json.cms?.version}`,
      });
    },
    {
      showOverlay: true,
      overlayLabelEn: 'Publishing Home Page media & copy...',
      overlayLabelAr: 'جاري نشر وسائط ومحتوى الصفحة الرئيسية...',
    }
  );

  const revertAction = useSafeAction(
    async (idempotencyKey) => {
      const res = await authFetch('/v2/platform/cms/home', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({ action: 'REVERT' }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyAction({
          kind: 'WARNING',
          titleEn: 'Cannot Revert',
          titleAr: 'تعذر الاسترجاع',
          detailEn: json?.detail || 'No previous revision available.',
          detailAr: json?.detail || 'لا يوجد إصدار سابق للاسترجاع.',
        });
        return;
      }
      setCms(json.cms as HomeCmsConfig);
      setCanRevert(Boolean(json.canRevert));
      setIsDirty(false);
      notifyAction({
        kind: 'RESTORED',
        titleEn: `Reverted to CMS v${json.cms?.version}`,
        titleAr: `تم الاسترجاع إلى الإصدار ${json.cms?.version}`,
      });
    },
    {
      showOverlay: true,
      overlayLabelEn: 'Reverting Home CMS to previous snapshot...',
      overlayLabelAr: 'جاري استرجاع الإصدار السابق للصفحة الرئيسية...',
    }
  );

  const uploadImageAction = useSafeAction(
    async (_idem, file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('altEn', uploadAltEn || file.name);
      formData.append('altAr', uploadAltAr || uploadAltEn || file.name);

      const res = await authFetch('/v2/platform/cms/media/upload', {
        method: 'POST',
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        notifyAction({
          kind: 'ERROR',
          titleEn: 'Image Upload Rejected',
          titleAr: 'تم رفض رفع الصورة',
          detailEn: json?.detail || 'Only valid PNG, JPEG, or WebP files under 4 MB are allowed.',
          detailAr: json?.detail || 'يُسمح فقط بملفات PNG أو JPEG أو WebP أقل من 4 ميجابايت.',
        });
        return;
      }
      const asset = json.asset as CmsMediaAsset;
      mutateCms((draft) => {
        const nextLib = [asset, ...draft.mediaLibrary.filter((a) => a.id !== asset.id)];
        if (uploadTarget === 'hero') {
          return {
            ...draft,
            mediaLibrary: nextLib,
            hero: {
              ...draft.hero,
              backgroundImageUrl: asset.url,
              heroAltEn: asset.altEn,
              heroAltAr: asset.altAr,
            },
          };
        }
        const matchedGallery = draft.gallery.some((g) => g.id === uploadTarget);
        if (matchedGallery) {
          return {
            ...draft,
            mediaLibrary: nextLib,
            gallery: draft.gallery.map((g) =>
              g.id === uploadTarget ? { ...g, imageUrl: asset.url } : g
            ),
          };
        }
        return { ...draft, mediaLibrary: nextLib };
      });
      setUploadAltEn('');
      setUploadAltAr('');
      notifyAction({
        kind: 'IMPORTED',
        titleEn: 'Validated Image Uploaded',
        titleAr: 'تم رفع الصورة والتحقق منها',
        detailEn: `${asset.filename} (${Math.round(asset.sizeBytes / 1024)} KB) added to Media Library.`,
        detailAr: `تمت إضافة ${asset.filename} إلى مكتبة الوسائط.`,
        refCode: asset.id,
      });
    },
    {
      showOverlay: true,
      overlayLabelEn: 'Validating image signature & uploading...',
      overlayLabelAr: 'جاري فحص توقيع الصورة ورفعها بأمان...',
    }
  );

  const moveGalleryItem = (index: number, delta: -1 | 1) => {
    mutateCms((draft) => {
      const next = [...draft.gallery];
      const target = index + delta;
      if (target < 0 || target >= next.length) return draft;
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return {
        ...draft,
        gallery: next.map((g, i) => ({ ...g, sortOrder: i + 1 })),
      };
    });
  };

  const addGalleryItem = () => {
    mutateCms((draft) => {
      const item: CmsGalleryItem = {
        id: `gal-${Date.now().toString(36)}`,
        imageUrl: draft.mediaLibrary[0]?.url || '/images/media_aden_port_terminal.jpg',
        titleEn: 'New Logistics Operations Highlight',
        titleAr: 'إبراز تشغيلي جديد للشبكة اللوجستية',
        captionEn: 'Verified carrier capacity across Yemen and GCC freight hubs.',
        captionAr: 'قدرات نقل موثّقة عبر محاور الشحن في اليمن والخليج.',
        tagEn: 'OPERATIONS',
        tagAr: 'العمليات',
        visible: true,
        sortOrder: draft.gallery.length + 1,
      };
      return { ...draft, gallery: [...draft.gallery, item] };
    });
  };

  if (loading || !cms) {
    return (
      <div className="theme-card rounded-2xl p-8 flex justify-center">
        <TwelveCycleLoader
          variant="inline"
          label={t('Loading Home Media & Content Control Center...', 'جاري تحميل مركز إدارة محتوى ووسائط الصفحة الرئيسية...')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-amber-500" />
            <span>{t('Home Page & Landing Media Control Center', 'مركز إدارة محتوى وصور الصفحة الرئيسية')}</span>
          </h2>
          <p className="text-xs theme-muted mt-0.5">
            {t(
              `Live CMS v${cms.version} · Published by ${cms.publishedBy} · Real PNG/JPEG/WebP upload (max 4 MB)`,
              `الإصدار المباشر v${cms.version} · نشر بواسطة ${cms.publishedBy} · رفع صور PNG/JPEG/WebP موثّقة`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <span className="text-xs font-bold text-amber-400">
              {t('Unsaved draft', 'مسودة غير منشورة')}
            </span>
          )}
          <button
            type="button"
            disabled={!canRevert || revertAction.busy}
            onClick={() => void revertAction.run()}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-subtle)] hover:border-amber-500/40 disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('Revert Previous', 'استرجاع السابق')}</span>
          </button>
          <button
            type="button"
            disabled={publishAction.busy}
            onClick={() => void publishAction.run()}
            className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            {publishAction.busy ? (
              <TwelveCycleLoader variant="button" size={14} />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{t('Publish Live to Home', 'نشر مباشر للرئيسية')}</span>
          </button>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'hero', en: 'Hero & Background', ar: 'الواجهة والخلفية', icon: Sparkles },
            { id: 'announcement', en: 'Announcement Bar', ar: 'شريط الإعلان', icon: Megaphone },
            { id: 'gallery', en: 'Operations Gallery', ar: 'معرض العمليات', icon: ImageIcon },
            { id: 'metrics', en: 'Trust Metrics', ar: 'مؤشرات الثقة', icon: Check },
            { id: 'library', en: 'Media Upload & Library', ar: 'رفع الصور والمكتبة', icon: Upload },
          ] as const
        ).map((tabItem) => {
          const Icon = tabItem.icon;
          const active = section === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              onClick={() => setSection(tabItem.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 border cursor-pointer transition-colors ${
                active
                  ? 'bg-amber-500 text-slate-950 border-amber-500'
                  : 'theme-surface border-[var(--border-subtle)] theme-muted hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t(tabItem.en, tabItem.ar)}</span>
            </button>
          );
        })}
      </div>

      {/* HERO EDITOR + LIVE PREVIEW */}
      {section === 'hero' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 theme-card rounded-2xl p-5 space-y-3.5 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">{t('Hero Banner Copy & Media', 'نصوص وخلفية الواجهة الرئيسية')}</h3>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cms.hero.visible}
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, visible: e.target.checked } }))
                  }
                />
                <span>{t('Visible', 'مرئي')}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-semibold block">{t('Headline (EN)', 'العنوان الرئيسي (EN)')}</span>
                <input
                  value={cms.hero.headlineEn}
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, headlineEn: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Headline (AR)', 'العنوان الرئيسي (AR)')}</span>
                <input
                  value={cms.hero.headlineAr}
                  dir="rtl"
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, headlineAr: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Subheadline (EN)', 'الوصف (EN)')}</span>
                <textarea
                  rows={3}
                  value={cms.hero.subheadlineEn}
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, subheadlineEn: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Subheadline (AR)', 'الوصف (AR)')}</span>
                <textarea
                  rows={3}
                  dir="rtl"
                  value={cms.hero.subheadlineAr}
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, subheadlineAr: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Primary CTA (EN / AR)', 'الزر الأساسي (EN)')}</span>
                <input
                  value={cms.hero.primaryCtaEn}
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, primaryCtaEn: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Primary CTA (AR)', 'الزر الأساسي (AR)')}</span>
                <input
                  value={cms.hero.primaryCtaAr}
                  dir="rtl"
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, primaryCtaAr: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="sm:col-span-2 space-y-1">
                <span className="font-semibold block">{t('Hero Background Image URL', 'رابط صورة الخلفية')}</span>
                <input
                  value={cms.hero.backgroundImageUrl}
                  dir="ltr"
                  onChange={(e) =>
                    mutateCms((d) => ({ ...d, hero: { ...d.hero, backgroundImageUrl: e.target.value } }))
                  }
                  className="theme-input w-full rounded-xl px-3 py-2 font-mono"
                />
              </label>
            </div>
          </div>

          {/* Bilingual Live Preview Card */}
          <div className="lg:col-span-5 theme-card rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold">{t('Live Bilingual Preview', 'معاينة فورية ثنائية اللغة')}</span>
              <div className="inline-flex rounded-lg border border-[var(--border-subtle)] p-0.5 gap-1">
                <button
                  type="button"
                  onClick={() => setPreviewLang('en')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                    previewLang === 'en' ? 'bg-amber-500 text-slate-950' : 'theme-muted'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewLang('ar')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                    previewLang === 'ar' ? 'bg-amber-500 text-slate-950' : 'theme-muted'
                  }`}
                >
                  AR
                </button>
              </div>
            </div>

            <div
              dir={previewLang === 'ar' ? 'rtl' : 'ltr'}
              className="relative rounded-2xl overflow-hidden border border-amber-500/30 min-h-[240px] flex flex-col justify-end p-5 text-white"
            >
              <img
                src={cms.hero.backgroundImageUrl}
                alt={previewLang === 'ar' ? cms.hero.heroAltAr : cms.hero.heroAltEn}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/75 to-slate-950/30" />
              <div className="relative space-y-2">
                <p className="text-[10px] font-mono font-bold text-amber-400">
                  {previewLang === 'ar' ? cms.hero.eyebrowAr : cms.hero.eyebrowEn}
                </p>
                <h4 className="text-base font-extrabold leading-snug">
                  {previewLang === 'ar' ? cms.hero.headlineAr : cms.hero.headlineEn}
                </h4>
                <p className="text-[11px] text-slate-200 line-clamp-3">
                  {previewLang === 'ar' ? cms.hero.subheadlineAr : cms.hero.subheadlineEn}
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <span className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 font-extrabold text-[11px]">
                    {previewLang === 'ar' ? cms.hero.primaryCtaAr : cms.hero.primaryCtaEn}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-white/10 backdrop-blur text-white font-bold text-[11px]">
                    {previewLang === 'ar' ? cms.hero.secondaryCtaAr : cms.hero.secondaryCtaEn}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ANNOUNCEMENT BANNER */}
      {section === 'announcement' && (
        <div className="theme-card rounded-2xl p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">{t('Top Announcement Banner', 'شريط الإعلانات العلوي')}</h3>
            <label className="inline-flex items-center gap-2 cursor-pointer font-bold">
              <input
                type="checkbox"
                checked={cms.announcement.enabled}
                onChange={(e) =>
                  mutateCms((d) => ({
                    ...d,
                    announcement: { ...d.announcement, enabled: e.target.checked },
                  }))
                }
              />
              <span>{t('Banner Enabled', 'تفعيل الشريط')}</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="font-semibold block">{t('Message (EN)', 'النص (EN)')}</span>
              <input
                value={cms.announcement.textEn}
                onChange={(e) =>
                  mutateCms((d) => ({ ...d, announcement: { ...d.announcement, textEn: e.target.value } }))
                }
                className="theme-input w-full rounded-xl px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold block">{t('Message (AR)', 'النص (AR)')}</span>
              <input
                value={cms.announcement.textAr}
                dir="rtl"
                onChange={(e) =>
                  mutateCms((d) => ({ ...d, announcement: { ...d.announcement, textAr: e.target.value } }))
                }
                className="theme-input w-full rounded-xl px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold block">{t('CTA Label (EN)', 'نص الزر (EN)')}</span>
              <input
                value={cms.announcement.ctaLabelEn}
                onChange={(e) =>
                  mutateCms((d) => ({
                    ...d,
                    announcement: { ...d.announcement, ctaLabelEn: e.target.value },
                  }))
                }
                className="theme-input w-full rounded-xl px-3 py-2"
              />
            </label>
            <label className="space-y-1">
              <span className="font-semibold block">{t('CTA Href', 'الرابط المستهدف')}</span>
              <input
                value={cms.announcement.ctaHref}
                dir="ltr"
                onChange={(e) =>
                  mutateCms((d) => ({ ...d, announcement: { ...d.announcement, ctaHref: e.target.value } }))
                }
                className="theme-input w-full rounded-xl px-3 py-2 font-mono"
              />
            </label>
          </div>
        </div>
      )}

      {/* OPERATIONS GALLERY */}
      {section === 'gallery' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">
              {t(`Operations Gallery (${cms.gallery.length} Cards)`, `معرض العمليات اللوجستية (${cms.gallery.length} بطاقات)`)}
            </h3>
            <button
              type="button"
              onClick={addGalleryItem}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Add Gallery Card', 'إضافة بطاقة')}</span>
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {cms.gallery.map((item, idx) => (
              <div key={item.id} className="theme-card rounded-2xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <img
                      src={item.imageUrl}
                      alt={item.titleEn}
                      className="w-14 h-10 rounded-lg object-cover border border-[var(--border-subtle)]"
                    />
                    <span className="font-mono font-bold text-amber-500">#{idx + 1}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveGalleryItem(idx, -1)}
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-amber-500/40 cursor-pointer"
                      aria-label="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveGalleryItem(idx, 1)}
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-amber-500/40 cursor-pointer"
                      aria-label="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        mutateCms((d) => ({
                          ...d,
                          gallery: d.gallery.map((g) =>
                            g.id === item.id ? { ...g, visible: !g.visible } : g
                          ),
                        }))
                      }
                      className="p-1.5 rounded-lg border border-[var(--border-subtle)] hover:border-amber-500/40 cursor-pointer"
                      aria-label="Toggle visibility"
                    >
                      {item.visible ? <Eye className="w-3.5 h-3.5 text-emerald-400" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        mutateCms((d) => ({
                          ...d,
                          gallery: d.gallery.filter((g) => g.id !== item.id),
                        }))
                      }
                      className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      aria-label="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={item.titleEn}
                    onChange={(e) =>
                      mutateCms((d) => ({
                        ...d,
                        gallery: d.gallery.map((g) => (g.id === item.id ? { ...g, titleEn: e.target.value } : g)),
                      }))
                    }
                    placeholder="Title EN"
                    className="theme-input rounded-xl px-2.5 py-1.5"
                  />
                  <input
                    value={item.titleAr}
                    dir="rtl"
                    onChange={(e) =>
                      mutateCms((d) => ({
                        ...d,
                        gallery: d.gallery.map((g) => (g.id === item.id ? { ...g, titleAr: e.target.value } : g)),
                      }))
                    }
                    placeholder="العنوان بالعربية"
                    className="theme-input rounded-xl px-2.5 py-1.5"
                  />
                  <input
                    value={item.imageUrl}
                    dir="ltr"
                    onChange={(e) =>
                      mutateCms((d) => ({
                        ...d,
                        gallery: d.gallery.map((g) => (g.id === item.id ? { ...g, imageUrl: e.target.value } : g)),
                      }))
                    }
                    placeholder="/images/..."
                    className="theme-input sm:col-span-2 rounded-xl px-2.5 py-1.5 font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TRUST METRICS */}
      {section === 'metrics' && (
        <div className="theme-card rounded-2xl p-5 space-y-3 text-xs">
          <h3 className="text-sm font-extrabold">{t('Trust Metrics Bar', 'شريط مؤشرات الثقة والأداء')}</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {cms.trustMetrics.map((m) => (
              <div key={m.id} className="rounded-xl border border-[var(--border-subtle)] p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    value={m.value}
                    dir="ltr"
                    onChange={(e) =>
                      mutateCms((d) => ({
                        ...d,
                        trustMetrics: d.trustMetrics.map((x) =>
                          x.id === m.id ? { ...x, value: e.target.value } : x
                        ),
                      }))
                    }
                    className="theme-input w-24 rounded-lg px-2.5 py-1.5 font-mono font-bold"
                  />
                  <input
                    value={m.labelEn}
                    onChange={(e) =>
                      mutateCms((d) => ({
                        ...d,
                        trustMetrics: d.trustMetrics.map((x) =>
                          x.id === m.id ? { ...x, labelEn: e.target.value } : x
                        ),
                      }))
                    }
                    className="theme-input flex-1 rounded-lg px-2.5 py-1.5"
                  />
                </div>
                <input
                  value={m.labelAr}
                  dir="rtl"
                  onChange={(e) =>
                    mutateCms((d) => ({
                      ...d,
                      trustMetrics: d.trustMetrics.map((x) =>
                        x.id === m.id ? { ...x, labelAr: e.target.value } : x
                      ),
                    }))
                  }
                  className="theme-input w-full rounded-lg px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEDIA UPLOAD & REUSABLE LIBRARY */}
      {section === 'library' && (
        <div className="space-y-5">
          <div className="theme-card rounded-2xl p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-extrabold">
                {t('Upload Real Image Asset (PNG, JPEG, WebP · Max 4 MB)', 'رفع صورة حقيقية (PNG / JPEG / WebP · بحد 4 ميجابايت)')}
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-semibold block">{t('Apply Immediately To', 'تعيين مباشر لـ')}</span>
                <select
                  value={uploadTarget}
                  onChange={(e) => setUploadTarget(e.target.value)}
                  className="theme-input w-full rounded-xl px-3 py-2"
                >
                  <option value="hero">{t('Hero Background Banner', 'خلفية الواجهة الرئيسية')}</option>
                  <option value="library">{t('Media Library Only', 'مكتبة الوسائط فقط')}</option>
                  {cms.gallery.map((g, i) => (
                    <option key={g.id} value={g.id}>
                      {t(`Gallery Card #${i + 1}`, `بطاقة المعرض #${i + 1}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Alt Text (EN)', 'النص البديل (EN)')}</span>
                <input
                  value={uploadAltEn}
                  onChange={(e) => setUploadAltEn(e.target.value)}
                  placeholder="Aden port container dispatch"
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold block">{t('Alt Text (AR)', 'النص البديل (AR)')}</span>
                <input
                  value={uploadAltAr}
                  dir="rtl"
                  onChange={(e) => setUploadAltAr(e.target.value)}
                  placeholder="نقل حاويات ميناء عدن"
                  className="theme-input w-full rounded-xl px-3 py-2"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{t('Choose Image File to Upload', 'اختر ملف صورة للرفع')}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    void uploadImageAction.run(file);
                    e.target.value = '';
                  }
                }}
              />
            </label>
          </div>

          {/* Reusable Media Library Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cms.mediaLibrary.map((asset) => (
              <div key={asset.id} className="theme-card rounded-2xl overflow-hidden flex flex-col">
                <img
                  src={asset.url}
                  alt={asset.altEn}
                  className="w-full h-36 object-cover border-b border-[var(--border-subtle)]"
                />
                <div className="p-3.5 space-y-2 text-xs flex-1 flex flex-col justify-between">
                  <div>
                    <div className="font-mono text-[11px] font-bold truncate" dir="ltr">
                      {asset.filename}
                    </div>
                    <div className="text-[11px] theme-muted line-clamp-2 mt-0.5">
                      {t(asset.altEn, asset.altAr)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        mutateCms((d) => ({
                          ...d,
                          hero: {
                            ...d.hero,
                            backgroundImageUrl: asset.url,
                            heroAltEn: asset.altEn,
                            heroAltAr: asset.altAr,
                          },
                        }));
                        notifyAction({
                          kind: 'UPDATED',
                          titleEn: 'Applied to Hero Banner',
                          titleAr: 'تم التعيين كخلفية رئيسية',
                          detailEn: 'Click "Publish Live to Home" to push changes.',
                          detailAr: 'اضغط "نشر مباشر للرئيسية" لاعتماد التغيير.',
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 font-bold text-[11px] cursor-pointer"
                    >
                      {t('Use as Hero', 'تعيين للواجهة')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
