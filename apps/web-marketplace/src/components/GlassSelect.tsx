'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface GlassSelectOption {
  value: string;
  label: string;
  shortLabel?: string;
  sublabel?: string;
  badge?: string;
  group?: string;
}

interface GlassSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: GlassSelectOption[];
  label?: string;
  ariaLabel?: string;
  placeholder?: string;
  compact?: boolean;
  align?: 'start' | 'end';
  id?: string;
  className?: string;
  buttonClassName?: string;
}

/**
 * Accessible dark translucent glass select menu that replaces bright white OS-native
 * <select> popups across Windows/Chrome in both Arabic (RTL) and English (LTR).
 */
export function GlassSelect({
  value,
  onChange,
  options,
  label,
  ariaLabel,
  placeholder = 'Select...',
  compact = false,
  align = 'start',
  id,
  className = '',
  buttonClassName = '',
}: GlassSelectProps) {
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selectedIndex = useMemo(
    () => options.findIndex((o) => o.value === value),
    [options, value]
  );
  const selected = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  useEffect(() => {
    if (!open) return;
    setHighlightIdx(selectedIndex >= 0 ? selectedIndex : 0);
    function onOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const item = listRef.current.querySelector(`[data-option-idx="${highlightIdx}"]`);
    if (item && typeof (item as HTMLElement).scrollIntoView === 'function') {
      (item as HTMLElement).scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIdx, open]);

  function handleKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'Escape') {
      setOpen(false);
      return;
    }
    if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = options[highlightIdx];
      if (target) {
        onChange(target.value);
        setOpen(false);
      }
    }
  }

  return (
    <div
      ref={containerRef}
      className={`relative min-w-0 ${open ? 'z-[75]' : 'z-10'} ${className}`}
    >
      {label && (
        <label
          htmlFor={id}
          className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <button
        id={id}
        type="button"
        aria-label={ariaLabel || label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`theme-input flex w-full min-w-0 items-center justify-between gap-2 rounded-xl text-start font-medium cursor-pointer hover:border-amber-500/60 focus:border-amber-500 focus:outline-none ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs sm:text-sm'
        } ${buttonClassName}`}
      >
        <span className="truncate text-[var(--text-primary)]">
          {selected ? selected.shortLabel || selected.label : placeholder}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-150 ${
            open ? 'rotate-180 text-amber-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={`glass-popover absolute top-full mt-1.5 w-full min-w-[220px] max-w-[min(92vw,340px)] overflow-hidden rounded-xl ${
            align === 'end' ? 'end-0' : 'start-0'
          }`}
        >
          <div ref={listRef} className="soft-scroll max-h-72 overflow-y-auto p-1.5 space-y-0.5">
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === highlightIdx;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  data-option-idx={idx}
                  aria-selected={isSelected}
                  data-selected={isSelected ? 'true' : 'false'}
                  data-highlighted={isHighlighted ? 'true' : 'false'}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className="glass-popover-item flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-start text-xs cursor-pointer"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-100">
                      {opt.label}
                    </span>
                    {opt.sublabel && (
                      <span className="block truncate text-[11px] text-slate-400">
                        {opt.sublabel}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {opt.badge && (
                      <span className="font-mono text-[10px] font-bold text-amber-400">
                        {opt.badge}
                      </span>
                    )}
                    {isSelected && <Check className="h-3.5 w-3.5 text-amber-400" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
