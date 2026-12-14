'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Ban,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Loader2,
  Package,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type {
  BulkImportEntityType,
  GovernanceAccountStatus,
  ManagedUserRecord,
  PaymentLedgerSummary,
  ShipmentSummary,
  TruckUnitSummary,
  WarehouseSkuCatalogItem,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '@/context/TruckerContext';
import {
  exportRowsToCsv,
  exportRowsToExcel,
  exportRowsToPrintablePdf,
} from '@/lib/excelPdfToolkit';
import { BrandedDocumentStudioModal } from './BrandedDocumentStudioModal';
import { ExcelImportModal } from './ExcelImportExportPanel';
import { PaymentLifecycleModal } from './PaymentLifecycleModal';

interface UsersAndItemsGovernancePanelProps {
  mode: 'PLATFORM' | 'SHIPPER' | 'FLEET';
  initialTab?: 'ITEMS' | 'USERS' | 'PAYMENTS';
  onRefreshParent?: () => void;
}

type PanelTab = 'ITEMS' | 'USERS' | 'PAYMENTS';
type ItemKind = 'SHIPMENTS' | 'TRUCKS' | 'SKUS';

interface ShipmentWithPayment extends ShipmentSummary {
  paymentSummary?: PaymentLedgerSummary;
}

export function UsersAndItemsGovernancePanel({
  mode,
  initialTab = 'ITEMS',
  onRefreshParent,
}: UsersAndItemsGovernancePanelProps) {
  const { t, isAr, locale, formatMoney, authFetch, user } = useTrucker();
  const [tab, setTab] = useState<PanelTab>(initialTab);
  const [itemKind, setItemKind] = useState<ItemKind>(mode === 'FLEET' ? 'TRUCKS' : 'SHIPMENTS');
  const [search, setSearch] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [shipments, setShipments] = useState<ShipmentWithPayment[]>([]);
  const [trucks, setTrucks] = useState<TruckUnitSummary[]>([]);
  const [skus, setSkus] = useState<WarehouseSkuCatalogItem[]>([]);
  const [users, setUsers] = useState<ManagedUserRecord[]>([]);
  const [paymentSummaries, setPaymentSummaries] = useState<PaymentLedgerSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Batch multi-select state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [docModalOpId, setDocModalOpId] = useState<string | null>(null);
  const [paymentModalOp, setPaymentModalOp] = useState<{ id: string; ref?: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Amend / Delete confirmation modals
  const [amendModal, setAmendModal] = useState<{
    entityType: 'SHIPMENT' | 'TRUCK' | 'SKU_ITEM';
    id: string;
    titleEn: string;
    titleAr: string;
    rateUsd: string;
    status: string;
    qty: string;
  } | null>(null);

  const [deleteModal, setDeleteModal] = useState<{
    entityType: 'SHIPMENT' | 'TRUCK' | 'SKU_ITEM';
    id: string;
    label: string;
  } | null>(null);

  const [editUserModal, setEditUserModal] = useState<{
    user: ManagedUserRecord;
    full_name_en: string;
    full_name_ar: string;
    role: string;
    kyc_verified: boolean;
    two_factor_enabled: boolean;
    accountStatus: GovernanceAccountStatus;
    reason: string;
  } | null>(null);

  const isGlobalAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'PLATFORM_OPS';

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [itemsRes, usersRes, payRes] = await Promise.all([
        authFetch(`/v2/governance/items?includeArchived=${includeArchived ? 'true' : 'false'}`),
        authFetch('/v2/governance/users'),
        authFetch(`/v2/governance/payments/overview?includeArchived=${includeArchived ? 'true' : 'false'}`),
      ]);
      if (itemsRes.ok) {
        const d = await itemsRes.json();
        setShipments(Array.isArray(d.shipments) ? d.shipments : []);
        setTrucks(Array.isArray(d.trucks) ? d.trucks : []);
        setSkus(Array.isArray(d.skus) ? d.skus : []);
      }
      if (usersRes.ok) {
        const d = await usersRes.json();
        setUsers(Array.isArray(d.users) ? d.users : []);
      }
      if (payRes.ok) {
        const d = await payRes.json();
        setPaymentSummaries(Array.isArray(d.summaries) ? d.summaries : []);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, includeArchived]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setSelectedIds([]);
  }, [itemKind, tab]);

  const q = search.trim().toLowerCase();

  const filteredShipments = useMemo(
    () =>
      shipments.filter(
        (s) =>
          !q ||
          s.ref.toLowerCase().includes(q) ||
          s.titleEn.toLowerCase().includes(q) ||
          s.titleAr.toLowerCase().includes(q) ||
          s.route.toLowerCase().includes(q) ||
          s.status.toLowerCase().includes(q)
      ),
    [q, shipments]
  );

  const filteredTrucks = useMemo(
    () =>
      trucks.filter(
        (tr) =>
          !q ||
          tr.plate.toLowerCase().includes(q) ||
          tr.model.toLowerCase().includes(q) ||
          tr.driver.toLowerCase().includes(q) ||
          tr.type.toLowerCase().includes(q)
      ),
    [q, trucks]
  );

  const filteredSkus = useMemo(
    () =>
      skus.filter(
        (sk) =>
          !q ||
          sk.skuCode.toLowerCase().includes(q) ||
          sk.nameEn.toLowerCase().includes(q) ||
          sk.nameAr.toLowerCase().includes(q) ||
          sk.warehouseCode.toLowerCase().includes(q)
      ),
    [q, skus]
  );

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
        if (statusFilter !== 'ALL' && u.accountStatus !== statusFilter) return false;
        if (!q) return true;
        return (
          u.full_name_en.toLowerCase().includes(q) ||
          u.full_name_ar.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.tenant_slug.toLowerCase().includes(q) ||
          u.role.toLowerCase().includes(q)
        );
      }),
    [q, roleFilter, statusFilter, users]
  );

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const mutateItem = async (
    entityType: 'SHIPMENT' | 'TRUCK' | 'SKU_ITEM',
    id: string,
    action: string,
    extra: Record<string, unknown> = {}
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await authFetch('/v2/governance/items/mutate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, id, action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.detail || t('Item update failed.', 'تعذر تحديث السجل.') });
      } else {
        setFeedback({
          kind: 'ok',
          text: t(`Action ${action} completed on ${id}.`, `تم تنفيذ الإجراء (${action}) على السجل ${id} بنجاح.`),
        });
        await loadAll();
        onRefreshParent?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleBulkAction = async (action: 'ARCHIVE' | 'RESTORE' | 'CANCEL') => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    setFeedback(null);
    const entityType = itemKind === 'SHIPMENTS' ? 'SHIPMENT' : itemKind === 'TRUCKS' ? 'TRUCK' : 'SKU_ITEM';
    try {
      const res = await authFetch('/v2/governance/bulk/action', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entityType, action, ids: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.detail || t('Bulk action failed.', 'تعذر تنفيذ الإجراء الجماعي.') });
      } else {
        setFeedback({
          kind: 'ok',
          text: t(
            `Batch ${action} applied to ${data.affected} record(s).`,
            `تم تنفيذ الإجراء الجماعي (${action}) على ${data.affected} سجل بنجاح.`
          ),
        });
        setSelectedIds([]);
        await loadAll();
        onRefreshParent?.();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveUserUpdate = async () => {
    if (!editUserModal) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await authFetch(`/v2/governance/users/${encodeURIComponent(editUserModal.user.id)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name_en: editUserModal.full_name_en,
          full_name_ar: editUserModal.full_name_ar,
          role: editUserModal.role,
          kyc_verified: editUserModal.kyc_verified,
          two_factor_enabled: editUserModal.two_factor_enabled,
          accountStatus: editUserModal.accountStatus,
          reason: editUserModal.reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.detail || t('User update blocked.', 'تعذر تحديث حساب المستخدم.') });
      } else {
        setEditUserModal(null);
        setFeedback({
          kind: 'ok',
          text: t('User governance record updated & audited.', 'تم تحديث سجل المستخدم وتوثيقه في سجل التدقيق.'),
        });
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const buildCurrentExportRows = (): { titleEn: string; titleAr: string; rows: Record<string, unknown>[] } => {
    if (tab === 'USERS') {
      return {
        titleEn: 'Trucker OS — Users Directory',
        titleAr: 'تركر أو إس — دليل المستخدمين والحوكمة',
        rows: filteredUsers.map((u) => ({
          ID: u.id,
          Name_EN: u.full_name_en,
          Name_AR: u.full_name_ar,
          Email: u.email,
          Phone: u.phone,
          Role: u.role,
          Tenant: u.tenant_slug,
          KYC: u.kyc_verified ? 'VERIFIED' : 'PENDING',
          TwoFA: u.two_factor_enabled ? 'ENABLED' : 'OFF',
          Status: u.accountStatus,
        })),
      };
    }
    if (tab === 'PAYMENTS') {
      return {
        titleEn: 'Trucker OS — Payment Lifecycle & Escrow Ledger',
        titleAr: 'تركر أو إس — سجل المدفوعات والضمان المالي',
        rows: paymentSummaries.map((p) => ({
          Operation: p.operationRef,
          Contract_USD: (p.contractTotalCents / 100).toFixed(2),
          Paid_USD: (p.paidCents / 100).toFixed(2),
          Remaining_USD: (p.remainingBalanceCents / 100).toFixed(2),
          Held_Reserve_USD: (p.heldCents / 100).toFixed(2),
          Refunded_USD: (p.refundedCents / 100).toFixed(2),
          Payment_State: p.paymentState,
          Lifecycle: p.lifecycleState,
        })),
      };
    }
    if (itemKind === 'TRUCKS') {
      const src = selectedIds.length > 0 ? filteredTrucks.filter((x) => selectedIds.includes(x.id)) : filteredTrucks;
      return {
        titleEn: 'Trucker OS — Fleet & Equipment Register',
        titleAr: 'تركر أو إس — سجل الأسطول والشاحنات',
        rows: src.map((tr) => ({
          Plate: tr.plate,
          Model: tr.model,
          Type: tr.type,
          Driver: tr.driver,
          Payload_KG: tr.payloadKg,
          Daily_Rate_USD: (tr.rate / 100).toFixed(2),
          City: isAr ? tr.city_ar : tr.city_en,
          Status: tr.status,
          Archived: tr.archived ? 'YES' : 'NO',
        })),
      };
    }
    if (itemKind === 'SKUS') {
      const src = selectedIds.length > 0 ? filteredSkus.filter((x) => selectedIds.includes(x.id)) : filteredSkus;
      return {
        titleEn: 'Trucker OS — Warehouse SKUs & Cargo Items',
        titleAr: 'تركر أو إس — أصناف المستودع والمخزون SKU',
        rows: src.map((sk) => ({
          SKU: sk.skuCode,
          Name_EN: sk.nameEn,
          Name_AR: sk.nameAr,
          Category: sk.category,
          UoM: sk.uom,
          Qty_On_Hand: sk.quantityOnHand,
          Unit_Weight_KG: sk.unitWeightKg,
          Unit_Value_USD: (sk.unitValueCents / 100).toFixed(2),
          Warehouse: sk.warehouseCode,
          Status: sk.status,
        })),
      };
    }
    const src = selectedIds.length > 0 ? filteredShipments.filter((x) => selectedIds.includes(x.id)) : filteredShipments;
    return {
      titleEn: 'Trucker OS — Shipments & Freight Operations',
      titleAr: 'تركر أو إس — سجل الشحنات والعمليات اللوجستية',
      rows: src.map((s) => ({
        Ref: s.ref,
        Title_EN: s.titleEn,
        Title_AR: s.titleAr,
        Route: isAr ? s.routeAr : s.route,
        Equipment: s.requiredTruckType,
        Weight_KG: s.cargoWeightKg,
        Rate_USD: (s.rate / 100).toFixed(2),
        Status: s.status,
        Payment_State: s.paymentSummary?.paymentState || s.escrowStatus,
        Archived: s.archived ? 'YES' : 'NO',
      })),
    };
  };

  const handleExport = (format: 'XLSX' | 'CSV' | 'PDF') => {
    const { titleEn, titleAr, rows } = buildCurrentExportRows();
    if (rows.length === 0) {
      setFeedback({ kind: 'err', text: t('No records available to export.', 'لا توجد سجلات متاحة للتصدير.') });
      return;
    }
    const slugName = `trucker-os-${tab.toLowerCase()}-${itemKind.toLowerCase()}-${new Date().toISOString().slice(0, 10)}`;
    if (format === 'XLSX') {
      exportRowsToExcel(rows, `${slugName}.xlsx`, tab);
    } else if (format === 'CSV') {
      exportRowsToCsv(rows, `${slugName}.csv`);
    } else {
      exportRowsToPrintablePdf({
        titleEn,
        titleAr,
        subtitleEn: 'Generated by Trucker OS · Multi-Currency US GAAP Governance',
        subtitleAr: 'صادر من منصة تركر أو إس · الحوكمة المالية والتشغيلية',
        rows,
        locale,
      });
    }
  };

  const defaultImportEntity: BulkImportEntityType =
    itemKind === 'TRUCKS' ? 'FLEET_DRIVERS' : itemKind === 'SKUS' ? 'WAREHOUSE_SKUS' : 'SHIPMENTS';

  return (
    <div className="space-y-4">
      {/* Top Tabs & Export/Import Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'ITEMS', icon: Package, en: 'Items & Operations', ar: 'السجلات والعمليات' },
              { id: 'USERS', icon: Users, en: `Users Control (${users.length})`, ar: `إدارة المستخدمين (${users.length})` },
              { id: 'PAYMENTS', icon: Wallet, en: `Payments & Holds (${paymentSummaries.length})`, ar: `المدفوعات والتجميد (${paymentSummaries.length})` },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200'
                    : 'border-white/10 bg-slate-950/50 text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {isAr ? item.ar : item.en}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
          >
            <Upload className="h-3.5 w-3.5" />
            {t('Import Excel/CSV', 'استيراد إكسل/CSV')}
          </button>
          <button
            type="button"
            onClick={() => handleExport('XLSX')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Excel
          </button>
          <button
            type="button"
            onClick={() => handleExport('CSV')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => handleExport('PDF')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-2.5 py-2 text-xs font-medium text-sky-200 hover:bg-sky-500/20"
          >
            <Printer className="h-3.5 w-3.5" />
            PDF
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-slate-300 hover:text-white"
            aria-label={t('Refresh', 'تحديث')}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
            feedback.kind === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.kind === 'ok' ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <AlertTriangle className="h-4 w-4 shrink-0" />}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)} className="text-slate-400 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tab === 'ITEMS' && (
            <div className="flex items-center rounded-xl border border-white/10 bg-slate-950/70 p-1">
              {(
                [
                  { id: 'SHIPMENTS', en: `Shipments (${shipments.length})`, ar: `الشحنات (${shipments.length})` },
                  { id: 'TRUCKS', en: `Fleet (${trucks.length})`, ar: `الأسطول (${trucks.length})` },
                  { id: 'SKUS', en: `Warehouse SKUs (${skus.length})`, ar: `أصناف المستودع (${skus.length})` },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setItemKind(k.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    itemKind === k.id ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {isAr ? k.ar : k.en}
                </button>
              ))}
            </div>
          )}

          {tab === 'USERS' && (
            <>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-xl border border-white/15 bg-slate-950/90 px-3 py-2 text-xs text-slate-100"
              >
                <option value="ALL" className="bg-slate-950">{t('All Roles', 'جميع الأدوار')}</option>
                {['SUPER_ADMIN', 'PLATFORM_OPS', 'SHIPPER_ADMIN', 'CARRIER_ADMIN', 'BROKER_AGENT', 'DRIVER', 'ACCOUNTANT'].map((r) => (
                  <option key={r} value={r} className="bg-slate-950">{r}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-white/15 bg-slate-950/90 px-3 py-2 text-xs text-slate-100"
              >
                <option value="ALL" className="bg-slate-950">{t('All Statuses', 'جميع الحالات')}</option>
                <option value="ACTIVE" className="bg-slate-950">ACTIVE</option>
                <option value="SUSPENDED" className="bg-slate-950">SUSPENDED</option>
                <option value="ARCHIVED" className="bg-slate-950">ARCHIVED</option>
                <option value="DELETED" className="bg-slate-950">DELETED</option>
              </select>
            </>
          )}

          {tab !== 'USERS' && (
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-3 py-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => setIncludeArchived(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-500"
              />
              <span>{t('Show Archived Records', 'إظهار السجلات المؤرشفة')}</span>
            </label>
          )}
        </div>

        <div className="relative min-w-[230px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search reference, name, plate, SKU...', 'ابحث بالمرجع، الاسم، اللوحة، أو الصنف...')}
            className="w-full rounded-xl border border-white/15 bg-slate-950/80 py-2 pe-3 ps-9 text-xs text-slate-100 outline-none focus:border-amber-400"
          />
        </div>
      </div>

      {/* Batch Bulk Actions Bar */}
      {tab === 'ITEMS' && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-500/10 px-4 py-2.5 text-xs">
          <span className="font-semibold text-amber-200">
            {t(`${selectedIds.length} record(s) selected`, `تم تحديد ${selectedIds.length} سجل`)}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulkAction('ARCHIVE')}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
            >
              <Archive className="h-3.5 w-3.5" />
              {t('Bulk Archive', 'أرشفة جماعية')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBulkAction('RESTORE')}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1.5 text-emerald-200 hover:bg-emerald-500/25"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {t('Bulk Restore', 'استعادة جماعية')}
            </button>
            {itemKind === 'SHIPMENTS' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBulkAction('CANCEL')}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1.5 text-rose-200 hover:bg-rose-500/25"
              >
                <Ban className="h-3.5 w-3.5" />
                {t('Bulk Cancel', 'إلغاء جماعي')}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-lg px-2 py-1.5 text-slate-300 hover:text-white"
            >
              {t('Clear', 'مسح')}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-slate-900/50 py-14 text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
          {t('Loading governance records...', 'جاري تحميل سجلات الحوكمة...')}
        </div>
      ) : null}

      {/* TAB 1: ITEMS & OPERATIONS */}
      {!loading && tab === 'ITEMS' && itemKind === 'SHIPMENTS' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/65">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-white/10 bg-slate-950/70 text-slate-400">
              <tr>
                <th className="w-9 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={filteredShipments.length > 0 && selectedIds.length === filteredShipments.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filteredShipments.map((s) => s.id) : [])}
                    className="h-3.5 w-3.5 accent-amber-500"
                  />
                </th>
                <th className="px-3 py-3 text-start font-medium">{t('Operation / Corridor', 'العملية والمسار')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('Contract / Paid', 'القيمة والمدفوع')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('Status & Hold', 'الحالة والتجميد')}</th>
                <th className="px-3 py-3 text-end font-medium">{t('Governance Actions', 'إجراءات التحكم')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {filteredShipments.map((s) => {
                const pay = s.paymentSummary;
                return (
                  <tr key={s.id} className={`hover:bg-white/[0.02] ${s.archived ? 'opacity-70' : ''}`}>
                    <td className="px-3 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() => toggleSelection(s.id)}
                        className="h-3.5 w-3.5 accent-amber-500"
                      />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-amber-300">{s.ref}</span>
                        {s.archived && (
                          <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-200">
                            {t('ARCHIVED', 'مؤرشف')}
                          </span>
                        )}
                      </div>
                      <div className="font-medium text-white">{isAr ? s.titleAr : s.titleEn}</div>
                      <div className="text-[11px] text-slate-400">
                        {isAr ? s.routeAr : s.route} · {s.requiredTruckType}
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums">
                      <div className="text-white">{formatMoney(s.rate)}</div>
                      {pay && (
                        <div className="text-[11px] text-emerald-300">
                          {t('Paid:', 'مدفوع:')} {formatMoney(pay.paidCents)}
                          {pay.remainingBalanceCents > 0 && (
                            <span className="text-amber-300"> · {t('Due:', 'متبقي:')} {formatMoney(pay.remainingBalanceCents)}</span>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="font-mono text-[11px] text-slate-200">{s.status}</div>
                      {pay?.isHeld ? (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                          {t('PAYMENT HOLD', 'تجميد مالي')}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400">{pay?.paymentState || s.escrowStatus}</div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPaymentModalOp({ id: s.id, ref: s.ref })}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/20"
                        >
                          <Wallet className="h-3 w-3" />
                          {t('Pay/Hold', 'الدفع/التجميد')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDocModalOpId(s.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/20"
                        >
                          <FileText className="h-3 w-3" />
                          {t('Docs', 'المستندات')}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setAmendModal({
                              entityType: 'SHIPMENT',
                              id: s.id,
                              titleEn: s.titleEn,
                              titleAr: s.titleAr,
                              rateUsd: (s.rate / 100).toFixed(2),
                              status: s.status,
                              qty: '0',
                            })
                          }
                          className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                          title={t('Amend', 'تعديل')}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void mutateItem('SHIPMENT', s.id, s.archived ? 'RESTORE' : 'ARCHIVE')}
                          className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-amber-200 hover:bg-white/15"
                          title={s.archived ? t('Restore', 'استعادة') : t('Archive', 'أرشفة')}
                        >
                          {s.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteModal({ entityType: 'SHIPMENT', id: s.id, label: s.ref })}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                          title={t('Delete', 'حذف')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 1B: FLEET / TRUCKS */}
      {!loading && tab === 'ITEMS' && itemKind === 'TRUCKS' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/65">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-white/10 bg-slate-950/70 text-slate-400">
              <tr>
                <th className="w-9 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={filteredTrucks.length > 0 && selectedIds.length === filteredTrucks.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filteredTrucks.map((x) => x.id) : [])}
                    className="h-3.5 w-3.5 accent-amber-500"
                  />
                </th>
                <th className="px-3 py-3 text-start font-medium">{t('Unit & Plate', 'الشاحنة واللوحة')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('Driver & Hub', 'السائق والموقع')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('Daily Rate', 'الأجرة اليومية')}</th>
                <th className="px-3 py-3 text-end font-medium">{t('Actions', 'التحكم')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {filteredTrucks.map((tr) => (
                <tr key={tr.id} className={`hover:bg-white/[0.02] ${tr.archived ? 'opacity-70' : ''}`}>
                  <td className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(tr.id)}
                      onChange={() => toggleSelection(tr.id)}
                      className="h-3.5 w-3.5 accent-amber-500"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex items-center gap-2 font-mono font-semibold text-amber-300">
                      <Truck className="h-3.5 w-3.5" />
                      {tr.plate}
                      {tr.archived && <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-white">ARCHIVED</span>}
                    </div>
                    <div className="text-white">{tr.model} · {tr.type}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div>{tr.driver}</div>
                    <div className="text-[11px] text-slate-400">{isAr ? tr.city_ar : tr.city_en} · {tr.status}</div>
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums text-emerald-300">{formatMoney(tr.rate)}</td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAmendModal({
                            entityType: 'TRUCK',
                            id: tr.id,
                            titleEn: tr.model,
                            titleAr: tr.model,
                            rateUsd: (tr.rate / 100).toFixed(2),
                            status: tr.status,
                            qty: '0',
                          })
                        }
                        className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                        title={t('Amend', 'تعديل')}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void mutateItem('TRUCK', tr.id, tr.archived ? 'RESTORE' : 'ARCHIVE')}
                        className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-amber-200 hover:bg-white/15"
                        title={tr.archived ? t('Restore', 'استعادة') : t('Archive', 'أرشفة')}
                      >
                        {tr.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteModal({ entityType: 'TRUCK', id: tr.id, label: tr.plate })}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                        title={t('Delete', 'حذف')}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 1C: WAREHOUSE SKUs */}
      {!loading && tab === 'ITEMS' && itemKind === 'SKUS' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/65">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-white/10 bg-slate-950/70 text-slate-400">
              <tr>
                <th className="w-9 px-3 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={filteredSkus.length > 0 && selectedIds.length === filteredSkus.length}
                    onChange={(e) => setSelectedIds(e.target.checked ? filteredSkus.map((x) => x.id) : [])}
                    className="h-3.5 w-3.5 accent-amber-500"
                  />
                </th>
                <th className="px-3 py-3 text-start font-medium">{t('SKU & Commodity', 'رمز الصنف والسلعة')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('Warehouse & UoM', 'المستودع والوحدة')}</th>
                <th className="px-3 py-3 text-start font-medium">{t('On Hand / Value', 'الكمية والقيمة')}</th>
                <th className="px-3 py-3 text-end font-medium">{t('Actions', 'التحكم')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {filteredSkus.map((sk) => (
                <tr key={sk.id} className={`hover:bg-white/[0.02] ${sk.archived ? 'opacity-70' : ''}`}>
                  <td className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(sk.id)}
                      onChange={() => toggleSelection(sk.id)}
                      className="h-3.5 w-3.5 accent-amber-500"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-mono font-semibold text-amber-300">{sk.skuCode}</div>
                    <div className="text-white">{isAr ? sk.nameAr : sk.nameEn}</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="font-mono">{sk.warehouseCode}</div>
                    <div className="text-[11px] text-slate-400">{sk.uom} · {sk.unitWeightKg} kg</div>
                  </td>
                  <td className="px-3 py-3 font-mono tabular-nums">
                    <div>{sk.quantityOnHand.toLocaleString()} {sk.uom}</div>
                    <div className="text-[11px] text-emerald-300">{formatMoney(sk.unitValueCents)} / unit</div>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setAmendModal({
                            entityType: 'SKU_ITEM',
                            id: sk.id,
                            titleEn: sk.nameEn,
                            titleAr: sk.nameAr,
                            rateUsd: (sk.unitValueCents / 100).toFixed(2),
                            status: sk.status,
                            qty: String(sk.quantityOnHand),
                          })
                        }
                        className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-slate-200 hover:bg-white/15"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void mutateItem('SKU_ITEM', sk.id, sk.archived ? 'RESTORE' : 'ARCHIVE')}
                        className="rounded-lg border border-white/15 bg-white/5 p-1.5 text-amber-200 hover:bg-white/15"
                      >
                        {sk.archived ? <RotateCcw className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteModal({ entityType: 'SKU_ITEM', id: sk.id, label: sk.skuCode })}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: USERS CONTROL PANEL */}
      {!loading && tab === 'USERS' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/65">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-white/10 bg-slate-950/70 text-slate-400">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t('User & Organization', 'المستخدم والمؤسسة')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('Role & Security', 'الدور والأمان')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('Account Status', 'حالة الحساب')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Manage', 'التحكم')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-white">{isAr ? u.full_name_ar : u.full_name_en}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {u.email} · {u.tenant_slug}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-mono text-amber-300">{u.role}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>{u.kyc_verified ? t('KYC Verified', 'موثّق KYC') : t('KYC Pending', 'بانتظار KYC')}</span>
                      <span>·</span>
                      <span>{u.two_factor_enabled ? t('2FA On', '2FA مفعّل') : t('2FA Off', '2FA متوقف')}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        u.accountStatus === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : u.accountStatus === 'SUSPENDED'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {u.accountStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <button
                      type="button"
                      onClick={() =>
                        setEditUserModal({
                          user: u,
                          full_name_en: u.full_name_en,
                          full_name_ar: u.full_name_ar,
                          role: String(u.role),
                          kyc_verified: u.kyc_verified,
                          two_factor_enabled: u.two_factor_enabled,
                          accountStatus: u.accountStatus,
                          reason: u.suspendedReason || '',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-xs font-medium text-amber-200 hover:bg-amber-500/20"
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {t('Govern User', 'إدارة المستخدم')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: PAYMENTS & HOLDS OVERVIEW */}
      {!loading && tab === 'PAYMENTS' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/65">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-white/10 bg-slate-950/70 text-slate-400">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t('Operation Ref', 'مرجع العملية')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Contract', 'قيمة العقد')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Paid', 'المدفوع')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Remaining', 'المتبقي')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Hold / Refund', 'التجميد / الاسترداد')}</th>
                <th className="px-4 py-3 text-start font-medium">{t('State', 'الحالة')}</th>
                <th className="px-4 py-3 text-end font-medium">{t('Controls', 'التحكم')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-200">
              {paymentSummaries.map((p) => (
                <tr key={p.operationId} className="hover:bg-white/[0.02]">
                  <td className="px-4 py-3 font-mono font-semibold text-amber-300">{p.operationRef}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums">{formatMoney(p.contractTotalCents)}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-emerald-300">{formatMoney(p.paidCents)}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums text-amber-200">{formatMoney(p.remainingBalanceCents)}</td>
                  <td className="px-4 py-3 text-end font-mono tabular-nums">
                    <div className="text-rose-300">{p.heldCents > 0 ? formatMoney(p.heldCents) : '—'}</div>
                    {p.refundedCents > 0 && (
                      <div className="text-[10px] text-sky-300">RFN: {formatMoney(p.refundedCents)}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px]">{p.paymentState}</span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaymentModalOp({ id: p.operationId, ref: p.operationRef })}
                        className="rounded-lg bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400"
                      >
                        {t('Pay / Hold / Refund', 'دفع / تجميد / استرداد')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDocModalOpId(p.operationId)}
                        className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-slate-200 hover:bg-white/10"
                      >
                        {t('Bill / Receipt', 'الفاتورة / الإيصال')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* AMEND RECORD MODAL */}
      {amendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {t(`Amend ${amendModal.entityType}`, `تعديل سجل ${amendModal.entityType}`)}
              </h3>
              <button type="button" onClick={() => setAmendModal(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="text-slate-400">{t('Name / Title (EN)', 'العنوان / الاسم (إنجليزي)')}</span>
                <input
                  value={amendModal.titleEn}
                  onChange={(e) => setAmendModal({ ...amendModal, titleEn: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
              {amendModal.entityType !== 'TRUCK' && (
                <label className="block space-y-1">
                  <span className="text-slate-400">{t('Name / Title (AR)', 'العنوان / الاسم (عربي)')}</span>
                  <input
                    dir="rtl"
                    value={amendModal.titleAr}
                    onChange={(e) => setAmendModal({ ...amendModal, titleAr: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                  />
                </label>
              )}
              {amendModal.entityType === 'SKU_ITEM' ? (
                <label className="block space-y-1">
                  <span className="text-slate-400">{t('Quantity On Hand', 'الكمية المتاحة')}</span>
                  <input
                    type="number"
                    value={amendModal.qty}
                    onChange={(e) => setAmendModal({ ...amendModal, qty: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                  />
                </label>
              ) : (
                <label className="block space-y-1">
                  <span className="text-slate-400">{t('Rate (USD)', 'السعر بالدولار USD')}</span>
                  <input
                    type="number"
                    step="0.01"
                    value={amendModal.rateUsd}
                    onChange={(e) => setAmendModal({ ...amendModal, rateUsd: e.target.value })}
                    className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 font-mono text-slate-100"
                  />
                </label>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAmendModal(null)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs text-slate-300"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  const rateCents = Math.round(Number(amendModal.rateUsd) * 100);
                  await mutateItem(amendModal.entityType, amendModal.id, 'AMEND', {
                    titleEn: amendModal.titleEn,
                    titleAr: amendModal.titleAr,
                    model: amendModal.titleEn,
                    nameEn: amendModal.titleEn,
                    nameAr: amendModal.titleAr,
                    rateCents: Number.isFinite(rateCents) && rateCents > 0 ? rateCents : undefined,
                    quantityOnHand: Number(amendModal.qty),
                  });
                  setAmendModal(null);
                }}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                {t('Save Amendment', 'حفظ التعديل')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE / SOFT-ARCHIVE CONFIRMATION MODAL */}
      {deleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-rose-500/30 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-rose-300">
              <AlertTriangle className="h-5 w-5" />
              <h3 className="text-sm font-semibold">
                {t(`Delete or Soft-Archive ${deleteModal.label}`, `حذف أو أرشفة السجل ${deleteModal.label}`)}
              </h3>
            </div>
            <p className="text-xs text-slate-300">
              {t(
                'Soft-Delete hides the record while preserving US GAAP ledger integrity and allowing one-click restore. Permanent Hard-Delete is strictly limited to Platform/Super Admins on DRAFT or CANCELLED zero-paid records.',
                'الحذف الناعم يخفي السجل مع الحفاظ على قيود US GAAP وإمكانية الاستعادة. أما الحذف النهائي فيقتصر على مشرفي المنصة للسجلات الملغاة أو المسودات التي لا تحوي دفعات مالية.'
              )}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModal(null)}
                className="rounded-xl border border-white/15 px-3 py-2 text-xs text-slate-300"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await mutateItem(deleteModal.entityType, deleteModal.id, 'SOFT_DELETE');
                  setDeleteModal(null);
                }}
                className="rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                {t('Soft-Delete (Recoverable)', 'حذف ناعم (قابل للاستعادة)')}
              </button>
              {isGlobalAdmin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await mutateItem(deleteModal.entityType, deleteModal.id, 'HARD_DELETE');
                    setDeleteModal(null);
                  }}
                  className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  {t('Permanent Hard-Delete', 'حذف نهائي')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* USER GOVERNANCE MODAL */}
      {editUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg space-y-4 rounded-2xl border border-white/15 bg-slate-900 p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {t(`User Governance: ${editUserModal.user.email}`, `حوكمة المستخدم: ${editUserModal.user.email}`)}
              </h3>
              <button type="button" onClick={() => setEditUserModal(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 text-xs sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-slate-400">{t('Full Name (EN)', 'الاسم الكامل (إنجليزي)')}</span>
                <input
                  value={editUserModal.full_name_en}
                  onChange={(e) => setEditUserModal({ ...editUserModal, full_name_en: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t('Full Name (AR)', 'الاسم الكامل (عربي)')}</span>
                <input
                  dir="rtl"
                  value={editUserModal.full_name_ar}
                  onChange={(e) => setEditUserModal({ ...editUserModal, full_name_ar: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t('RBAC Role', 'الدور الوظيفي RBAC')}</span>
                <select
                  value={editUserModal.role}
                  onChange={(e) => setEditUserModal({ ...editUserModal, role: e.target.value })}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                >
                  {['SHIPPER_ADMIN', 'CARRIER_ADMIN', 'BROKER_AGENT', 'DISPATCHER', 'ACCOUNTANT', 'DRIVER', 'PLATFORM_OPS', 'SUPER_ADMIN'].map((r) => (
                    <option key={r} value={r} className="bg-slate-950">{r}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t('Account Status', 'حالة الحساب')}</span>
                <select
                  value={editUserModal.accountStatus}
                  onChange={(e) => setEditUserModal({ ...editUserModal, accountStatus: e.target.value as GovernanceAccountStatus })}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                >
                  <option value="ACTIVE" className="bg-slate-950">ACTIVE</option>
                  <option value="SUSPENDED" className="bg-slate-950">SUSPENDED</option>
                  <option value="ARCHIVED" className="bg-slate-950">ARCHIVED</option>
                  <option value="DELETED" className="bg-slate-950">DELETED (Soft)</option>
                </select>
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={editUserModal.kyc_verified}
                  onChange={(e) => setEditUserModal({ ...editUserModal, kyc_verified: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
                <span>{t('KYC / KYB Verified', 'توثيق الهوية KYC / KYB')}</span>
              </label>
              <label className="flex items-center gap-2 text-slate-200">
                <input
                  type="checkbox"
                  checked={editUserModal.two_factor_enabled}
                  onChange={(e) => setEditUserModal({ ...editUserModal, two_factor_enabled: e.target.checked })}
                  className="h-4 w-4 accent-amber-500"
                />
                <span>{t('WhatsApp 2FA Enabled', 'تفعيل التحقق الثنائي واتساب')}</span>
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-400">{t('Audit Reason / Note', 'سبب التعديل / ملاحظة التدقيق')}</span>
                <input
                  value={editUserModal.reason}
                  onChange={(e) => setEditUserModal({ ...editUserModal, reason: e.target.value })}
                  placeholder={t('Optional compliance note...', 'ملاحظة امتثال اختيارية...')}
                  className="w-full rounded-xl border border-white/15 bg-slate-950 px-3 py-2 text-slate-100"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditUserModal(null)}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-xs text-slate-300"
              >
                {t('Cancel', 'إلغاء')}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSaveUserUpdate()}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-400"
              >
                {t('Apply Governance Update', 'تطبيق التحديث')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BRANDED DOCUMENT STUDIO MODAL */}
      {docModalOpId && (
        <BrandedDocumentStudioModal
          open={Boolean(docModalOpId)}
          operationId={docModalOpId}
          onClose={() => setDocModalOpId(null)}
        />
      )}

      {/* PAYMENT LIFECYCLE MODAL */}
      {paymentModalOp && (
        <PaymentLifecycleModal
          open={Boolean(paymentModalOp)}
          operationId={paymentModalOp.id}
          operationRef={paymentModalOp.ref}
          onClose={() => setPaymentModalOp(null)}
          onUpdated={() => {
            void loadAll();
            onRefreshParent?.();
          }}
          onOpenDocuments={(opId) => {
            setPaymentModalOp(null);
            setDocModalOpId(opId);
          }}
        />
      )}

      {/* BULK EXCEL / CSV IMPORT MODAL */}
      <ExcelImportModal
        open={importOpen}
        defaultEntity={defaultImportEntity}
        onClose={() => setImportOpen(false)}
        onCommitted={() => {
          void loadAll();
          onRefreshParent?.();
        }}
      />
    </div>
  );
}
