'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Camera, CheckCircle2, ImagePlus, RotateCcw, Upload, ZoomIn } from 'lucide-react';
import type { UserSession } from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
const OUTPUT_SIZE = 256;

interface AvatarUploadStudioProps {
  user: UserSession;
  onUploaded: (updatedUser: UserSession) => void;
}

export function AvatarUploadStudio({ user, onUploaded }: AvatarUploadStudioProps) {
  const { t, authFetch } = useTrucker();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [dragActive, setDragActive] = useState(false);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const initials = (user.full_name_en || user.full_name_ar || 'TR')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const drawCropCanvas = useCallback(
    (img: HTMLImageElement, nextZoom: number, nextX: number, nextY: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      ctx.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      const minSide = Math.min(img.naturalWidth, img.naturalHeight);
      const cropSide = minSide / nextZoom;
      const maxShiftX = Math.max(0, (img.naturalWidth - cropSide) / 2);
      const maxShiftY = Math.max(0, (img.naturalHeight - cropSide) / 2);

      const sx = (img.naturalWidth - cropSide) / 2 + (nextX / 100) * maxShiftX;
      const sy = (img.naturalHeight - cropSide) / 2 + (nextY / 100) * maxShiftY;

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    },
    []
  );

  useEffect(() => {
    if (!sourceUrl) return;
    const img = new Image();
    img.onload = () => {
      loadedImageRef.current = img;
      drawCropCanvas(img, zoom, offsetX, offsetY);
    };
    img.onerror = () => {
      setErrorMsg(
        t(
          'Could not decode that image file. Please select a valid JPG, PNG, or WebP image.',
          'تعذر قراءة الصورة المختارة. يرجى اختيار ملف JPG أو PNG أو WebP صالح.'
        )
      );
      setSourceUrl(null);
    };
    img.src = sourceUrl;

    return () => {
      if (sourceUrl.startsWith('blob:')) {
        URL.revokeObjectURL(sourceUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceUrl]);

  useEffect(() => {
    if (loadedImageRef.current && sourceUrl) {
      drawCropCanvas(loadedImageRef.current, zoom, offsetX, offsetY);
    }
  }, [zoom, offsetX, offsetY, sourceUrl, drawCropCanvas]);

  const handleSelectedFile = (file: File | null | undefined) => {
    setErrorMsg('');
    setSuccessMsg('');
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      setErrorMsg(
        t(
          'Unsupported format. Please upload a JPEG, PNG, or WebP image.',
          'صيغة الملف غير مدعومة. يرجى رفع صورة بصيغة JPEG أو PNG أو WebP.'
        )
      );
      return;
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        t(
          'Image exceeds the 2 MB size limit. Please choose a smaller file.',
          'حجم الصورة يتجاوز الحد الأقصى 2 ميجابايت. يرجى اختيار ملف أصغر.'
        )
      );
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setSourceUrl(objectUrl);
    setSourceFileName(file.name);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const droppedFile = e.dataTransfer.files?.[0];
    handleSelectedFile(droppedFile);
  };

  const resetCropEditor = () => {
    setSourceUrl(null);
    setSourceFileName('');
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    loadedImageRef.current = null;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUploadCropped = async () => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;

    setUploading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              canvas.toBlob((fallback) => resolve(fallback), 'image/jpeg', 0.9);
            }
          },
          'image/webp',
          0.9
        );
      });

      if (!blob) {
        setErrorMsg(
          t('Failed to prepare cropped image.', 'تعذر تجهيز الصورة بعد القص.')
        );
        return;
      }

      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
      const formData = new FormData();
      formData.append('avatar', blob, `avatar.${ext}`);

      const res = await authFetch('/v2/auth/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMsg(
          data?.detail ||
            t('Avatar upload failed. Please try another image.', 'فشل رفع الصورة الشخصية. يرجى تجربة صورة أخرى.')
        );
        return;
      }

      if (data?.user) {
        onUploaded(data.user as UserSession);
      }
      setSuccessMsg(
        t('Profile photo cropped (256×256) and saved securely.', 'تم قص الصورة (256×256) وحفظها بنجاح.')
      );
      resetCropEditor();
    } catch {
      setErrorMsg(
        t('Network error uploading avatar.', 'خطأ في الاتصال أثناء رفع الصورة.')
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <section id="avatar" className="lightable-card rounded-3xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Camera className="w-5 h-5 text-amber-500 shrink-0" />
            <span>{t('Profile Picture & Avatar Studio', 'استوديو الصورة الشخصية والشعار')}</span>
          </h2>
          <p className="text-xs theme-muted mt-1">
            {t(
              'Drag & drop or take a photo. Automatically cropped to a crisp 256×256 square (JPEG, PNG, WebP up to 2 MB).',
              'اسحب الصورة أو التقط صورة جديدة. يتم قصها تلقائياً بدقة مربعة 256×256 (بصيغ JPEG و PNG و WebP حتى 2 ميجابايت).'
            )}
          </p>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/15 text-rose-500 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
        {/* Current or Cropping Preview */}
        <div className="md:col-span-4 flex flex-col items-center gap-3">
          {sourceUrl ? (
            <div className="space-y-2 text-center">
              <canvas
                ref={previewCanvasRef}
                width={OUTPUT_SIZE}
                height={OUTPUT_SIZE}
                className="w-40 h-40 rounded-3xl border-2 border-amber-500 shadow-lg bg-slate-950/50 mx-auto"
              />
              <div className="text-[11px] font-mono theme-muted truncate max-w-[180px]" dir="ltr">
                {sourceFileName} · 256×256
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-center">
              {user.avatar_url ? (
                <img
                  src={user.avatar_url}
                  alt={t(user.full_name_en, user.full_name_ar)}
                  referrerPolicy="no-referrer"
                  className="w-36 h-36 rounded-3xl object-cover border-2 border-amber-500/50 mx-auto"
                />
              ) : (
                <div className="w-36 h-36 rounded-3xl bg-amber-500/15 border-2 border-dashed border-amber-500/40 flex items-center justify-center text-amber-500 text-3xl font-extrabold mx-auto">
                  {initials || 'TR'}
                </div>
              )}
              <div className="text-[11px] theme-muted">
                {user.avatar_url
                  ? t('Active profile avatar', 'الصورة الشخصية الحالية')
                  : t('Initials fallback active', 'عرض الأحرف الأولى الافتراضي')}
              </div>
            </div>
          )}
        </div>

        {/* Dropzone or Interactive Crop Controls */}
        <div className="md:col-span-8 space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="user"
            onChange={(e) => handleSelectedFile(e.target.files?.[0])}
            className="hidden"
          />

          {!sourceUrl ? (
            <div
              onDragEnter={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className={`rounded-2xl border-2 border-dashed p-6 text-center cursor-pointer transition-colors space-y-2.5 ${
                dragActive
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-[var(--border-subtle)] hover:border-amber-500/60 theme-surface'
              }`}
            >
              <ImagePlus className="w-8 h-8 mx-auto text-amber-500" />
              <div className="text-sm font-bold">
                {t('Drop your photo here, or click to browse / open camera', 'اسحب الصورة هنا أو اضغط لاختيار ملف أو فتح الكاميرا')}
              </div>
              <div className="text-xs theme-muted font-mono" dir="ltr">
                JPG · PNG · WEBP — MAX 2 MB
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl border theme-surface space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5">
                    <ZoomIn className="w-3.5 h-3.5 text-amber-500" />
                    {t('Crop Zoom', 'تكبير القص')}
                  </span>
                  <span className="font-mono text-amber-500" dir="ltr">
                    {zoom.toFixed(2)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={2.5}
                  step={0.05}
                  value={zoom}
                  onChange={(e) => setZoom(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs theme-muted">
                    <span>{t('Horizontal Pan', 'الإزاحة الأفقية')}</span>
                    <span className="font-mono" dir="ltr">
                      {offsetX}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={5}
                    value={offsetX}
                    onChange={(e) => setOffsetX(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs theme-muted">
                    <span>{t('Vertical Pan', 'الإزاحة العمودية')}</span>
                    <span className="font-mono" dir="ltr">
                      {offsetY}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-100}
                    max={100}
                    step={5}
                    value={offsetY}
                    onChange={(e) => setOffsetY(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={handleUploadCropped}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs inline-flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploading
                      ? t('Uploading Avatar...', 'جاري رفع الصورة...')
                      : t('Save Cropped Photo', 'حفظ الصورة المقصوصة')}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={resetCropEditor}
                  className="px-4 py-2.5 rounded-xl border theme-surface text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t('Cancel', 'إلغاء')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
