/**
 * Trucker OS (trucker-ye.online) — Shared Contracts for:
 * 1. Branded Document Cycles (eBOL, ePOD, Freight Bills/Invoices, Payment Receipts, Rate Confirmations, Statements)
 * 2. Full Payment Lifecycle (Full/Partial Payments, Holds/Releases, Refunds/Reversals) with Balanced US GAAP Journals
 * 3. Email Configuration, Branded Bilingual Templates & Automatic Reply Rules
 * 4. Users & Items Governance (Amend, Cancel, Archive, Restore, Soft/Safe-Hard Delete) & Bulk Excel/CSV Import
 */

import {
  GAAP_ACCOUNTS,
  assertSafeIntegerCents,
  validateBalancedJournalEntry,
} from './currency';
import type {
  ActivePortalRole,
  BalancedJournalValidation,
  CurrencyCode,
  JournalLineSpec,
  LocaleCode,
  TenantType,
  UserRole,
} from './domain';

// ============================================================================
// 1. Payment Lifecycle, Holds, Refunds & Balanced Double-Entry Journals
// ============================================================================

export type PaymentMethodCode =
  | 'ESCROW_WALLET'
  | 'BANK_WIRE_ACH'
  | 'CARD_GATEWAY'
  | 'CASH_BRANCH'
  | 'FUEL_ADVANCE_40'
  | 'QUICKPAY_48H'
  | 'CREDIT_INVOICE_NET30';

export const PAYMENT_METHOD_CATALOG: readonly {
  code: PaymentMethodCode;
  labelEn: string;
  labelAr: string;
  accountCode: string;
  accountNameEn: string;
  accountNameAr: string;
}[] = [
  {
    code: 'ESCROW_WALLET',
    labelEn: 'Prepaid Escrow Trust Wallet',
    labelAr: 'محفظة الضمان المالي المسبقة',
    accountCode: '1010',
    accountNameEn: 'Escrow Trust Cash Account',
    accountNameAr: 'حساب أمانة الضمان المالي',
  },
  {
    code: 'BANK_WIRE_ACH',
    labelEn: 'Bank Wire / IBAN / ACH Transfer',
    labelAr: 'تحويل بنكي / آيبان / سويفت',
    accountCode: '1000',
    accountNameEn: 'Operating Cash — USD Treasury',
    accountNameAr: 'النقد التشغيلي - الخزينة بالدولار',
  },
  {
    code: 'CARD_GATEWAY',
    labelEn: 'Card / Digital Payment Gateway',
    labelAr: 'بطاقة ائتمانية / بوابة دفع إلكترونية',
    accountCode: '1000',
    accountNameEn: 'Operating Cash — USD Treasury',
    accountNameAr: 'النقد التشغيلي - الخزينة بالدولار',
  },
  {
    code: 'CASH_BRANCH',
    labelEn: 'Cash / Verified Branch Exchange',
    labelAr: 'نقدي / صرافة وفروع معتمدة',
    accountCode: '1020',
    accountNameEn: 'Branch Cash Clearing Account',
    accountNameAr: 'حساب تسوية النقد بالفروع',
  },
  {
    code: 'FUEL_ADVANCE_40',
    labelEn: 'Carrier 40% Fuel Advance',
    labelAr: 'سلفة وقود الناقل (حتى 40%)',
    accountCode: '1200',
    accountNameEn: 'Carrier Fuel Advances Receivable (40% Cap)',
    accountNameAr: 'سلف وقود الناقلين المدينة',
  },
  {
    code: 'QUICKPAY_48H',
    labelEn: '48-Hour QuickPay Settlement (2.5%)',
    labelAr: 'السداد السريع خلال 48 ساعة (2.5%)',
    accountCode: '4010',
    accountNameEn: 'QuickPay Instant Settlement Fee Revenue (2.5%)',
    accountNameAr: 'إيرادات رسوم السداد السريع 2.5%',
  },
  {
    code: 'CREDIT_INVOICE_NET30',
    labelEn: 'Enterprise Credit / Net-30 Invoice',
    labelAr: 'ائتمان مؤسسي / فاتورة آجلة 30 يوماً',
    accountCode: '1100',
    accountNameEn: 'Accounts Receivable — Shippers',
    accountNameAr: 'ذمم مدينة - الشاحنون',
  },
] as const;

export type PaymentTransactionKind =
  | 'FULL_PAYMENT'
  | 'PARTIAL_PAYMENT'
  | 'PAYMENT_HOLD'
  | 'HOLD_RELEASE'
  | 'PARTIAL_REFUND'
  | 'FULL_REFUND'
  | 'CANCELLATION_FEE';

export type OperationLifecycleAction =
  | 'CLOSE_COMPLETE'
  | 'ARCHIVE'
  | 'RESTORE'
  | 'CANCEL'
  | 'REOPEN';

export interface PaymentTransactionRecord {
  id: string;
  referenceCode: string;
  operationId: string;
  operationRef: string;
  tenantSlug?: string;
  kind: PaymentTransactionKind;
  paymentMethod: PaymentMethodCode;
  amountCents: number; // Strictly integer USD cents (BIGINT-safe)
  feeCents: number;
  remainingBalanceAfterCents: number;
  displayCurrency: CurrencyCode;
  reasonCode?: string;
  notesEn: string;
  notesAr: string;
  journalEntryId: string;
  journalBalanced: boolean;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface PaymentLedgerSummary {
  operationId: string;
  operationRef: string;
  contractTotalCents: number;
  paidCents: number;
  heldCents: number;
  refundedCents: number;
  cancellationFeeCents: number;
  remainingBalanceCents: number;
  paymentState:
    | 'UNPAID'
    | 'PARTIALLY_PAID'
    | 'PAID_IN_FULL'
    | 'ON_HOLD'
    | 'PARTIALLY_REFUNDED'
    | 'REFUNDED';
  isHeld: boolean;
  holdReason?: string;
  holdPlacedAt?: string;
  holdPlacedBy?: string;
  lifecycleState: 'ACTIVE' | 'CLOSED' | 'CANCELLED' | 'ARCHIVED';
  archived: boolean;
  transactions: PaymentTransactionRecord[];
}

export function buildPaymentSettlementJournal(params: {
  amountCents: number;
  paymentMethod: PaymentMethodCode;
  isPartial: boolean;
  operationRef: string;
}): { lines: JournalLineSpec[]; validation: BalancedJournalValidation } {
  const safeAmt = assertSafeIntegerCents(Math.round(params.amountCents), 'amountCents');
  const methodSpec =
    PAYMENT_METHOD_CATALOG.find((m) => m.code === params.paymentMethod) || PAYMENT_METHOD_CATALOG[0];

  const lines: JournalLineSpec[] = [
    {
      accountCode: methodSpec.accountCode,
      accountNameEn: methodSpec.accountNameEn,
      accountNameAr: methodSpec.accountNameAr,
      debitCents: safeAmt,
      creditCents: 0,
      memoEn: `${params.isPartial ? 'Partial' : 'Full'} payment receipt (${methodSpec.labelEn}) for ${params.operationRef}`,
      memoAr: `استلام دفعة ${params.isPartial ? 'جزئية' : 'كاملة'} (${methodSpec.labelAr}) للعملية ${params.operationRef}`,
    },
    {
      accountCode: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.code,
      accountNameEn: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.en,
      accountNameAr: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.ar,
      debitCents: 0,
      creditCents: safeAmt,
      memoEn: `Apply ${params.isPartial ? 'partial' : 'full'} payment against ${params.operationRef} contract obligation`,
      memoAr: `تخصيص الدفعة ${params.isPartial ? 'الجزئية' : 'الكاملة'} لصالح التزام العملية ${params.operationRef}`,
    },
  ];
  return { lines, validation: validateBalancedJournalEntry(lines) };
}

export function buildPaymentHoldJournal(params: {
  amountCents: number;
  isRelease: boolean;
  operationRef: string;
  reason: string;
}): { lines: JournalLineSpec[]; validation: BalancedJournalValidation } {
  const safeAmt = assertSafeIntegerCents(Math.round(params.amountCents), 'amountCents');
  const lines: JournalLineSpec[] = params.isRelease
    ? [
        {
          accountCode: '2150',
          accountNameEn: 'Escrow Hold & Dispute Reserve Liability',
          accountNameAr: 'احتياطي تجميد الضمان ومراجعة النزاعات',
          debitCents: safeAmt,
          creditCents: 0,
          memoEn: `Release payment hold on ${params.operationRef} (${params.reason})`,
          memoAr: `فك تجميد الدفعة للعملية ${params.operationRef} (${params.reason})`,
        },
        {
          accountCode: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.code,
          accountNameEn: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.en,
          accountNameAr: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.ar,
          debitCents: 0,
          creditCents: safeAmt,
          memoEn: `Restore funds to active settlement escrow for ${params.operationRef}`,
          memoAr: `إعادة المبلغ إلى الضمان المالي النشط للعملية ${params.operationRef}`,
        },
      ]
    : [
        {
          accountCode: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.code,
          accountNameEn: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.en,
          accountNameAr: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.ar,
          debitCents: safeAmt,
          creditCents: 0,
          memoEn: `Place compliance/dispute hold on ${params.operationRef}: ${params.reason}`,
          memoAr: `تجميد مبلغ الضمان للعملية ${params.operationRef}: ${params.reason}`,
        },
        {
          accountCode: '2150',
          accountNameEn: 'Escrow Hold & Dispute Reserve Liability',
          accountNameAr: 'احتياطي تجميد الضمان ومراجعة النزاعات',
          debitCents: 0,
          creditCents: safeAmt,
          memoEn: `Segregate held funds pending resolution (${params.operationRef})`,
          memoAr: `عزل المبلغ المجمد لحين البت في المراجعة (${params.operationRef})`,
        },
      ];
  return { lines, validation: validateBalancedJournalEntry(lines) };
}

export function buildRefundReversalJournal(params: {
  refundCents: number;
  paymentMethod: PaymentMethodCode;
  operationRef: string;
  reason: string;
  isFullRefund: boolean;
}): { lines: JournalLineSpec[]; validation: BalancedJournalValidation } {
  const safeAmt = assertSafeIntegerCents(Math.round(params.refundCents), 'refundCents');
  const methodSpec =
    PAYMENT_METHOD_CATALOG.find((m) => m.code === params.paymentMethod) || PAYMENT_METHOD_CATALOG[0];

  // Counter-balancing US GAAP credit memo / payment-back reversal (immutable history preserved)
  const lines: JournalLineSpec[] = [
    {
      accountCode: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.code,
      accountNameEn: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.en,
      accountNameAr: GAAP_ACCOUNTS.SHIPPER_ESCROW_LIABILITY.ar,
      debitCents: safeAmt,
      creditCents: 0,
      memoEn: `${params.isFullRefund ? 'Full' : 'Partial'} refund / credit memo reversal for ${params.operationRef}: ${params.reason}`,
      memoAr: `قيد عكسي لاسترداد ${params.isFullRefund ? 'كامل' : 'جزئي'} للعملية ${params.operationRef}: ${params.reason}`,
    },
    {
      accountCode: methodSpec.accountCode,
      accountNameEn: methodSpec.accountNameEn,
      accountNameAr: methodSpec.accountNameAr,
      debitCents: 0,
      creditCents: safeAmt,
      memoEn: `Disburse payment-back refund via ${methodSpec.labelEn} (${params.operationRef})`,
      memoAr: `إرجاع المبلغ المسترد عبر ${methodSpec.labelAr} (${params.operationRef})`,
    },
  ];
  return { lines, validation: validateBalancedJournalEntry(lines) };
}

// ============================================================================
// 2. Branded Document Engine (eBOL, ePOD, Bills, Receipts, Confirmations, Statements)
// ============================================================================

export type BrandedDocumentKind =
  | 'EBOL'
  | 'EPOD'
  | 'FREIGHT_INVOICE'
  | 'PAYMENT_RECEIPT'
  | 'RATE_CONFIRMATION'
  | 'ACCOUNT_STATEMENT';

export interface TenantBrandIdentity {
  tenantSlug: string;
  nameEn: string;
  nameAr: string;
  primaryColor: string;
  accentColor: string;
  logoInitials: string;
  logoUrl?: string;
  commercialRegId: string;
  taxId?: string;
  cityEn: string;
  cityAr: string;
  phone: string;
  email: string;
  website: string;
}

export interface BrandedDocumentLineItem {
  code: string;
  descriptionEn: string;
  descriptionAr: string;
  quantity: number;
  uom: string;
  weightKg?: number;
  amountCents: number;
}

export interface BrandedDocumentPayload {
  documentNumber: string;
  kind: BrandedDocumentKind;
  titleEn: string;
  titleAr: string;
  issuedAt: string;
  operationId: string;
  operationRef: string;
  verificationCode: string;
  trackingUrl: string;
  issuerBrand: TenantBrandIdentity;
  counterparty: {
    nameEn: string;
    nameAr: string;
    roleEn: string;
    roleAr: string;
    phone: string;
    cityEn: string;
    cityAr: string;
  };
  corridor: {
    routeEn: string;
    routeAr: string;
    equipmentType: string;
    truckPlate?: string;
    driverName?: string;
    sealNumber?: string;
    status: string;
  };
  lineItems: BrandedDocumentLineItem[];
  totalsCents: {
    subtotalCents: number;
    platformFeeCents: number;
    fuelAdvanceCents: number;
    quickpayFeeCents: number;
    paidToDateCents: number;
    refundedCents: number;
    heldCents: number;
    balanceDueCents: number;
  };
  currencyBreakdown: Record<CurrencyCode, { formattedEn: string; formattedAr: string }>;
  signatures: {
    shipperSigned: boolean;
    carrierSigned: boolean;
    receiverSigned: boolean;
    receiverName?: string;
    signedAt?: string;
    signatureUrl?: string;
    sealPhotoCount: number;
  };
  notesEn: string;
  notesAr: string;
}

// ============================================================================
// 3. Email Configuration, Branded Bilingual Templates & Automatic Replies
// ============================================================================

export type BrandedEmailTemplateId =
  | 'REGISTRATION_VERIFY'
  | 'PASSWORD_RESET'
  | 'SECURITY_ALERT'
  | 'BID_AWARD_RENTAL'
  | 'RATE_CONFIRMATION'
  | 'MILESTONE_GEOFENCE_EPOD'
  | 'INVOICE_RECEIPT'
  | 'PAYMENT_HOLD_REFUND'
  | 'SUPPORT_TICKET_DISPUTE';

export interface EmailBrandingConfig {
  tenantSlug: string; // 'platform' for global default or specific tenant slug
  senderNameEn: string;
  senderNameAr: string;
  senderEmail: string;
  replyToEmail: string;
  providerMode: 'SMTP_LIVE' | 'RESEND_API' | 'SANDBOX_PREVIEW';
  smtpHost: string;
  smtpPort: number;
  smtpUseTls: boolean;
  smtpConfigured: boolean;
  brandPrimaryColor: string;
  logoInitials: string;
  signatureEn: string;
  signatureAr: string;
  footerLegalEn: string;
  footerLegalAr: string;
  supportWhatsApp: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AutoReplyRule {
  id: string;
  tenantSlug: string;
  triggerType:
    | 'INBOUND_INQUIRY'
    | 'SUPPORT_TICKET_CREATED'
    | 'DISPUTE_OPENED'
    | 'AFTER_HOURS_CORRIDOR'
    | 'QUOTE_REQUEST';
  enabled: boolean;
  nameEn: string;
  nameAr: string;
  slaHours: number;
  afterHoursOnly: boolean;
  includeTrackingLink: boolean;
  includeWhatsAppLink: boolean;
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  updatedAt: string;
}

export interface RenderedEmailPreview {
  templateId: BrandedEmailTemplateId;
  subjectEn: string;
  subjectAr: string;
  htmlEn: string;
  htmlAr: string;
  textEn: string;
  textAr: string;
}

// ============================================================================
// 4. Users & Items Governance + Warehouse SKU Items + Bulk Import
// ============================================================================

export type GovernanceAccountStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED' | 'DELETED';

export interface ManagedUserRecord {
  id: string;
  email: string;
  phone: string;
  full_name_en: string;
  full_name_ar: string;
  role: UserRole | string;
  active_role: ActivePortalRole;
  available_roles: ActivePortalRole[];
  tenant_slug: string;
  tenant_name_en: string;
  tenant_name_ar: string;
  tenant_type: TenantType;
  avatar_url: string;
  two_factor_enabled: boolean;
  kyc_verified: boolean;
  accountStatus: GovernanceAccountStatus;
  suspendedReason?: string;
  updatedAt?: string;
}

export interface WarehouseSkuCatalogItem {
  id: string;
  skuCode: string;
  nameEn: string;
  nameAr: string;
  category: string;
  uom: 'PALLET' | 'TON' | 'CARTON' | 'CONTAINER_20FT' | 'CONTAINER_40FT' | 'DRUM' | 'UNIT';
  unitWeightKg: number;
  quantityOnHand: number;
  unitValueCents: number;
  warehouseCode: string;
  tenantSlug: string;
  status: 'ACTIVE' | 'LOW_STOCK' | 'ARCHIVED' | 'CANCELLED';
  archived: boolean;
  deleted?: boolean;
  updatedAt: string;
}

export type BulkImportEntityType = 'SHIPMENTS' | 'FLEET_DRIVERS' | 'WAREHOUSE_SKUS';

export interface BulkImportRowDiagnostic {
  rowIndex: number;
  status: 'VALID' | 'WARNING' | 'ERROR';
  messagesEn: string[];
  messagesAr: string[];
  normalized: Record<string, unknown>;
}

export interface BulkImportCommitResult {
  entityType: BulkImportEntityType;
  importedCount: number;
  skippedCount: number;
  errorCount: number;
  createdIds: string[];
  summaryEn: string;
  summaryAr: string;
}

export interface DisputeEvidenceBundle {
  bundleRef: string;
  generatedAt: string;
  operationId: string;
  operationRef: string;
  shipment: Record<string, unknown>;
  paymentSummary: PaymentLedgerSummary;
  auditEvents: Record<string, unknown>[];
  chatMessages: Record<string, unknown>[];
  attachments: Record<string, unknown>[];
  telemetryPings: Record<string, unknown>[];
  journalEntries: Record<string, unknown>[];
  totalDebitCents: number;
  totalCreditCents: number;
  journalsBalanced: boolean;
}
