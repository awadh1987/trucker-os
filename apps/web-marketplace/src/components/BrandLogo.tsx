'use client';
import React from 'react';

export function BrandLogo({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 bg-transparent transparent-asset"
    >
      <defs>
        <linearGradient id="truckerGold" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="16"
        fill="rgba(9, 13, 22, 0.72)"
        stroke="url(#truckerGold)"
        strokeWidth="2.5"
      />
      <path d="M16 19H48V26H36V47H28V26H16V19Z" fill="url(#truckerGold)" />
      <path d="M14 43C22 39 42 39 50 43" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="49" cy="17" r="3.5" fill="#10B981" />
    </svg>
  );
}