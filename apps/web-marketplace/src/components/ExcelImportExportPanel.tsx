'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BulkImportEntityType,
  BulkImportRowDiagnostic,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '@/context/TruckerContext';
import {
  downloadSampleTemplate,
  getSampleImportRows,
  parseSpreadsheetFile,
} from '@/lib/excelPdfToolkit';

interface ExcelImportModalProps {
  open: boolean;
  defaultEntity?: BulkImportEntityType;
  onClose: () => void;
  onCommitted?: () => void;
}

const TARGET_FIELDS: Record<BulkImportEntityType, string[]> = {
  SHIPMENTS: ['titleEn', 'titleAr', 'originHubCode', 'destinationHubCode', 'equipmentType', 'cargoWeightKg', 'rateUsd'],
  FLEET_DRIVERS: ['plate', 'model', 'type', 'driver', 'license', 'payloadKg', 'dailyRateUsd', 'cityEn'],
  WAREHOUSE_SKUS: ['skuCode', 'nameEn', 'nameAr', 'category', 'uom', 'unitWeightKg', 'quantityOnHand', 'unitValueUsd', 'warehouseCode'],
};

export function ExcelImportModal({
  open,
  defaultEntity = 'SHIPMENTS',
  onClose,
  onCommitted,
}: ExcelImportModalProps) {
  const { t, authFetch } = useTrucker();
  const [entityType, setEntityType] = useState<BulkImportEntityType>(defaultEntity);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, unknown>[]>([]);
  const [columnMap, setColumnMap] = useState<Record<string, string>>({});
  const [diagnostics, setDiagnostics] = useState<BulkImportRowDiagnostic[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const autoMapColumns = (incomingHeaders: string[], target: BulkImportEntityType) => {
    const map: Record<string, string> = {};
    for (const field of TARGET_FIELDS[target]) {
      const exact = incomingHeaders.find((h) => h.toLowerCase() === field.toLowerCase());
      if (exact) map[field] = exact;
    }
    return map;
  };

  const applyMapping = (rows: Record<string, unknown>[], map: Record<string, string>) => {
    return rows.map((r) => {
      const out: Record<string, unknown> = { ...r };
      for (const [targetField, sourceCol] of Object.entries(map)) {
        if (sourceCol && r[sourceCol] !== undefined) {
          out[targetField] = r[sourceCol];
        }
      }
      return out;
    });
  };

  const runValidation = async (
    target: BulkImportEntityType,
    rows: Record<string, unknown>[],
    map: Record<string, string>
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const mapped = applyMapping(rows, map);
      const res = await authFetch('/v2/governance/import/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType: target, rows: mapped }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: json?.detail || t('Validation failed.', 'فشل التحقق من البيانات.') });
        return;
      }
      setDiagnostics(Array.isArray(json.diagnostics) ? json.diagnostics : []);
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setFeedback(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      if (parsed.rows.length === 0) {
        setFeedback({ kind: 'err', text: t('No rows found in uploaded spreadsheet.', 'الملف لا يحتوي على صفوف بيانات.') });
        return;
      }
      const map = autoMapColumns(parsed.headers, entityType);
      setHeaders(parsed.headers);
      setRawRows(parsed.rows);
      setColumnMap(map);
      await runValidation(entityType, parsed.rows, map);
    } catch {
      setFeedback({ kind: 'err', text: t('Unable to parse Excel/CSV file.', 'تعذر قراءة ملف Excel أو CSV.') });
    }
  };

  const handleLoadSampleRows = async () => {
    const sample = getSampleImportRows(entityType);
    const hdrs = Object.keys(sample[0] || {});
    const map = autoMapColumns(hdrs, entityType);
    setHeaders(hdrs);
    setRawRows(sample);
    setColumnMap(map);
    await runValidation(entityType, sample, map);
  };

  const handleCommit = async () => {
    if (rawRows.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const mapped = applyMapping(rawRows, columnMap);
      const res = await authFetch('/v2/governance/import/commit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, rows: mapped }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: json?.detail || t('Import commit failed.', 'فشل حفظ البيانات المستوردة.') });
        return;
      }
      setFeedback({
        kind: 'ok',
        text: t(json.summaryEn || 'Import completed.', json.summaryAr || 'تم الاستيراد بنجاح.'),
      });
      onCommitted?.();
    } finally {
      setBusy(false);
    }
  };

  const validCount = diagnostics.filter((d) => d.status !== 'ERROR').length;
  const errorCount = diagnostics.filter((d) => d.status === 'ERROR').length;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('Bulk Excel & CSV Import Studio', 'استيراد البيانات الجماعي من إكسل وCSV')}
    >
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col soft-drawer border border-[var(--border-subtle)] rounded-2xl shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
            <div>
              <h2 className="text-sm font-bold">
                {t('Bulk Excel (.xlsx) & CSV Importer', 'مستورد ملفات Excel و CSV الجماعي')}
              </h2>
              <p className="text-xs theme-muted">
                {t('Column mapping, row-by-row validation preview, and formula sanitization before commit.', 'ربط الأعمدة والتحقق صفاً بصف مع الحماية من الصيغ قبل الاعتماد.')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'إغلاق')}
            className="p-2 rounded-lg theme-input theme-muted hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto soft-scroll p-5 space-y-4">
          {feedback && (
            <div
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold border ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-400'
                  : 'bg-rose-500/12 border-rose-500/35 text-rose-400'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Target Entity Selector + Sample Template Downloads */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              {(
                [
                  ['SHIPMENTS', 'Shipments & Loads', 'الشحنات والحمولات'],
                  ['FLEET_DRIVERS', 'Fleet & Drivers', 'الأسطول والسائقين'],
                  ['WAREHOUSE_SKUS', 'Warehouse SKUs', 'أصناف المستودع'],
                ] as const
              ).map(([id, en, ar]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setEntityType(id);
                    setRawRows([]);
                    setDiagnostics([]);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    entityType === id ? 'bg-amber-500 text-slate-950' : 'theme-muted'
                  }`}
                >
                  {t(en, ar)}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => downloadSampleTemplate(entityType, 'xlsx')}
                className="px-3 py-1.5 rounded-lg theme-input text-xs font-semibold inline-flex items-center gap-1.5 hover:border-amber-500/60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t('Sample .xlsx', 'نموذج إكسل')}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSampleTemplate(entityType, 'csv')}
                className="px-3 py-1.5 rounded-lg theme-input text-xs font-semibold inline-flex items-center gap-1.5 hover:border-amber-500/60 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-amber-500" />
                <span>{t('Sample .csv', 'نموذج CSV')}</span>
              </button>
              <button
                type="button"
                onClick={handleLoadSampleRows}
                className="px-3 py-1.5 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-400 text-xs font-bold cursor-pointer"
              >
                {t('Preview Sample Rows', 'معاينة بيانات نموذجية')}
              </button>
            </div>
          </div>

          {/* File Dropzone */}
          <div className="theme-card rounded-xl p-5 border border-dashed border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Upload className="w-5 h-5 text-amber-500 shrink-0" />
              <div className="text-xs">
                <div className="font-bold">
                  {t('Upload Excel (.xlsx, .xls) or CSV (.csv) spreadsheet', 'ارفع ملف Excel (.xlsx) أو CSV (.csv)')}
                </div>
                <div className="theme-muted">
                  {t('Up to 200 rows per batch. Arabic UTF-8 headers and values fully supported.', 'حتى 200 صف في الدفعة الواحدة مع دعم كامل للغة العربية UTF-8.')}
                </div>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {t('Choose Spreadsheet', 'اختيار ملف')}
            </button>
          </div>

          {/* Column Mapping Controls */}
          {headers.length > 0 && (
            <div className="theme-card rounded-xl p-4 border border-[var(--border-subtle)] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold">{t('Column Mapping', 'ربط الأعمدة')}</h3>
                <button
                  type="button"
                  onClick={() => runValidation(entityType, rawRows, columnMap)}
                  className="text-xs font-semibold text-amber-500 hover:underline cursor-pointer"
                >
                  {t('Re-Validate Rows', 'إعادة التحقق')}
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TARGET_FIELDS[entityType].map((field) => (
                  <div key={field} className="space-y-1">
                    <label className="text-[11px] font-mono theme-muted">{field}</label>
                    <select
                      value={columnMap[field] || ''}
                      onChange={(e) => {
                        const next = { ...columnMap, [field]: e.target.value };
                        setColumnMap(next);
                      }}
                      className="w-full theme-input rounded-lg px-2 py-1.5 text-xs"
                    >
                      <option value="">{t('— Auto / Default —', '— تلقائي —')}</option>
                      {headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Row-by-Row Validation Preview */}
          {diagnostics.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="font-bold">
                  {t(
                    `Validation Preview: ${validCount} ready · ${errorCount} error(s)`,
                    `معاينة التحقق: ${validCount} صف جاهز · ${errorCount} أخطاء`
                  )}
                </div>
                <button
                  type="button"
                  disabled={busy || validCount === 0}
                  onClick={handleCommit}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>{t(`Commit ${validCount} Valid Row(s)`, `اعتماد واستيراد ${validCount} صف`)}</span>
                </button>
              </div>

              <div className="overflow-x-auto soft-scroll border border-[var(--border-subtle)] rounded-xl">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border-subtle)] theme-muted text-start">
                      <th className="px-3 py-2 text-start">#</th>
                      <th className="px-3 py-2 text-start">{t('Status', 'الحالة')}</th>
                      <th className="px-3 py-2 text-start">{t('Preview Data', 'البيانات المعالجة')}</th>
                      <th className="px-3 py-2 text-start">{t('Notes / Warnings', 'ملاحظات التحقق')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {diagnostics.map((d) => (
                      <tr key={d.rowIndex}>
                        <td className="px-3 py-2 font-mono">{d.rowIndex}</td>
                        <td className="px-3 py-2 font-bold">
                          <span
                            className={
                              d.status === 'ERROR'
                                ? 'text-rose-400'
                                : d.status === 'WARNING'
                                ? 'text-amber-400'
                                : 'text-emerald-500'
                            }
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] max-w-sm truncate">
                          {JSON.stringify(d.normalized)}
                        </td>
                        <td className="px-3 py-2 text-[11px] theme-muted">
                          {d.messagesEn.length > 0 ? (
                            <span className="inline-flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>{t(d.messagesEn.join(' '), d.messagesAr.join(' '))}</span>
                            </span>
                          ) : (
                            t('Ready to import', 'جاهز للاستيراد')
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
