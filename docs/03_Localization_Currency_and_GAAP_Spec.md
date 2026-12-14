# Trucker OS — Global Localization (RTL/LTR), Multi-Currency & US GAAP Invariants Specification

---

## 1. Bilingual Localization Architecture (Arabic RTL & English LTR)

### 1.1 Automatic Direction & Document Synchronization
- **Default Locale**: `ar` (`dir="rtl"`), switchable at any time to `en` (`dir="ltr"`).
- **Document Sync**: Updating `locale` in `TruckerContext` atomically updates:
  - `document.documentElement.lang = locale`
  - `document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'`
  - Persists user choice in `localStorage` (`trucker_locale`) so refreshes preserve the user's preferred reading direction.
- **Logical CSS Utilities**: All spacing and alignment classes use CSS logical properties (`ps-*`, `pe-*`, `ms-*`, `me-*`, `text-start`, `text-end`, `start-*`, `end-*`) so every component mirrors cleanly between RTL and LTR without layout regressions.

### 1.2 Domain Typography Pairing (2+1 Font Rule)
Loaded via `next/font/google` in `apps/web-marketplace/src/app/layout.tsx` and bound via CSS custom properties in `globals.css`:
- **English / Latin UI (`--font-ltr`)**: `Plus Jakarta Sans` (weights 400, 500, 600, 700, 800)
- **Arabic RTL UI (`--font-rtl`)**: `IBM Plex Sans Arabic` (weights 400, 500, 600, 700)
- **Financial & Telemetry Numerals (`--font-mono`)**: `JetBrains Mono` with `font-variant-numeric: tabular-nums` so amounts, plates, hub codes, and ledger columns align vertically without jitter.

---

## 2. Multi-Currency Engine & Integer-Cent Storage (`BIGINT`)

### 2.1 Canonical Ledger Storage Rule
- **All internal monetary figures are stored strictly as safe integer USD cents** (`BIGINT` in PostgreSQL, `Number.isSafeInteger` guarded in TypeScript).
- Example: `$1,450.00` is persisted as `145000`.
- Floating-point numbers are never used for ledger storage, escrow splits, or journal balances.

### 2.2 Supported Operational Currencies

| Code | Name (EN / AR) | Symbol (EN / AR) | Minor Unit Decimals | Scale | Default Rate per 1 USD |
|---|---|---|---|---|---|
| `USD` | US Dollar / دولار أمريكي | `$` / `$` | 2 | 100 | `1.000000` (locked) |
| `SAR` | Saudi Riyal / ريال سعودي | `SAR` / `ر.س` | 2 | 100 | `3.750000` |
| `YER_ADEN` | Yemeni Rial — Aden / ريال يمني — عدن | `YER (Aden)` / `ر.ي (عدن)` | 0 | 1 | `2050.000000` |
| `YER_SANAA` | Yemeni Rial — Sana'a / ريال يمني — صنعاء | `YER (Sana'a)` / `ر.ي (صنعاء)` | 0 | 1 | `535.000000` |

### 2.3 Conversion Formulas (`@trucker-os/shared-contracts/currency`)
- **USD Cents → Local Minor Units**:
  $$\text{localMinor} = \text{round}\!\left(\frac{\text{usdCents} \times \text{ratePerUsd} \times \text{minorUnitScale}}{100}\right)$$
- **Local Minor Units → USD Cents**:
  $$\text{usdCents} = \text{round}\!\left(\frac{(\text{localMinor} / \text{minorUnitScale})}{\text{ratePerUsd}} \times 100\right)$$
- **Live FX Synchronization**: Rates are fetched from `GET /api/v2/fx/rates` and updated live across all views when Treasury / Super Admin publishes a new snapshot via `POST /api/v2/fx/rates`.

---

## 3. US GAAP Double-Entry Journal Invariants

Implemented identically in Python (`apps/api_python/accounting_service.py`) and TypeScript (`packages/shared-contracts/src/currency.ts`):

1. **Integer-Cent Safety**: Every `debitCents` and `creditCents` must be a non-negative safe integer (`>= 0`).
2. **Single-Sided Line Rule**: Each journal line must satisfy `(debitCents > 0) XOR (creditCents > 0)`.
3. **Balanced Entry Rule**: `SUM(debitCents) === SUM(creditCents)` and `SUM(debitCents) > 0`.
4. **Escrow Split Rules**:
   - Platform commission: `round(grossCents * commissionBps / 10000)` (default 500 bps = 5.00%)
   - Fuel advance cap: `fuelAdvanceCents <= floor(grossCents * 4000 / 10000)` (hard 40% ceiling)
   - QuickPay fee (optional): `round((grossCents - commissionCents) * 250 / 10000)` (2.50%)
   - Net carrier settlement: `grossCents - commissionCents - fuelAdvanceCents - quickpayFeeCents`
5. **Immutable Audit Trail**: Posted journal entries are never deleted or overwritten; reversals generate a new linked mirror entry.
