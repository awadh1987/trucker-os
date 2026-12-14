'use client';

import React from 'react';

interface TwelveCycleLoaderProps {
  variant?: 'overlay' | 'inline' | 'button';
  label?: string;
  sublabel?: string;
  size?: number;
  className?: string;
}

const SEGMENTS = Array.from({ length: 12 }, (_, idx) => idx);

/**
 * Signature Trucker OS 12-Cycle Radial Kinetic Loader.
 * 12 amber/gold precision segments orbiting the Trucker OS emblem in dark translucent glass.
 */
export function TwelveCycleLoader({
  variant = 'inline',
  label,
  sublabel,
  size,
  className = '',
}: TwelveCycleLoaderProps) {
  const px = size ?? (variant === 'overlay' ? 76 : variant === 'button' ? 16 : 36);

  const ring = (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`}
      style={{ width: px, height: px }}
      role="status"
      aria-label={label || 'Loading'}
    >
      <svg
        viewBox="0 0 64 64"
        width={px}
        height={px}
        className="overflow-visible"
        aria-hidden="true"
      >
        {/* Subtle outer orbital track */}
        <circle
          cx="32"
          cy="32"
          r="27"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.2"
          className="text-amber-500/15"
        />
        {/* 12 kinetic radial cycle segments */}
        {SEGMENTS.map((idx) => {
          const angle = idx * 30;
          const delay = `${(-1.08 + idx * 0.09).toFixed(2)}s`;
          return (
            <g key={idx} transform={`rotate(${angle} 32 32)`}>
              <rect
                x="29.6"
                y="4.5"
                width="4.8"
                height="11.5"
                rx="2.4"
                fill="#f59e0b"
                style={{
                  animation: 'trucker-12cycle-pulse 1.08s linear infinite',
                  animationDelay: delay,
                }}
              />
            </g>
          );
        })}
        {/* Center brand emblem for medium/large rings */}
        {px >= 32 && (
          <g>
            <circle
              cx="32"
              cy="32"
              r="11.5"
              fill="rgba(15, 23, 42, 0.92)"
              stroke="rgba(245, 158, 11, 0.45)"
              strokeWidth="1.2"
            />
            <path
              d="M26 27.5h12M32 27.5v10.5"
              stroke="#fbbf24"
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </span>
  );

  if (variant === 'button') {
    return ring;
  }

  if (variant === 'overlay') {
    return (
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/55 backdrop-blur-md p-4 transition-opacity duration-200"
        role="alertdialog"
        aria-live="polite"
      >
        <div className="rounded-3xl border border-amber-500/30 bg-slate-950/90 shadow-2xl px-8 py-7 flex flex-col items-center gap-4 text-center max-w-xs w-full">
          {ring}
          {label && (
            <p className="text-sm font-extrabold text-slate-100 tracking-tight">{label}</p>
          )}
          {sublabel && (
            <p className="text-xs text-slate-400 leading-relaxed">{sublabel}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3 ${className}`}>
      {ring}
      {(label || sublabel) && (
        <div className="text-start">
          {label && <div className="text-xs font-extrabold">{label}</div>}
          {sublabel && <div className="text-[11px] theme-muted">{sublabel}</div>}
        </div>
      )}
    </div>
  );
}
