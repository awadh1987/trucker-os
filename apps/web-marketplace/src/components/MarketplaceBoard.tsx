'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  LayoutGrid,
  Lock,
  Map as MapIcon,
  MapPin,
  Package,
  PlusCircle,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Truck,
  X,
} from 'lucide-react';
import {
  GEO_COUNTRIES,
  HUB_CATEGORY_LABELS,
  MASTER_GEO_HUBS,
  findHubByCode,
  maskPhoneForGuest,
  normalizeEquipmentCode,
  type GccYemenCountryIso2,
  type HubCategory,
  type LogisticsHub,
  type MarketplaceNegotiation,
  type NegotiationKind,
  type ShipmentSummary,
  type TruckUnitSummary,
  type UrgencyLevel,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';
import { HubSearchCombobox } from './HubSearchCombobox';
import { EquipmentSelect } from './EquipmentSelect';
import { GlassSelect } from './GlassSelect';
import { MediaFrame } from './MediaFrame';
import { YemenGccCorridorMap } from './YemenGccCorridorMap';

type MarketTab = 'trucks' | 'loads';
type ViewMode = 'grid' | 'map';
type SortOption = 'rate_asc' | 'rate_desc' | 'weight_desc' | 'urgency_desc';

interface ModalTarget {
  kind: NegotiationKind;
  id: string;
  slug: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  suggestedRateCents: number;
}

const URGENCY_RANK: Record<string, number> = {
  CRITICAL: 3,
  URGENT: 2,
  STANDARD: 1,
};

const HUB_TYPE_FILTERS: (HubCategory | 'ALL')[] = [
  'ALL',
  'SEAPORT',
  'LAND_BORDER',
  'DRY_PORT',
  'INDUSTRIAL_CITY',
  'GOVERNORATE_CAPITAL',
  'COMMERCIAL_HUB',
];

function statusLabel(status: string, t: (en: string, ar: string) => string): string {
  switch (status) {
    case 'AVAILABLE_NOW':
      return t('Available Now', 'متاح الآن');
    case 'AVAILABLE_SOON':
      return t('Available Soon', 'متاح قريباً');
    case 'EN_ROUTE_LOADED':
      return t('En Route Loaded', 'في الطريق محمّل');
    case 'PUBLISHED':
      return t('Open for Bids', 'مفتوح للعروض');
    case 'BIDDING':
      return t('Active Bidding', 'مزايدة نشطة');
    case 'ESCROW_FUNDED':
      return t('Escrow Funded', 'الضمان مموّل');
    case 'IN_TRANSIT':
      return t('In Transit', 'في الطريق');
    default:
      return status.replace(/_/g, ' ');
  }
}

export function MarketplaceBoard() {
  const { t, locale, formatMoney, apiBase, user } = useTrucker();
  const [activeTab, setActiveTab] = useState<MarketTab>('trucks');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [equipmentFilter, setEquipmentFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | UrgencyLevel>('ALL');
  const [countryFilter, setCountryFilter] = useState<GccYemenCountryIso2 | 'ALL'>('ALL');
  const [hubCategoryFilter, setHubCategoryFilter] = useState<HubCategory | 'ALL'>('ALL');
  const [hubFilter, setHubFilter] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('rate_asc');

  const [trucks, setTrucks] = useState<TruckUnitSummary[]>([]);
  const [shipments, setShipments] = useState<ShipmentSummary[]>([]);
  const [hubs, setHubs] = useState<LogisticsHub[]>([]);
  const [negotiations, setNegotiations] = useState<MarketplaceNegotiation[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [modalTarget, setModalTarget] = useState<ModalTarget | null>(null);
  const [offeredRateUsd, setOfferedRateUsd] = useState('');
  const [daysOrTrips, setDaysOrTrips] = useState('1');
  const [proposerName, setProposerName] = useState('');
  const [proposerPhone, setProposerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [createdNegotiation, setCreatedNegotiation] = useState<MarketplaceNegotiation | null>(null);

  // Initialize tab safely from URL query (?tab=loads|trucks) without Next.js Suspense prerender pitfalls
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const tabParam = sp.get('tab');
      if (tabParam === 'loads' || tabParam === 'trucks') {
        setActiveTab(tabParam);
      }
      const viewParam = sp.get('view');
      if (viewParam === 'map' || viewParam === 'grid') {
        setViewMode(viewParam);
      }
    }
  }, []);

  // Load live marketplace overview
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${apiBase}/v2/marketplace/overview`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setTrucks(data.trucks ?? []);
        setShipments(data.shipments ?? []);
        setHubs(data.hubs ?? []);
        setNegotiations(data.negotiations ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [apiBase]);

  // Open negotiation modal with pre-filled values
  function openNegotiationModal(target: ModalTarget) {
    setModalTarget(target);
    setOfferedRateUsd(String(Math.round(target.suggestedRateCents / 100)));
    setDaysOrTrips('1');
    setProposerName(user ? (locale === 'ar' ? user.full_name_ar : user.full_name_en) : '');
    setProposerPhone(user?.phone || '');
    setNotes('');
    setModalError('');
    setCreatedNegotiation(null);
  }

  async function handleNegotiationSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!modalTarget) return;
    setModalError('');
    setSubmitting(true);
    try {
      const res = await fetch(`${apiBase}/v2/marketplace/negotiations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: modalTarget.kind,
          target_id: modalTarget.id,
          offered_rate_usd: Number(offeredRateUsd),
          days_or_trips: Number(daysOrTrips) || 1,
          proposer_name: proposerName,
          proposer_phone: proposerPhone,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setModalError(
          data?.detail ||
            t('Please enter a valid rate, name, and phone number.', 'يرجى إدخال السعر والاسم ورقم الهاتف بشكل صحيح.')
        );
      } else {
        const neg = data as MarketplaceNegotiation;
        setCreatedNegotiation(neg);
        setNegotiations((prev) => [neg, ...prev]);
        if (modalTarget.kind === 'LOAD_BID') {
          setShipments((prev) =>
            prev.map((s) =>
              s.id === modalTarget.id
                ? {
                    ...s,
                    bids: s.bids + 1,
                    status: s.status === 'PUBLISHED' ? 'BIDDING' : s.status,
                  }
                : s
            )
          );
        }
      }
    } catch {
      setModalError(
        t('Could not submit request. Check your connection and retry.', 'تعذر إرسال الطلب. تحقق من الاتصال وحاول مجدداً.')
      );
    } finally {
      setSubmitting(false);
    }
  }

  const filteredTrucks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const selectedHub = hubFilter ? findHubByCode(hubFilter) ?? hubs.find((h) => h.hub_code === hubFilter) : undefined;

    const list = trucks.filter((tr) => {
      if (
        equipmentFilter !== 'ALL' &&
        normalizeEquipmentCode(tr.type) !== normalizeEquipmentCode(equipmentFilter)
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && tr.status !== statusFilter) return false;
      if (countryFilter !== 'ALL') {
        const isYemen = tr.latitude < 19.2 && tr.longitude < 54.5;
        if (countryFilter === 'YE' && !isYemen) return false;
        if (countryFilter !== 'YE' && isYemen && !tr.gcc_cross_border_approved) return false;
      }
      if (selectedHub) {
        const cityMatch =
          (tr.city_en || '').toLowerCase().includes(selectedHub.name_en.toLowerCase().split(' ')[0]) ||
          (tr.city_en || '').toLowerCase().includes(selectedHub.governorate_or_region_en.toLowerCase().split(' ')[0]) ||
          (tr.corridorLabelEn || '').toLowerCase().includes(selectedHub.name_en.toLowerCase().split(' ')[0]);
        if (!cityMatch) return false;
      }
      if (q) {
        const hay = [
          tr.plate,
          tr.model,
          tr.type,
          tr.city_en,
          tr.city_ar,
          tr.corridorLabelEn,
          tr.corridorLabelAr,
          tr.carrier_name_en,
          tr.carrier_name_ar,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rate_asc') return a.rate - b.rate;
      if (sortBy === 'rate_desc') return b.rate - a.rate;
      if (sortBy === 'weight_desc') return (b.payloadKg ?? 0) - (a.payloadKg ?? 0);
      return (a.status === 'AVAILABLE_NOW' ? 0 : 1) - (b.status === 'AVAILABLE_NOW' ? 0 : 1);
    });
  }, [trucks, hubs, searchQuery, equipmentFilter, statusFilter, countryFilter, hubFilter, sortBy]);

  const filteredShipments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = shipments.filter((sh) => {
      const originHub = findHubByCode(sh.originHubCode);
      const destHub = findHubByCode(sh.destinationHubCode);
      if (equipmentFilter !== 'ALL' && sh.requiredTruckType !== equipmentFilter) return false;
      if (urgencyFilter !== 'ALL' && (sh.urgency || 'STANDARD') !== urgencyFilter) return false;
      if (
        countryFilter !== 'ALL' &&
        originHub?.country_iso2 !== countryFilter &&
        destHub?.country_iso2 !== countryFilter
      ) {
        return false;
      }
      if (
        hubCategoryFilter !== 'ALL' &&
        originHub?.hub_category !== hubCategoryFilter &&
        destHub?.hub_category !== hubCategoryFilter
      ) {
        return false;
      }
      if (
        hubFilter &&
        sh.originHubCode !== hubFilter &&
        sh.destinationHubCode !== hubFilter
      ) {
        return false;
      }
      if (q) {
        const hay = [
          sh.ref,
          sh.titleEn,
          sh.titleAr,
          sh.route,
          sh.routeAr,
          sh.commodityCategory,
          sh.requiredTruckType,
          sh.shipperNameEn,
          sh.shipperNameAr,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rate_asc') return a.rate - b.rate;
      if (sortBy === 'rate_desc') return b.rate - a.rate;
      if (sortBy === 'weight_desc') return (b.cargoWeightKg ?? 0) - (a.cargoWeightKg ?? 0);
      return (
        (URGENCY_RANK[b.urgency || 'STANDARD'] ?? 1) -
          (URGENCY_RANK[a.urgency || 'STANDARD'] ?? 1) || b.bids - a.bids
      );
    });
  }, [shipments, searchQuery, equipmentFilter, urgencyFilter, countryFilter, hubCategoryFilter, hubFilter, sortBy]);

  function resetFilters() {
    setSearchQuery('');
    setEquipmentFilter('ALL');
    setStatusFilter('ALL');
    setUrgencyFilter('ALL');
    setCountryFilter('ALL');
    setHubCategoryFilter('ALL');
    setHubFilter('');
    setSortBy('rate_asc');
  }

  const offeredUsdNum = Number(offeredRateUsd);
  const previewCents =
    Number.isFinite(offeredUsdNum) && offeredUsdNum > 0 ? Math.round(offeredUsdNum * 100) : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Page Header & Direct Action Strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-amber-500">
            {t('LIVE YEMEN & GCC FREIGHT EXCHANGE', 'سوق الشحن الحي — اليمن والخليج')}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {t('Public Marketplace — Available Trucks & Open Loads', 'السوق العام — الشاحنات المتاحة والشحنات المفتوحة')}
          </h1>
          <p className="text-sm theme-muted">
            {t(
              'Filter verified capacity and escrow-backed freight loads across all corridors. Inspect any listing via its dedicated slug or initiate a rental tender / bid immediately.',
              'صفِّ الشاحنات المعتمدة والشحنات المضمونة عبر جميع الممرات. استعرض التفاصيل الكاملة عبر رابطها الخاص أو قدّم طلب استئجار أو عرض سعر فوراً.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/truck-portal"
            className="px-4 py-2.5 rounded-xl border theme-surface text-xs font-bold whitespace-nowrap flex items-center gap-1.5 hover:border-amber-500/60 transition-colors"
          >
            <PlusCircle className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>{t('List a Truck', 'أضف شاحنة')}</span>
          </Link>
          <Link
            href="/shipper-portal"
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <PlusCircle className="w-4 h-4 shrink-0" />
            <span>{t('Post a Load', 'انشر شحنة')}</span>
          </Link>
        </div>
      </section>

      {/* Tabs + View Switcher + Filter Toolbar */}
      <section className="lightable-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Primary Marketplace Tabs */}
          <div className="inline-flex p-1 rounded-xl border theme-surface gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('trucks')}
              className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'trucks'
                  ? 'bg-amber-500 text-slate-950'
                  : 'theme-muted hover:text-[var(--text-primary)]'
              }`}
            >
              <Truck className="w-4 h-4 shrink-0" />
              <span>{t('Available Trucks', 'الشاحنات المتاحة')}</span>
              <span className="font-mono text-[11px] opacity-80">({filteredTrucks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('loads')}
              className={`px-4 py-2 rounded-lg text-xs font-bold whitespace-nowrap flex items-center gap-2 cursor-pointer transition-colors ${
                activeTab === 'loads'
                  ? 'bg-amber-500 text-slate-950'
                  : 'theme-muted hover:text-[var(--text-primary)]'
              }`}
            >
              <Package className="w-4 h-4 shrink-0" />
              <span>{t('Open Freight Loads', 'الشحنات المفتوحة')}</span>
              <span className="font-mono text-[11px] opacity-80">({filteredShipments.length})</span>
            </button>
          </div>

          {/* Grid vs Map View Toggle */}
          <div className="flex items-center gap-2">
            <div className="inline-flex p-1 rounded-xl border theme-surface gap-1">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-app)]'
                    : 'theme-muted'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>{t('Cards View', 'عرض البطاقات')}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === 'map'
                    ? 'bg-[var(--text-primary)] text-[var(--bg-app)]'
                    : 'theme-muted'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>{t('Corridor Map', 'خريطة الممرات')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Rich Filters Row */}
        <div className="relative z-30 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="min-w-0 lg:col-span-4 relative">
            <Search className="w-4 h-4 theme-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'trucks'
                  ? t('Search plate, truck model, city, corridor...', 'ابحث باللوحة، الطراز، المدينة، الممر...')
                  : t('Search load ref, cargo, origin, destination...', 'ابحث برقم الشحنة، البضاعة، المسار...')
              }
              className="theme-input w-full rounded-xl ps-10 pe-3 py-2 text-xs"
            />
          </div>

          <div className="min-w-0 lg:col-span-2">
            <EquipmentSelect
              value={equipmentFilter}
              onChange={(code) => setEquipmentFilter(code)}
              locale={locale}
              includeAllOption
              compact
            />
          </div>

          <div className="min-w-0 lg:col-span-2">
            {activeTab === 'trucks' ? (
              <GlassSelect
                ariaLabel={t('Availability filter', 'تصفية الجاهزية')}
                value={statusFilter}
                onChange={(val) => setStatusFilter(val)}
                compact
                options={[
                  { value: 'ALL', label: t('All Statuses', 'جميع الحالات') },
                  { value: 'AVAILABLE_NOW', label: t('Available Now', 'متاح الآن') },
                  { value: 'AVAILABLE_SOON', label: t('Available Soon', 'متاح قريباً') },
                  { value: 'EN_ROUTE_LOADED', label: t('En Route Loaded', 'في الطريق محمّل') },
                ]}
              />
            ) : (
              <GlassSelect
                ariaLabel={t('Urgency filter', 'تصفية الأولوية')}
                value={urgencyFilter}
                onChange={(val) => setUrgencyFilter(val as 'ALL' | UrgencyLevel)}
                compact
                options={[
                  { value: 'ALL', label: t('All Urgencies', 'جميع الأولويات') },
                  { value: 'CRITICAL', label: t('Critical Priority', 'طارئ جداً') },
                  { value: 'URGENT', label: t('Urgent Dispatch', 'عاجل') },
                  { value: 'STANDARD', label: t('Standard Schedule', 'جدول عادي') },
                ]}
              />
            )}
          </div>

          <div className="min-w-0 lg:col-span-2">
            <GlassSelect
              ariaLabel={t('Country filter', 'تصفية الدولة')}
              value={countryFilter}
              onChange={(val) => setCountryFilter(val as GccYemenCountryIso2 | 'ALL')}
              compact
              options={[
                { value: 'ALL', label: t('All Countries (YE + GCC)', 'كل الدول (اليمن والخليج)') },
                ...GEO_COUNTRIES.map((c) => ({
                  value: c.iso2,
                  label: locale === 'ar' ? `${c.nameAr} (${c.iso2})` : `${c.nameEn} (${c.iso2})`,
                })),
              ]}
            />
          </div>

          <div className="min-w-0 lg:col-span-2">
            <GlassSelect
              ariaLabel={t('Hub type filter', 'تصفية نوع المحور')}
              value={hubCategoryFilter}
              onChange={(val) => setHubCategoryFilter(val as HubCategory | 'ALL')}
              compact
              align="end"
              options={HUB_TYPE_FILTERS.map((cat) => ({
                value: cat,
                label:
                  cat === 'ALL'
                    ? t('All Hub Types', 'كل أنواع المحاور')
                    : locale === 'ar'
                      ? HUB_CATEGORY_LABELS[cat].ar
                      : HUB_CATEGORY_LABELS[cat].en,
              }))}
            />
          </div>

          <div className="min-w-0 lg:col-span-4">
            <HubSearchCombobox
              value={hubFilter}
              onChange={(code) => setHubFilter(code)}
              locale={locale}
              allowEmpty
              emptyLabelEn={`All ${MASTER_GEO_HUBS.length} Yemen & GCC Hubs`}
              emptyLabelAr={`جميع محاور اليمن والخليج (${MASTER_GEO_HUBS.length})`}
              countryFilter={countryFilter}
              categoryFilter={hubCategoryFilter}
              compact
            />
          </div>

          <div className="min-w-0 lg:col-span-4">
            <GlassSelect
              ariaLabel={t('Sort results', 'ترتيب النتائج')}
              value={sortBy}
              onChange={(val) => setSortBy(val as SortOption)}
              compact
              options={[
                { value: 'rate_asc', label: t('Rate: Low → High', 'السعر: الأقل ← الأعلى') },
                { value: 'rate_desc', label: t('Rate: High → Low', 'السعر: الأعلى ← الأقل') },
                { value: 'weight_desc', label: t('Heaviest Capacity', 'الأعلى حمولة') },
                {
                  value: 'urgency_desc',
                  label:
                    activeTab === 'trucks'
                      ? t('Available First', 'المتاح الآن أولاً')
                      : t('Urgency & Most Bids', 'الأولوية والأكثر عروضاً'),
                },
              ]}
            />
          </div>
        </div>
      </section>

      {/* Main Listings Area: Cards View OR Map Split View */}
      {loading ? (
        <div className="lightable-card rounded-2xl p-10 text-center text-sm theme-muted">
          {t('Loading live Yemen & GCC marketplace inventory...', 'جاري تحميل بيانات السوق الحية لممرات اليمن والخليج...')}
        </div>
      ) : (
        <div
          className={
            viewMode === 'map'
              ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
              : 'space-y-6'
          }
        >
          {/* Smart-Zoom Interactive Corridor Map Panel when Map View is Active */}
          {viewMode === 'map' && (
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-2">
              <YemenGccCorridorMap
                originHub={hubFilter ? findHubByCode(hubFilter) : null}
                selectedHubCode={hubFilter || undefined}
                trucks={filteredTrucks}
                compact
                onSelectHub={(hub) =>
                  setHubFilter((prev) => (prev === hub.hub_code ? '' : hub.hub_code))
                }
              />
              {hubFilter && (
                <div className="flex items-center justify-between px-2 text-xs theme-muted">
                  <span>
                    {t('Filtered by hub:', 'تصفية حسب المحور:')}{' '}
                    <span className="font-mono font-bold text-amber-500">{hubFilter}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setHubFilter('')}
                    className="text-amber-500 hover:underline font-semibold cursor-pointer"
                  >
                    {t('Clear Hub Filter', 'إزالة تصفية المحور')}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Listings Grid */}
          <div className={viewMode === 'map' ? 'lg:col-span-7' : ''}>
            {activeTab === 'trucks' ? (
              filteredTrucks.length === 0 ? (
                <div className="lightable-card rounded-2xl p-10 text-center space-y-3">
                  <SlidersHorizontal className="w-6 h-6 theme-muted mx-auto" />
                  <p className="text-sm font-semibold">
                    {t('No trucks matched your active filters.', 'لا توجد شاحنات مطابقة لخيارات التصفية الحالية.')}
                  </p>
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                  >
                    {t('Reset All Filters', 'إعادة ضبط جميع الفلاتر')}
                  </button>
                </div>
              ) : (
                <div
                  className={
                    viewMode === 'map'
                      ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                      : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                  }
                >
                  {filteredTrucks.map((truck) => {
                    const isFocused = Boolean(hubFilter);
                    return (
                      <article
                        key={truck.id}
                        className={`lightable-card rounded-2xl overflow-hidden flex flex-col justify-between group transition-colors ${
                          isFocused ? 'border-amber-500 ring-1 ring-amber-500/40' : ''
                        }`}
                      >
                        <div>
                          <MediaFrame
                            src={truck.imageUrl || '/images/hero_yemen_gcc_corridor.jpg'}
                            alt={`${truck.model} (${truck.plate})`}
                            aspectClassName="aspect-[16/10]"
                            fallbackTitle={truck.model}
                            fallbackSubtitle={truck.plate}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono font-bold text-amber-300" dir="ltr">
                                {truck.plate}
                              </span>
                              <span
                                className={
                                  truck.status === 'AVAILABLE_NOW'
                                    ? 'font-bold text-emerald-300'
                                    : 'font-semibold text-sky-300'
                                }
                              >
                                {statusLabel(truck.status, t)}
                              </span>
                            </div>
                          </MediaFrame>

                          <div className="p-5 space-y-3">
                            <div>
                              <h2 className="text-base font-extrabold leading-snug">
                                <Link href={`/${truck.slug}`} className="hover:text-amber-500 transition-colors">
                                  {truck.model}
                                </Link>
                              </h2>
                              <div className="text-xs theme-muted mt-1">
                                {truck.type.replace(/_/g, ' ')} ·{' '}
                                {truck.payloadKg
                                  ? `${(truck.payloadKg / 1000).toFixed(0)}T`
                                  : '30T'}{' '}
                                {truck.gcc_cross_border_approved
                                  ? `· ${t('GCC Approved', 'معتمد للخليج')}`
                                  : ''}
                              </div>
                            </div>

                            <div className="text-xs theme-muted flex items-start gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                              <span>
                                {t(
                                  truck.corridorLabelEn || truck.city_en || 'Yemen Corridor',
                                  truck.corridorLabelAr || truck.city_ar || 'ممر اليمن'
                                )}
                              </span>
                            </div>

                            <div className="text-xs theme-muted">
                              {t('Carrier:', 'الناقل:')}{' '}
                              {truck.carrier_slug ? (
                                <Link
                                  href={`/${truck.carrier_slug}`}
                                  className="font-semibold text-[var(--text-primary)] hover:text-amber-500"
                                >
                                  {t(
                                    truck.carrier_name_en || truck.carrier_slug,
                                    truck.carrier_name_ar || truck.carrier_slug
                                  )}
                                </Link>
                              ) : (
                                <span>{t('Verified Fleet', 'أسطول معتمد')}</span>
                              )}
                            </div>

                            {/* Guest PII protection strip */}
                            {!user && (
                              <div className="text-[11px] theme-muted flex items-center gap-1.5 pt-1">
                                <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                                <span>
                                  {t('Driver contact masked:', 'هاتف السائق محجوب:')}{' '}
                                  <span className="font-mono" dir="ltr">
                                    {maskPhoneForGuest('+967770412990')}
                                  </span>
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="px-5 pb-5 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                          <div className="flex items-end justify-between gap-2">
                            <div>
                              <div className="text-[11px] theme-muted">
                                {t('Daily Charter Rate', 'الأجر اليومي المتوقع')}
                              </div>
                              <div className="text-lg font-extrabold font-mono text-amber-500">
                                {formatMoney(truck.rate)}
                              </div>
                            </div>
                            <Link
                              href={`/${truck.slug}`}
                              className="text-xs font-semibold theme-muted hover:text-amber-500 whitespace-nowrap"
                            >
                              {t('Inspect Details →', 'التفاصيل ←')}
                            </Link>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openNegotiationModal({
                                  kind: 'TRUCK_RENTAL',
                                  id: truck.id,
                                  slug: truck.slug,
                                  titleEn: `${truck.model} (${truck.plate})`,
                                  titleAr: `${truck.model} (${truck.plate})`,
                                  subtitleEn: truck.corridorLabelEn || truck.city_en || 'Yemen Corridor',
                                  subtitleAr: truck.corridorLabelAr || truck.city_ar || 'ممر اليمن',
                                  suggestedRateCents: truck.rate,
                                })
                              }
                              className="flex-1 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs whitespace-nowrap cursor-pointer transition-colors"
                            >
                              {t('Rent / Tender Truck', 'استئجار / طلب الشاحنة')}
                            </button>
                            {!user && (
                              <Link
                                href="/login"
                                className="px-3 py-2.5 rounded-xl border theme-surface text-xs font-bold whitespace-nowrap hover:border-amber-500/60 transition-colors"
                              >
                                {t('Register to Unlock', 'سجّل لفتح البيانات')}
                              </Link>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : filteredShipments.length === 0 ? (
              <div className="lightable-card rounded-2xl p-10 text-center space-y-3">
                <SlidersHorizontal className="w-6 h-6 theme-muted mx-auto" />
                <p className="text-sm font-semibold">
                  {t('No open shipments matched your filters.', 'لا توجد شحنات مفتوحة مطابقة لخيارات التصفية.')}
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  {t('Reset All Filters', 'إعادة ضبط الفلاتر')}
                </button>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'map'
                    ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                    : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                }
              >
                {filteredShipments.map((sh) => (
                  <article
                    key={sh.id}
                    className="lightable-card rounded-2xl overflow-hidden flex flex-col justify-between group"
                  >
                    <div>
                      <MediaFrame
                        src={sh.imageUrl || '/images/media_aden_port_terminal.jpg'}
                        alt={t(sh.titleEn, sh.titleAr)}
                        aspectClassName="aspect-[16/10]"
                        fallbackTitle={t(sh.titleEn, sh.titleAr)}
                        fallbackSubtitle={sh.ref}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono font-bold text-amber-300" dir="ltr">
                            {sh.ref}
                          </span>
                          <span
                            className={
                              sh.urgency === 'CRITICAL'
                                ? 'font-bold text-rose-300'
                                : sh.urgency === 'URGENT'
                                  ? 'font-bold text-amber-300'
                                  : 'font-semibold text-slate-200'
                            }
                          >
                            {sh.urgency || 'STANDARD'} · {statusLabel(sh.status, t)}
                          </span>
                        </div>
                      </MediaFrame>

                      <div className="p-5 space-y-3">
                        <div>
                          <h2 className="text-base font-extrabold leading-snug">
                            <Link href={`/${sh.slug}`} className="hover:text-amber-500 transition-colors">
                              {t(sh.titleEn, sh.titleAr)}
                            </Link>
                          </h2>
                          <div className="text-xs theme-muted mt-1">
                            {t(sh.route, sh.routeAr || sh.route)}
                          </div>
                        </div>

                        <div className="text-xs theme-muted">
                          {(sh.requiredTruckType || 'FLATBED_12M').replace(/_/g, ' ')} ·{' '}
                          {sh.cargoWeightKg
                            ? `${(sh.cargoWeightKg / 1000).toFixed(1)} ${t('Tons', 'طن')}`
                            : `24 ${t('Tons', 'طن')}`}{' '}
                          {sh.distanceKm ? `· ${sh.distanceKm} km` : ''}
                        </div>

                        <div className="text-xs theme-muted flex items-center justify-between gap-2">
                          <span>
                            {t(
                              sh.pickupWindowEn || 'Immediate loading',
                              sh.pickupWindowAr || 'تحميل فوري'
                            )}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {sh.bids} {t('bids', 'عروض')}
                          </span>
                        </div>

                        {!user && (
                          <div className="text-[11px] theme-muted flex items-center gap-1.5 pt-1">
                            <Lock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                            <span>
                              {t('Shipper phone masked until verified booking', 'هاتف الشاحن محجوب حتى توثيق الحجز')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 border-t border-[var(--border-subtle)] space-y-3">
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <div className="text-[11px] theme-muted">
                            {t('Escrow Target Budget', 'الميزانية المضمونة')}
                          </div>
                          <div className="text-lg font-extrabold font-mono text-amber-500">
                            {formatMoney(sh.rate)}
                          </div>
                        </div>
                        <Link
                          href={`/${sh.slug}`}
                          className="text-xs font-semibold theme-muted hover:text-amber-500 whitespace-nowrap"
                        >
                          {t('Inspect Details →', 'التفاصيل ←')}
                        </Link>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            openNegotiationModal({
                              kind: 'LOAD_BID',
                              id: sh.id,
                              slug: sh.slug,
                              titleEn: `${sh.ref} — ${sh.titleEn}`,
                              titleAr: `${sh.ref} — ${sh.titleAr}`,
                              subtitleEn: sh.route,
                              subtitleAr: sh.routeAr || sh.route,
                              suggestedRateCents: sh.rate,
                            })
                          }
                          className="flex-1 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs whitespace-nowrap cursor-pointer transition-colors"
                        >
                          {t('Bid / Book Load', 'تقديم عرض / حجز الشحنة')}
                        </button>
                        {!user && (
                          <Link
                            href="/login"
                            className="px-3 py-2.5 rounded-xl border theme-surface text-xs font-bold whitespace-nowrap hover:border-amber-500/60 transition-colors"
                          >
                            {t('Register to Unlock', 'سجّل لفتح البيانات')}
                          </Link>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Active Negotiations & Bookings Queue */}
      <section className="lightable-card rounded-3xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-amber-500 flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 shrink-0" />
              <span>{t('LIVE NEGOTIATION & BOOKING QUEUE', 'سجل التفاوض والعروض والحجوزات الحية')}</span>
            </div>
            <h2 className="text-xl font-extrabold">
              {t('Recent Rental Tenders & Carrier Bids', 'أحدث طلبات استئجار الشاحنات وعروض الناقلين')}
            </h2>
          </div>
          <span className="text-xs font-mono theme-muted">
            {negotiations.length} {t('active records', 'سجلات نشطة')}
          </span>
        </div>

        {negotiations.length === 0 ? (
          <p className="text-xs theme-muted">
            {t(
              'No negotiations submitted yet. Click "Rent / Tender Truck" or "Bid / Book Load" on any listing above.',
              'لا توجد عروض مسجلة بعد. انقر على "استئجار الشاحنة" أو "تقديم عرض" في أي بطاقة أعلاه.'
            )}
          </p>
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {negotiations.slice(0, 6).map((neg) => (
              <div
                key={neg.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-amber-500">{neg.referenceCode}</span>
                    <span>·</span>
                    <span className="font-semibold">
                      {neg.kind === 'TRUCK_RENTAL'
                        ? t('Truck Rental Tender', 'طلب استئجار شاحنة')
                        : t('Freight Load Bid', 'عرض سعر شحنة')}
                    </span>
                    <span>·</span>
                    <span className="text-emerald-500 font-semibold">{neg.status}</span>
                  </div>
                  <div className="font-bold text-sm">
                    <Link href={`/${neg.targetSlug}`} className="hover:text-amber-500 transition-colors">
                      {t(neg.targetLabelEn, neg.targetLabelAr)}
                    </Link>
                  </div>
                  <div className="theme-muted">
                    {neg.proposerName} · {user ? neg.proposerPhone : maskPhoneForGuest(neg.proposerPhone)}
                    {neg.notes ? ` · ${neg.notes}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-end">
                    <div className="font-mono font-extrabold text-sm text-amber-500">
                      {formatMoney(neg.offeredRateCents)}
                    </div>
                    <div className="text-[11px] theme-muted">
                      {neg.daysOrTrips}{' '}
                      {neg.kind === 'TRUCK_RENTAL' ? t('days', 'أيام') : t('trip(s)', 'رحلة')}
                    </div>
                  </div>
                  <Link
                    href={`/${neg.targetSlug}/escrow`}
                    className="px-3 py-2 rounded-xl border theme-surface font-bold hover:border-amber-500/60 whitespace-nowrap inline-flex items-center gap-1 transition-colors"
                  >
                    <span>{t('Escrow', 'الضمان')}</span>
                    <ArrowRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Tender / Bid Modal */}
      {modalTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="soft-drawer soft-scroll w-full max-w-lg rounded-3xl border p-6 space-y-5 max-h-[92vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-amber-500">
                  {modalTarget.kind === 'TRUCK_RENTAL'
                    ? t('DIRECT TRUCK RENTAL TENDER', 'طلب استئجار شاحنة مباشر')
                    : t('ESCROW-BACKED LOAD BID / BOOKING', 'تقديم عرض سعر / حجز شحنة بالضمان')}
                </div>
                <h3 className="text-lg font-extrabold leading-snug">
                  {t(modalTarget.titleEn, modalTarget.titleAr)}
                </h3>
                <p className="text-xs theme-muted">
                  {t(modalTarget.subtitleEn, modalTarget.subtitleAr)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTarget(null)}
                aria-label={t('Close modal', 'إغلاق النافذة')}
                className="p-2 rounded-xl border theme-surface theme-muted hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdNegotiation ? (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-4">
                <div className="flex items-center gap-2 text-emerald-500 font-extrabold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>
                    {modalTarget.kind === 'TRUCK_RENTAL'
                      ? t('Truck Rental Tender Submitted', 'تم إرسال طلب استئجار الشاحنة بنجاح')
                      : t('Freight Bid Submitted to Escrow Queue', 'تم إرسال عرض السعر إلى طابور الترسية')}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl border theme-surface">
                    <div className="theme-muted">{t('Negotiation Ref', 'مرجع التفاوض')}</div>
                    <div className="font-mono font-bold text-amber-500 mt-0.5">
                      {createdNegotiation.referenceCode}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border theme-surface">
                    <div className="theme-muted">{t('Offered Rate', 'السعر المقترح')}</div>
                    <div className="font-mono font-bold mt-0.5">
                      {formatMoney(createdNegotiation.offeredRateCents)}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Link
                    href={`/${createdNegotiation.targetSlug}/escrow`}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs whitespace-nowrap transition-colors"
                  >
                    {t('Open Escrow & Settlement View', 'فتح صفحة الضمان والتسوية')}
                  </Link>
                  <button
                    type="button"
                    onClick={() => setModalTarget(null)}
                    className="px-4 py-2.5 rounded-xl border theme-surface text-xs font-bold cursor-pointer"
                  >
                    {t('Return to Marketplace', 'العودة إلى السوق')}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleNegotiationSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Proposed Rate (USD Base) *', 'السعر المقترح (بالدولار) *')}
                    </label>
                    <input
                      type="number"
                      min={50}
                      step={10}
                      required
                      value={offeredRateUsd}
                      onChange={(e) => setOfferedRateUsd(e.target.value)}
                      dir="ltr"
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                    />
                    {previewCents > 0 && (
                      <div className="text-[11px] font-mono text-amber-500">
                        ≈ {formatMoney(previewCents)}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {modalTarget.kind === 'TRUCK_RENTAL'
                        ? t('Rental Duration (Days)', 'مدة الاستئجار (بالأيام)')
                        : t('Trips / Truck Units', 'عدد الرحلات / الشاحنات')}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      required
                      value={daysOrTrips}
                      onChange={(e) => setDaysOrTrips(e.target.value)}
                      dir="ltr"
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Your Name / Company *', 'الاسم أو اسم الشركة *')}
                    </label>
                    <input
                      type="text"
                      required
                      value={proposerName}
                      onChange={(e) => setProposerName(e.target.value)}
                      placeholder={t('e.g. Al-Qalam Trading Co.', 'مثال: شركة القلم التجارية')}
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold block">
                      {t('Phone / WhatsApp *', 'رقم الهاتف / واتساب *')}
                    </label>
                    <input
                      type="tel"
                      required
                      value={proposerPhone}
                      onChange={(e) => setProposerPhone(e.target.value)}
                      placeholder="+967 770 000 000"
                      dir="ltr"
                      className="theme-input w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold block">
                    {t('Operational Notes (Pickup Gate, Customs, Fuel Advance)', 'ملاحظات تشغيلية (بوابة التحميل، الجمارك، سلفة الوقود)')}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t(
                      'e.g. Ready to load tomorrow 07:00 AM at Aden Free Zone Gate 3',
                      'مثال: جاهز للتحميل غداً الساعة 7 صباحاً من المنطقة الحرة عدن'
                    )}
                    className="theme-input w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                </div>

                <div className="p-3 rounded-xl border theme-surface text-[11px] theme-muted flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    {t(
                      'Protected by Trucker OS US GAAP Escrow. 40% fuel advance cap & 5% platform fee apply upon mutual acceptance.',
                      'محمي بنظام الضمان المالي US GAAP في Trucker OS مع سقف سلفة وقود 40% وعمولة 5% عند القبول المتبادل.'
                    )}
                  </span>
                </div>

                {modalError && <div className="text-xs font-semibold text-rose-500">{modalError}</div>}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalTarget(null)}
                    className="px-4 py-2.5 rounded-xl border theme-surface text-xs font-bold cursor-pointer"
                  >
                    {t('Cancel', 'إلغاء')}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
                  >
                    {submitting
                      ? t('Submitting...', 'جاري الإرسال...')
                      : modalTarget.kind === 'TRUCK_RENTAL'
                        ? t('Send Rental Tender', 'إرسال طلب الاستئجار')
                        : t('Submit Freight Bid', 'إرسال عرض السعر')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
