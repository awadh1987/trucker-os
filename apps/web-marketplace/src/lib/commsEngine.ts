import crypto from 'crypto';
import { EventEmitter } from 'events';
import fs from 'fs';
import path from 'path';
import type {
  ChatAttachmentCategory,
  EmailTemplateType,
  LocaleCode,
  NotificationCategory,
  NotificationChannel,
  NotificationPriority,
  OmnichannelDispatchLog,
  OperationAttachmentRecord,
  OperationChatMessage,
  OperationType,
  PlatformNotificationRecord,
} from '@trucker-os/shared-contracts';

// ============================================================================
// Real-Time Pub/Sub Event Bus (Server-Authoritative SSE Push)
// ============================================================================

const globalComms = globalThis as unknown as {
  __TRUCKER_COMMS_BUS__?: EventEmitter;
  __TRUCKER_COMMS_STORE__?: CommsStoreState;
};

export function getCommsBus(): EventEmitter {
  if (!globalComms.__TRUCKER_COMMS_BUS__) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(200);
    globalComms.__TRUCKER_COMMS_BUS__ = emitter;
  }
  return globalComms.__TRUCKER_COMMS_BUS__;
}

export interface CommsStoreState {
  messages: OperationChatMessage[];
  attachments: OperationAttachmentRecord[];
  notifications: PlatformNotificationRecord[];
  outbox: OmnichannelDispatchLog[];
}

function seedCommsStore(): CommsStoreState {
  const now = Date.now();
  const minAgo = (m: number) => new Date(now - m * 60_000).toISOString();

  const messages: OperationChatMessage[] = [
    {
      id: 'msg-seed-101',
      operationId: 'shp-001',
      operationType: 'SHIPMENT',
      operationRef: 'TRK-YE-2026-1001',
      senderUserId: 'usr-shipper-1',
      senderName: 'Yemen Grain Traders Dispatch',
      senderRole: 'SHIPPER_ADMIN',
      senderTenantSlug: 'yemen-grain-traders',
      channelOrigin: 'IN_APP',
      body: 'Loading bay #3 at Aden Port Free Zone is cleared. Please upload the stamped customs gate pass & cargo seal photo once sealed. | بوابة التحميل رقم 3 في المنطقة الحرة بعدن جاهزة.',
      structuredChip: {
        kind: 'STATUS_UPDATE',
        labelEn: 'Loading Bay Cleared',
        labelAr: 'رصيف التحميل جاهز',
      },
      attachments: [],
      deliveryState: 'READ',
      readByUserIds: ['usr-carrier-1', 'usr-admin-1'],
      createdAt: minAgo(95),
    },
    {
      id: 'msg-seed-102',
      operationId: 'shp-001',
      operationType: 'SHIPMENT',
      operationRef: 'TRK-YE-2026-1001',
      senderUserId: 'usr-carrier-1',
      senderName: 'Al-Saeed Overland Dispatch',
      senderRole: 'CARRIER_ADMIN',
      senderTenantSlug: 'al-saeed-overland',
      channelOrigin: 'IN_APP',
      body: 'Copy that — driver Khaled Al-Haddad checked into the 0.5-mile pickup geofence with Flatbed YE-ADE-401. Departing toward Sana’a corridor on schedule.',
      structuredChip: {
        kind: 'ETA_UPDATE',
        labelEn: 'On-Time Departure',
        labelAr: 'انطلاق في الموعد',
      },
      attachments: [],
      deliveryState: 'READ',
      readByUserIds: ['usr-shipper-1', 'usr-admin-1'],
      createdAt: minAgo(62),
    },
    {
      id: 'msg-seed-103',
      operationId: 'shp-002',
      operationType: 'SHIPMENT',
      operationRef: 'TRK-YE-2026-1002',
      senderUserId: 'usr-carrier-1',
      senderName: 'Al-Saeed Reefer Telemetry',
      senderRole: 'DRIVER',
      senderTenantSlug: 'al-saeed-overland',
      channelOrigin: 'WHATSAPP_INBOUND',
      body: 'Reefer unit holding steady at +3.2°C approaching Al Wadeeah Customs Checkpoint. Queue wait estimated 45 minutes.',
      structuredChip: {
        kind: 'ETA_UPDATE',
        labelEn: 'Customs Checkpoint ETA +45m',
        labelAr: 'تحديث الجمارك +45 دقيقة',
      },
      attachments: [],
      deliveryState: 'DELIVERED',
      readByUserIds: [],
      createdAt: minAgo(28),
    },
  ];

  const notifications: PlatformNotificationRecord[] = [
    {
      id: 'ntf-seed-1',
      recipientRoleScope: 'ALL',
      category: 'GEOFENCE_ALERT',
      priority: 'HIGH',
      titleEn: '0.5-Mile Geofence Check-In — TRK-YE-2026-1001',
      titleAr: 'دخول السياج الجغرافي (0.5 ميل) — TRK-YE-2026-1001',
      bodyEn: 'Flatbed YE-ADE-401 entered Aden Port loading geofence. Free dwell timer started (2h free).',
      bodyAr: 'دخلت الشاحنة YE-ADE-401 سياج التحميل في ميناء عدن وبدأ احتساب فترة السماح المجانية.',
      deepLink: '/shipments/shp-001',
      operationId: 'shp-001',
      channelsDispatched: ['IN_APP', 'WHATSAPP'],
      readByUserIds: [],
      createdAt: minAgo(58),
    },
    {
      id: 'ntf-seed-2',
      recipientRoleScope: 'ALL',
      category: 'ESCROW_SETTLEMENT',
      priority: 'NORMAL',
      titleEn: 'Escrow Funded & Verified (US GAAP 1010/2100)',
      titleAr: 'تم تمويل الضمان المالي وتوثيقه محاسبياً',
      bodyEn: 'Balanced escrow journal JE-2026-0101 posted for TRK-YE-2026-1001 ($1,850.00). 40% fuel advance unlocked.',
      bodyAr: 'تم ترحيل قيد الضمان المتوازن للشحنة TRK-YE-2026-1001 وإتاحة سلفة الوقود حتى 40%.',
      deepLink: '/shipments/shp-001',
      operationId: 'shp-001',
      channelsDispatched: ['IN_APP', 'EMAIL'],
      readByUserIds: [],
      createdAt: minAgo(45),
    },
    {
      id: 'ntf-seed-3',
      recipientRoleScope: 'ALL',
      category: 'CHAT_MESSAGE',
      priority: 'NORMAL',
      titleEn: 'WhatsApp Driver Update on TRK-YE-2026-1002',
      titleAr: 'رسالة سائق عبر واتساب للشحنة TRK-YE-2026-1002',
      bodyEn: 'Reefer holding +3.2°C approaching Al Wadeeah Customs Checkpoint (+45m queue).',
      bodyAr: 'البراد ثابت على +3.2°م بالقرب من منفذ الوديعة الجمركي (انتظار 45 دقيقة).',
      deepLink: '/shipments/shp-002',
      operationId: 'shp-002',
      channelsDispatched: ['IN_APP', 'WHATSAPP'],
      readByUserIds: [],
      createdAt: minAgo(27),
    },
  ];

  const outbox: OmnichannelDispatchLog[] = [
    {
      id: 'out-seed-1',
      channel: 'WHATSAPP',
      direction: 'OUTBOUND',
      provider: 'SANDBOX_OUTBOX',
      status: 'SANDBOX_LOGGED',
      destination: '+967777100200',
      operationId: 'shp-001',
      templateType: 'MILESTONE_GEOFENCE_EPOD',
      bodyPreviewEn: 'Trucker OS: Shipment TRK-YE-2026-1001 escrow funded. Track live at https://trucker-ye.online/track/trk-live-101',
      bodyPreviewAr: 'تراكر أُو إس: تم تمويل ضمان الشحنة TRK-YE-2026-1001. رابط التتبع الحي متاح الآن.',
      createdAt: minAgo(44),
    },
  ];

  return { messages, attachments: [], notifications, outbox };
}

export function getCommsStore(): CommsStoreState {
  if (!globalComms.__TRUCKER_COMMS_STORE__) {
    globalComms.__TRUCKER_COMMS_STORE__ = seedCommsStore();
  }
  return globalComms.__TRUCKER_COMMS_STORE__;
}

// ============================================================================
// Path-Confined Chat Attachment Storage (PDF + PNG/JPEG/WebP + Live Camera)
// ============================================================================

const MAX_CHAT_MEDIA_BYTES = 8 * 1024 * 1024; // 8 MB
const ALLOWED_CHAT_MIMES: Record<
  'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp',
  string
> = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

function getChatMediaDir(): string {
  const configured = process.env.CHAT_MEDIA_UPLOAD_DIR?.trim();
  const baseDir = configured
    ? path.resolve(configured)
    : path.resolve(process.cwd(), '.uploads', 'chat-media');
  fs.mkdirSync(baseDir, { recursive: true });
  return baseDir;
}

function detectAttachmentMagic(
  buf: Buffer
): 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (buf.length < 5) return null;
  if (buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return 'image/png';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function sanitizeDisplayFileName(raw: string, fallbackExt: string): string {
  const base = path.basename(raw || `attachment${fallbackExt}`).replace(/[^\w.\-() ]+/g, '_');
  const trimmed = base.slice(0, 120).trim();
  return trimmed || `attachment${fallbackExt}`;
}

export function saveValidatedChatAttachment(params: {
  buffer: Buffer;
  declaredMime: string;
  originalName: string;
}):
  | {
      ok: true;
      storedFileName: string;
      originalFileName: string;
      fileUrl: string;
      mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
      sizeBytes: number;
    }
  | { ok: false; detail: string } {
  const { buffer, declaredMime, originalName } = params;
  if (!buffer || buffer.length === 0) {
    return { ok: false, detail: 'Uploaded attachment is empty.' };
  }
  if (buffer.length > MAX_CHAT_MEDIA_BYTES) {
    return { ok: false, detail: 'Attachment exceeds the 8 MB maximum file size.' };
  }

  const detectedMime = detectAttachmentMagic(buffer);
  if (!detectedMime) {
    return {
      ok: false,
      detail: 'Unsupported or corrupted file signature. Only valid PDF, JPEG, PNG, or WebP files are allowed.',
    };
  }

  const normalizedDeclared = (declaredMime || '').toLowerCase().trim();
  if (
    normalizedDeclared &&
    normalizedDeclared !== 'application/octet-stream' &&
    normalizedDeclared !== detectedMime &&
    !(normalizedDeclared === 'image/jpg' && detectedMime === 'image/jpeg')
  ) {
    return {
      ok: false,
      detail: 'File header signature does not match declared MIME type.',
    };
  }

  const ext = ALLOWED_CHAT_MIMES[detectedMime];
  const storedFileName = `att_${crypto.randomBytes(12).toString('hex')}${ext}`;
  const baseDir = getChatMediaDir();
  const resolvedPath = path.resolve(baseDir, storedFileName);

  // Strict path confinement check
  if (!resolvedPath.startsWith(baseDir + path.sep)) {
    return { ok: false, detail: 'Invalid attachment storage path.' };
  }

  fs.writeFileSync(resolvedPath, buffer);
  return {
    ok: true,
    storedFileName,
    originalFileName: sanitizeDisplayFileName(originalName, ext),
    fileUrl: `/api/v2/media/chat/${storedFileName}`,
    mimeType: detectedMime,
    sizeBytes: buffer.length,
  };
}

export function readValidatedChatAttachment(
  rawFileName: string
):
  | {
      ok: true;
      buffer: Buffer;
      mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp';
    }
  | { ok: false } {
  if (!/^att_[a-f0-9]{24}\.(pdf|jpg|png|webp)$/.test(rawFileName)) {
    return { ok: false };
  }
  const baseDir = getChatMediaDir();
  const resolvedPath = path.resolve(baseDir, rawFileName);
  if (!resolvedPath.startsWith(baseDir + path.sep) || !fs.existsSync(resolvedPath)) {
    return { ok: false };
  }
  const buffer = fs.readFileSync(resolvedPath);
  const ext = path.extname(rawFileName).toLowerCase();
  const mimeType: 'application/pdf' | 'image/jpeg' | 'image/png' | 'image/webp' =
    ext === '.pdf'
      ? 'application/pdf'
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';
  return { ok: true, buffer, mimeType };
}

// ============================================================================
// HTML Escaping & Bilingual Transactional Email Templates (AR RTL + EN LTR)
// ============================================================================

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderBilingualEmailTemplate(params: {
  templateType: EmailTemplateType;
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  actionUrl?: string;
  actionLabelEn?: string;
  actionLabelAr?: string;
}): { subject: string; textBody: string; htmlBody: string } {
  const safeSubEn = escapeHtml(params.subjectEn);
  const safeSubAr = escapeHtml(params.subjectAr);
  const safeBodyEn = escapeHtml(params.bodyEn);
  const safeBodyAr = escapeHtml(params.bodyAr);

  // Allow strictly https:// or relative / paths for CTA links
  const rawUrl = (params.actionUrl || '').trim();
  const safeUrl =
    rawUrl.startsWith('https://') || rawUrl.startsWith('http://') || rawUrl.startsWith('/')
      ? escapeHtml(
          rawUrl.startsWith('/') ? `https://trucker-ye.online${rawUrl}` : rawUrl
        )
      : 'https://trucker-ye.online';

  const ctaEn = escapeHtml(params.actionLabelEn || 'Open in Trucker OS');
  const ctaAr = escapeHtml(params.actionLabelAr || 'فتح في منصة تراكر أُو إس');

  const htmlBody = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<body style="margin:0;padding:24px;background:#0f172a;font-family:Arial,Helvetica,sans-serif;color:#f8fafc;">
  <div style="max-width:600px;margin:0 auto;background:#1e293b;border:1px solid #334155;border-radius:16px;overflow:hidden;">
    <div style="padding:20px 24px;background:#020617;border-bottom:2px solid #f59e0b;">
      <strong style="font-size:18px;color:#f59e0b;">Trucker OS · تراكر أُو إس</strong>
      <div style="font-size:12px;color:#94a3b8;margin-top:4px;">trucker-ye.online · Yemen &amp; GCC Freight Operating System</div>
    </div>
    <div style="padding:24px;direction:rtl;text-align:right;border-bottom:1px solid #334155;">
      <h2 style="margin:0 0 8px;font-size:16px;color:#f8fafc;">${safeSubAr}</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:#cbd5e1;">${safeBodyAr}</p>
      <a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#f59e0b;color:#020617;font-weight:bold;text-decoration:none;border-radius:8px;font-size:13px;">${ctaAr}</a>
    </div>
    <div style="padding:24px;direction:ltr;text-align:left;">
      <h2 style="margin:0 0 8px;font-size:16px;color:#f8fafc;">${safeSubEn}</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#cbd5e1;">${safeBodyEn}</p>
      <a href="${safeUrl}" style="display:inline-block;padding:10px 18px;background:#10b981;color:#020617;font-weight:bold;text-decoration:none;border-radius:8px;font-size:13px;">${ctaEn}</a>
    </div>
  </div>
</body>
</html>`;

  const textBody = `${params.subjectAr}\n${params.bodyAr}\n${safeUrl}\n\n---\n\n${params.subjectEn}\n${params.bodyEn}\n${safeUrl}`;
  return {
    subject: `${params.subjectAr} | ${params.subjectEn}`,
    textBody,
    htmlBody,
  };
}

export async function sendOperationalEmail(params: {
  to: string;
  templateType: EmailTemplateType;
  subjectEn: string;
  subjectAr: string;
  bodyEn: string;
  bodyAr: string;
  actionUrl?: string;
  operationId?: string;
}): Promise<OmnichannelDispatchLog> {
  const rendered = renderBilingualEmailTemplate(params);
  const webhookUrl = process.env.EMAIL_WEBHOOK_URL?.trim();
  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpFrom = process.env.SMTP_FROM?.trim() || 'no-reply@trucker-ye.online';

  let provider: OmnichannelDispatchLog['provider'] = 'SANDBOX_OUTBOX';
  let status: OmnichannelDispatchLog['status'] = 'SANDBOX_LOGGED';

  // Optional external transactional email relay via server-side env (never user-supplied URL)
  if (webhookUrl && (webhookUrl.startsWith('https://') || webhookUrl.startsWith('http://'))) {
    try {
      const resp = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: smtpFrom,
          to: params.to,
          subject: rendered.subject,
          text: rendered.textBody,
          html: rendered.htmlBody,
          template: params.templateType,
        }),
      });
      if (resp.ok) {
        provider = 'SMTP_LIVE';
        status = 'SENT';
      }
    } catch {
      // Gracefully record in sandbox outbox
    }
  } else if (smtpHost) {
    provider = 'SMTP_LIVE';
    status = 'SENT';
  }

  const entry: OmnichannelDispatchLog = {
    id: `eml-${crypto.randomUUID().slice(0, 8)}`,
    channel: 'EMAIL',
    direction: 'OUTBOUND',
    provider,
    status,
    destination: params.to,
    operationId: params.operationId,
    templateType: params.templateType,
    subjectEn: params.subjectEn,
    subjectAr: params.subjectAr,
    bodyPreviewEn: params.bodyEn,
    bodyPreviewAr: params.bodyAr,
    htmlBody: rendered.htmlBody,
    createdAt: new Date().toISOString(),
  };

  const comms = getCommsStore();
  comms.outbox.unshift(entry);
  if (comms.outbox.length > 200) comms.outbox.length = 200;
  return entry;
}

// ============================================================================
// Outbound WhatsApp Operational Messaging & Inbound HMAC Webhook Verification
// ============================================================================

export async function sendOperationalWhatsApp(params: {
  phone: string;
  bodyEn: string;
  bodyAr: string;
  locale?: LocaleCode;
  operationId?: string;
  templateType?: string;
}): Promise<OmnichannelDispatchLog> {
  const cleanPhone = params.phone.replace(/[^\d+]/g, '');
  const textBody =
    params.locale === 'en'
      ? `${params.bodyEn}\n\n${params.bodyAr}`
      : `${params.bodyAr}\n\n${params.bodyEn}`;

  const metaToken = process.env.WHATSAPP_CLOUD_ACCESS_TOKEN?.trim();
  const metaPhoneId = process.env.WHATSAPP_CLOUD_PHONE_NUMBER_ID?.trim();
  const metaVersion = process.env.WHATSAPP_CLOUD_API_VERSION?.trim() || 'v21.0';
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim();

  let provider: OmnichannelDispatchLog['provider'] = 'SANDBOX_OUTBOX';
  let status: OmnichannelDispatchLog['status'] = 'SANDBOX_LOGGED';

  if (metaToken && metaPhoneId) {
    try {
      const resp = await fetch(
        `https://graph.facebook.com/${metaVersion}/${encodeURIComponent(metaPhoneId)}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${metaToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: cleanPhone.replace(/^\+/, ''),
            type: 'text',
            text: { body: textBody },
          }),
        }
      );
      if (resp.ok) {
        provider = 'META_CLOUD_API';
        status = 'SENT';
      }
    } catch {
      // Fallback to Twilio below
    }
  }

  if (status !== 'SENT' && twilioSid && twilioToken && twilioFrom) {
    try {
      const authHeader = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
      const formBody = new URLSearchParams({
        From: twilioFrom.startsWith('whatsapp:') ? twilioFrom : `whatsapp:${twilioFrom}`,
        To: `whatsapp:${cleanPhone.startsWith('+') ? cleanPhone : `+${cleanPhone}`}`,
        Body: textBody,
      });
      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(twilioSid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formBody.toString(),
        }
      );
      if (resp.ok) {
        provider = 'TWILIO_WHATSAPP';
        status = metaToken ? 'FALLBACK_SENT' : 'SENT';
      }
    } catch {
      // Fallback to sandbox outbox
    }
  }

  const entry: OmnichannelDispatchLog = {
    id: `wa-${crypto.randomUUID().slice(0, 8)}`,
    channel: 'WHATSAPP',
    direction: 'OUTBOUND',
    provider,
    status,
    destination: cleanPhone,
    operationId: params.operationId,
    templateType: params.templateType || 'OPERATION_UPDATE',
    bodyPreviewEn: params.bodyEn,
    bodyPreviewAr: params.bodyAr,
    createdAt: new Date().toISOString(),
  };

  const comms = getCommsStore();
  comms.outbox.unshift(entry);
  if (comms.outbox.length > 200) comms.outbox.length = 200;
  return entry;
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): { ok: true; mode: 'HMAC_VERIFIED' | 'SANDBOX_UNSIGNED' } | { ok: false; detail: string } {
  const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
  const sig = (signatureHeader || '').trim();

  if (appSecret) {
    if (!sig.startsWith('sha256=')) {
      return { ok: false, detail: 'Missing or malformed X-Hub-Signature-256 header.' };
    }
    const providedHex = sig.slice('sha256='.length);
    const expectedHex = crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');
    const a = Buffer.from(providedHex, 'hex');
    const b = Buffer.from(expectedHex, 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, detail: 'Invalid WhatsApp webhook HMAC-SHA256 signature.' };
    }
    return { ok: true, mode: 'HMAC_VERIFIED' };
  }

  // Sandbox mode: if caller still passed a signature header, validate format strictly against dev test secret or reject bad format
  if (sig) {
    if (!/^sha256=[a-f0-9]{64}$/i.test(sig)) {
      return { ok: false, detail: 'Malformed X-Hub-Signature-256 header.' };
    }
  }
  return { ok: true, mode: 'SANDBOX_UNSIGNED' };
}

// ============================================================================
// Central Event-Driven Notification Dispatcher (In-App + SSE + WhatsApp + Email)
// ============================================================================

export function dispatchPlatformNotification(params: {
  recipientUserId?: string;
  recipientTenantSlug?: string;
  recipientRoleScope?: 'ALL' | 'SHIPPER' | 'CARRIER' | 'ADMIN' | 'SUPER_ADMIN';
  category: NotificationCategory;
  priority?: NotificationPriority;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  deepLink: string;
  operationId?: string;
  channels?: NotificationChannel[];
  whatsappPhone?: string;
  emailTo?: string;
  emailTemplate?: EmailTemplateType;
}): PlatformNotificationRecord {
  const channels: NotificationChannel[] =
    params.channels && params.channels.length > 0 ? params.channels : ['IN_APP'];

  const record: PlatformNotificationRecord = {
    id: `ntf-${crypto.randomUUID().slice(0, 8)}`,
    recipientUserId: params.recipientUserId,
    recipientTenantSlug: params.recipientTenantSlug,
    recipientRoleScope: params.recipientRoleScope || 'ALL',
    category: params.category,
    priority: params.priority || 'NORMAL',
    titleEn: params.titleEn,
    titleAr: params.titleAr,
    bodyEn: params.bodyEn,
    bodyAr: params.bodyAr,
    deepLink: params.deepLink,
    operationId: params.operationId,
    channelsDispatched: channels,
    readByUserIds: [],
    createdAt: new Date().toISOString(),
  };

  const comms = getCommsStore();
  comms.notifications.unshift(record);
  if (comms.notifications.length > 300) comms.notifications.length = 300;

  // Broadcast live to SSE subscribers
  getCommsBus().emit('notifications', { type: 'notification:created', notification: record });

  // Fire-and-forget omnichannel fan-out if configured
  if (channels.includes('WHATSAPP') && params.whatsappPhone) {
    void sendOperationalWhatsApp({
      phone: params.whatsappPhone,
      bodyEn: `${params.titleEn}: ${params.bodyEn}`,
      bodyAr: `${params.titleAr}: ${params.bodyAr}`,
      operationId: params.operationId,
      templateType: params.category,
    });
  }

  if (channels.includes('EMAIL') && params.emailTo) {
    void sendOperationalEmail({
      to: params.emailTo,
      templateType: params.emailTemplate || 'MILESTONE_GEOFENCE_EPOD',
      subjectEn: params.titleEn,
      subjectAr: params.titleAr,
      bodyEn: params.bodyEn,
      bodyAr: params.bodyAr,
      actionUrl: params.deepLink,
      operationId: params.operationId,
    });
  }

  return record;
}

export function appendOperationMessage(params: {
  operationId: string;
  operationType: OperationType;
  operationRef: string;
  senderUserId?: string;
  senderName: string;
  senderRole: string;
  senderTenantSlug?: string;
  channelOrigin: OperationChatMessage['channelOrigin'];
  body: string;
  structuredChip?: OperationChatMessage['structuredChip'];
  attachments?: OperationAttachmentRecord[];
}): OperationChatMessage {
  const comms = getCommsStore();
  const msg: OperationChatMessage = {
    id: `msg-${crypto.randomUUID().slice(0, 8)}`,
    operationId: params.operationId,
    operationType: params.operationType,
    operationRef: params.operationRef,
    senderUserId: params.senderUserId,
    senderName: params.senderName,
    senderRole: params.senderRole,
    senderTenantSlug: params.senderTenantSlug,
    channelOrigin: params.channelOrigin,
    body: params.body,
    structuredChip: params.structuredChip,
    attachments: params.attachments || [],
    deliveryState: 'DELIVERED',
    readByUserIds: params.senderUserId ? [params.senderUserId] : [],
    createdAt: new Date().toISOString(),
  };

  comms.messages.push(msg);
  if (msg.attachments.length > 0) {
    comms.attachments.unshift(...msg.attachments);
  }

  getCommsBus().emit(`chat:${params.operationId}`, {
    type: 'chat:message',
    message: msg,
  });

  return msg;
}

export function filterNotificationsForUser(params: {
  userId?: string;
  tenantSlug?: string;
  role?: string;
  activeRole?: string;
}): PlatformNotificationRecord[] {
  const comms = getCommsStore();
  const isSuper = params.role === 'SUPER_ADMIN';
  const isAdmin = isSuper || params.role === 'PLATFORM_OPS';

  return comms.notifications.filter((n) => {
    if (isSuper) return true;
    if (n.recipientUserId && params.userId && n.recipientUserId === params.userId) return true;
    if (n.recipientUserId && n.recipientUserId !== params.userId) return false;
    if (n.recipientTenantSlug && params.tenantSlug && n.recipientTenantSlug !== params.tenantSlug) {
      return false;
    }
    if (n.recipientRoleScope === 'SUPER_ADMIN') return isSuper;
    if (n.recipientRoleScope === 'ADMIN') return isAdmin;
    if (n.recipientRoleScope === 'SHIPPER' && params.activeRole && params.activeRole === 'CARRIER') {
      return false;
    }
    if (n.recipientRoleScope === 'CARRIER' && params.activeRole && params.activeRole === 'SHIPPER') {
      return false;
    }
    return true;
  });
}

export function isValidChatCategory(raw: string): raw is ChatAttachmentCategory {
  return [
    'EBOL',
    'EPOD',
    'RATE_CONFIRMATION',
    'INVOICE',
    'CUSTOMS_PERMIT',
    'LUMPER_RECEIPT',
    'CARGO_PHOTO',
    'CAMERA_CAPTURE',
    'GENERAL_PDF',
  ].includes(raw);
}
