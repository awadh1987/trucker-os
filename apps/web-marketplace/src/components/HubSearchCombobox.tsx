'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  GEO_COUNTRIES,
  HUB_CATEGORY_LABELS,
  MASTER_GEO_HUBS,
  findHubByCode,
  searchGeoHubs,
  type GccYemenCountryIso2,
  type HubCategory,
  type LocaleCode,
  type LogisticsHub,
} from '@trucker-os/shared-contracts';
import { Check, ChevronDown, MapPin, RotateCcw, Search, X } from 'lucide-react';

interface HubSearchComboboxProps {
  value: string;
  onChange: (hubCode: string, hub?: LogisticsHub) => void;
  locale: LocaleCode;
  label?: string;
  placeholderEn?: string;
  placeholderAr?: string;
  allowEmpty?: boolean;
  emptyLabelEn?: string;
  emptyLabelAr?: string;
  countryFilter?: GccYemenCountryIso2 | 'ALL';
  categoryFilter?: HubCategory | 'ALL';
  compact?: boolean;
  id?: string;
}

export function HubSearchCombobox({
  value,
  onChange,
  locale,
  label,
  placeholderEn = `Search ${MASTER_GEO_HUBS.length} Yemen & GCC hubs...`,
  placeholderAr = `ابحث بين ${MASTER_GEO_HUBS.length} محور في اليمن والخليج...`,
  allowEmpty = false,
  emptyLabelEn = 'Any Hub / Optional',
  emptyLabelAr = 'كل المحاور / اختياري',
  countryFilter = 'ALL',
  categoryFilter = 'ALL',
  compact = false,
  id,
}: HubSearchComboboxProps) {
  const isAr = locale === 'ar';
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeCountry, setActiveCountry] = useState<GccYemenCountryIso2 | 'ALL'>(countryFilter);
  const [highlightIdx, setHighlightIdx] = useState(0);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveCountry(countryFilter);
  }, [countryFilter]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener('mousedown', handleOutside);
      const timer = setTimeout(() => inputRef.current?.focus(), 15);
      return () => {
        document.removeEventListener('mousedown', handleOutside);
        clearTimeout(timer);
      };
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const selectedHub = useMemo(() => findHubByCode(value), [value]);

  const filteredHubs = useMemo(() => {
    return searchGeoHubs(query, {
      country: activeCountry,
      category: categoryFilter,
    });
  }, [query, activeCountry, categoryFilter]);

  const grouped = useMemo(() => {
    const borders: LogisticsHub[] = [];
    const yemen: LogisticsHub[] = [];
    const gcc: LogisticsHub[] = [];

    for (const h of filteredHubs) {
      if (h.hub_category === 'LAND_BORDER') {
        borders.push(h);
      } else if (h.country_iso2 === 'YE') {
        yemen.push(h);
      } else {
        gcc.push(h);
      }
    }

    const sections: { key: string; titleEn: string; titleAr: string; items: LogisticsHub[] }[] = [];
    if (yemen.length > 0) {
      sections.push({
        key: 'yemen',
        titleEn: `Yemen Governorates & Ports (${yemen.length})`,
        titleAr: `محافظات وموانئ اليمن (${yemen.length})`,
        items: yemen,
      });
    }
    if (borders.length > 0) {
      sections.push({
        key: 'borders',
        titleEn: `Land Border Crossings (${borders.length})`,
        titleAr: `المنافذ البرية والحدود (${borders.length})`,
        items: borders,
      });
    }
    if (gcc.length > 0) {
      sections.push({
        key: 'gcc',
        titleEn: `GCC Countries & Cities (${gcc.length})`,
        titleAr: `دول ومدن الخليج العربي (${gcc.length})`,
        items: gcc,
      });
    }
    return sections;
  }, [filteredHubs]);

  const flatOrdered = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);
  const hasFilters = Boolean(query.trim()) || (countryFilter === 'ALL' && activeCountry !== 'ALL');

  useEffect(() => {
    setHighlightIdx(0);
  }, [query, activeCountry, open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const item = listRef.current.querySelector(`[data-hub-idx="${highlightIdx}"]`);
    if (item && typeof (item as HTMLElement).scrollIntoView === 'function') {
      (item as HTMLElement).scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIdx, open]);

  function handleSelect(hub?: LogisticsHub) {
    if (!hub) {
      onChange('', undefined);
    } else {
      onChange(hub.hub_code, hub);
    }
    setOpen(false);
    setQuery('');
  }

  function handleResetFilters() {
    setQuery('');
    setActiveCountry(countryFilter);
    inputRef.current?.focus();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((idx) => Math.min(Math.max(0, flatOrdered.length - 1), idx + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((idx) => Math.max(0, idx - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = flatOrdered[highlightIdx];
      if (target) handleSelect(target);
    }
  }

  const countryButtons: { code: GccYemenCountryIso2 | 'ALL'; label: string }[] = [
    { code: 'ALL', label: isAr ? 'الكل' : 'All' },
    ...GEO_COUNTRIES.map((c) => ({
      code: c.iso2,
      label: c.iso2,
    })),
  ];

  return (
    <div ref={containerRef} className={`relative w-full min-w-0 ${open ? 'z-[80]' : 'z-10'}`}>
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <div className="relative flex min-w-0 items-center">
        <button
          id={id}
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-haspopup="listbox"
          className={`theme-input flex w-full min-w-0 items-center justify-between gap-2 rounded-xl text-start cursor-pointer hover:border-amber-500/60 focus:border-amber-500 focus:outline-none ${
            compact ? 'px-3 py-2 text-xs' : 'px-3.5 py-2.5 text-sm'
          }`}
        >
          <span className="flex min-w-0 items-center gap-2">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-500" />
            {selectedHub ? (
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {isAr ? selectedHub.name_ar : selectedHub.name_en}
                </span>
                {!compact && (
                  <span className="truncate text-[11px] text-[var(--text-secondary)]">
                    <span className="font-mono text-amber-500">{selectedHub.hub_code}</span>
                    {' · '}
                    {isAr ? selectedHub.governorate_or_region_ar : selectedHub.governorate_or_region_en}
                    {' · '}
                    {isAr
                      ? HUB_CATEGORY_LABELS[selectedHub.hub_category].ar
                      : HUB_CATEGORY_LABELS[selectedHub.hub_category].en}
                  </span>
                )}
              </span>
            ) : (
              <span className="truncate text-[var(--text-secondary)]">
                {allowEmpty ? (isAr ? emptyLabelAr : emptyLabelEn) : isAr ? placeholderAr : placeholderEn}
              </span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            {allowEmpty && selectedHub && (
              <span
                role="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelect(undefined);
                }}
                aria-label={isAr ? 'مسح الاختيار' : 'Clear hub'}
                className="rounded p-0.5 text-[var(--text-secondary)] hover:bg-amber-500/15 hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform duration-150 ${
                open ? 'rotate-180 text-amber-400' : ''
              }`}
            />
          </span>
        </button>
      </div>

      {open && (
        <div
          role="listbox"
          className="glass-popover absolute start-0 top-full mt-1.5 flex w-full min-w-[290px] sm:min-w-[330px] max-w-[min(94vw,410px)] flex-col overflow-hidden rounded-xl"
        >
          {/* Dedicated Popover Header: Row 1 Search + Row 2 Country Filter Bar + Live Count/Reset */}
          <div className="glass-popover-header shrink-0 border-b border-slate-700/75 p-2.5 space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isAr ? placeholderAr : placeholderEn}
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/75 py-1.5 pe-8 ps-8 text-xs text-slate-100 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={isAr ? 'مسح البحث' : 'Clear query'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {countryFilter === 'ALL' && (
              <div className="flex flex-wrap items-center gap-1.5">
                {countryButtons.map((cb) => {
                  const active = activeCountry === cb.code;
                  return (
                    <button
                      key={cb.code}
                      type="button"
                      onClick={() => setActiveCountry(cb.code)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-mono text-[10px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-500 text-slate-950 shadow-sm'
                          : 'border border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-amber-400/60 hover:text-white'
                      }`}
                    >
                      {cb.label}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5">
              <span className="font-mono tabular-nums">
                {isAr
                  ? `عرض ${filteredHubs.length} من ${MASTER_GEO_HUBS.length} محور`
                  : `Showing ${filteredHubs.length} of ${MASTER_GEO_HUBS.length} hubs`}
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 font-semibold text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Single Soft-Scroll Hub List */}
          <div ref={listRef} className="soft-scroll max-h-72 overflow-y-auto p-1.5">
            {allowEmpty && (
              <button
                type="button"
                onClick={() => handleSelect(undefined)}
                data-selected={!value ? 'true' : 'false'}
                className="glass-popover-item mb-1 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-start text-xs font-semibold cursor-pointer"
              >
                <span className={!value ? 'text-amber-400' : 'text-slate-300'}>
                  {isAr ? emptyLabelAr : emptyLabelEn}
                </span>
                {!value && <Check className="h-3.5 w-3.5 text-amber-400" />}
              </button>
            )}

            {grouped.length === 0 ? (
              <div className="px-3 py-6 text-center space-y-2">
                <div className="text-xs text-slate-300">
                  {isAr
                    ? 'لم يتم العثور على محور مطابق. جرّب البحث باسم المحافظة أو الميناء أو المنفذ.'
                    : 'No matching hub found. Try a governorate, city, port, or border name.'}
                </div>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-400 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>{isAr ? 'إظهار جميع المحاور' : 'Show all 110 hubs'}</span>
                  </button>
                )}
              </div>
            ) : (
              grouped.map((group) => (
                <div key={group.key} className="mb-2 last:mb-0">
                  <div className="glass-popover-header sticky top-0 z-10 rounded-md px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-amber-400">
                    {isAr ? group.titleAr : group.titleEn}
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {group.items.map((hub) => {
                      const flatIndex = flatOrdered.indexOf(hub);
                      const isHighlighted = flatIndex === highlightIdx;
                      const isSelected = hub.hub_code === value;
                      return (
                        <button
                          key={hub.hub_code}
                          type="button"
                          role="option"
                          data-hub-idx={flatIndex}
                          aria-selected={isSelected}
                          data-selected={isSelected ? 'true' : 'false'}
                          data-highlighted={isHighlighted ? 'true' : 'false'}
                          onMouseEnter={() => setHighlightIdx(flatIndex)}
                          onClick={() => handleSelect(hub)}
                          className="glass-popover-item flex w-full items-start justify-between gap-2.5 rounded-lg px-2.5 py-2 text-start cursor-pointer"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-semibold text-slate-100">
                              {isAr ? hub.name_ar : hub.name_en}
                            </span>
                            <span className="mt-0.5 block truncate text-[11px] text-slate-400">
                              {isAr ? hub.governorate_or_region_ar : hub.governorate_or_region_en}
                              {' · '}
                              {isAr
                                ? HUB_CATEGORY_LABELS[hub.hub_category].ar
                                : HUB_CATEGORY_LABELS[hub.hub_category].en}
                              {hub.is_sea_air_feeder
                                ? isAr
                                  ? ' · بحري/جوي'
                                  : ' · Sea/Air'
                                : ''}
                            </span>
                          </span>
                          <span className="shrink-0 text-end">
                            <span className="block font-mono text-[11px] font-bold text-amber-400">
                              {hub.hub_code}
                            </span>
                            <span className="block font-mono text-[10px] text-slate-400">
                              {hub.country_iso2}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
