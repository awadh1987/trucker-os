/**
 * Trucker OS (trucker-ye.online) — API v2 Handlers for Humanized AI Assistant,
 * Bilingual Voice Customer Service, Permission-Checked Execution & Domain Hierarchy Context.
 */

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  CURRENCY_CODES,
  RESERVED_APP_SLUGS,
  RESERVED_SYSTEM_SUBDOMAINS,
  SUBDOMAIN_ROUTE_MAP,
  buildWhatsAppDeepLink,
  formatCurrencyFromUsdCents,
  resolveHostContext,
  type CurrencyCode,
  type LocaleCode,
} from '@trucker-os/shared-contracts';
import {
  AI_AGENT_PERSONAS,
  getContextualQuickPrompts,
  runPlatformAiAssistant,
  type AiAgentId,
  type AiConversationTurnInput,
  type AiExecutableActionType,
} from './aiAssistantEngine';
import { extractClientIp, getRequestUser } from './adminRbac';
import { appendAdminAuditLog, getAdminStore } from './adminStore';
import { dispatchPlatformNotification } from './commsEngine';
import { getStore } from './mockStore';
import { findShipmentByAnyIdentifier, recordAuditEvent } from './operationsEngine';

const SUPPORT_PHONE = '+967777100200';
const SUPPORT_EMAIL = 'support@trucker-ye.online';

function parseCurrency(raw: unknown): CurrencyCode {
  const upper = String(raw || 'USD').toUpperCase();
  return (CURRENCY_CODES as readonly string[]).includes(upper) ? (upper as CurrencyCode) : 'USD';
}

function parseLocale(raw: unknown): LocaleCode {
  return String(raw || 'ar').toLowerCase() === 'en' ? 'en' : 'ar';
}

export async function handleAiGet(req: NextRequest, path: string[]): Promise<NextResponse> {
  const sub = path.slice(1).join('/');
  const user = getRequestUser(req);

  // GET /api/v2/ai/personas or /api/v2/ai-agents/personas
  if (sub === 'personas' || sub === '') {
    const pagePath = req.nextUrl.searchParams.get('pagePath') || '/';
    return NextResponse.json({
      personas: Object.values(AI_AGENT_PERSONAS),
      quick_prompts: getContextualQuickPrompts({
        pagePath,
        role: user?.role,
        activeRole: user?.active_role,
      }),
      support: {
        phone: SUPPORT_PHONE,
        email: SUPPORT_EMAIL,
        hours: '24/7 Yemen & GCC Dispatch',
      },
      gemini_configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  }

  // GET /api/v2/ai/domain-context — inspect live host/subdomain resolution & reserved routes
  if (sub === 'domain-context') {
    const hostHeader = req.headers.get('x-forwarded-host') || req.headers.get('host');
    const previewSub = req.nextUrl.searchParams.get('subdomain');
    const resolved = resolveHostContext(hostHeader, previewSub);
    return NextResponse.json({
      resolved,
      subdomain_map: SUBDOMAIN_ROUTE_MAP,
      reserved_subdomains: [...RESERVED_SYSTEM_SUBDOMAINS],
      reserved_slug_count: RESERVED_APP_SLUGS.size,
    });
  }

  return NextResponse.json({ detail: `Unknown AI GET route: /api/v2/${path.join('/')}` }, { status: 404 });
}

export async function handleAiPost(
  req: NextRequest,
  path: string[],
  body: Record<string, unknown>
): Promise<NextResponse> {
  const sub = path.slice(1).join('/');
  const user = getRequestUser(req);
  const clientIp = extractClientIp(req);

  // POST /api/v2/ai/assistant — Searcher, 4-Currency Analyzer, Thinking Trace & Action Preview
  if (sub === 'assistant' || sub === 'chat' || sub === '') {
    const message = String(body.message || '').trim();
    if (!message) {
      return NextResponse.json(
        { detail: 'Please enter or speak a message for the Trucker OS AI Assistant.' },
        { status: 400 }
      );
    }

    const locale = parseLocale(body.locale);
    const currency = parseCurrency(body.currency);
    const preferredAgentRaw = String(body.preferredAgent || body.agent || 'AUTO').toUpperCase();
    const preferredAgent: AiAgentId =
      preferredAgentRaw === 'ATLAS' ||
      preferredAgentRaw === 'NOVA' ||
      preferredAgentRaw === 'MERCURY' ||
      preferredAgentRaw === 'SENTINEL'
        ? preferredAgentRaw
        : 'AUTO';

    const pagePath = typeof body.pagePath === 'string' ? body.pagePath.slice(0, 120) : '/';
    const voiceMode = Boolean(body.voiceMode);
    const rawHistory = Array.isArray(body.history) ? body.history : [];
    const history: AiConversationTurnInput[] = rawHistory
      .slice(-6)
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item) => ({
        role: item.role === 'assistant' ? 'assistant' : 'user',
        text: String(item.text || '').slice(0, 400),
      }));

    const turn = await runPlatformAiAssistant({
      message,
      locale,
      currency,
      preferredAgent,
      pagePath,
      voiceMode,
      history,
      user,
    });

    return NextResponse.json(turn, { status: 200 });
  }

  // POST /api/v2/ai/execute — Human-in-the-Loop Confirm & Execute Gate
  if (sub === 'execute') {
    if (body.confirmed !== true) {
      return NextResponse.json(
        {
          detail:
            'Human-in-the-loop guardrail: state-changing AI actions require explicit confirmed=true approval.',
          requires_confirmation: true,
        },
        { status: 400 }
      );
    }

    const actionType = String(body.actionType || '').toUpperCase() as AiExecutableActionType;
    const payload =
      body.payload && typeof body.payload === 'object'
        ? (body.payload as Record<string, unknown>)
        : {};
    const locale = parseLocale(body.locale);
    const currency = parseCurrency(body.currency);
    const store = getStore();
    const adminStore = getAdminStore();

    const actorName = user ? user.full_name_en || user.full_name_ar : 'Guest Customer';
    const actorRole = user ? user.role : 'GUEST';
    const actorUserId = user ? user.id : 'guest-session';

    // 1. Create 24/7 Support Ticket or Emergency/Dispute Escalation
    if (actionType === 'CREATE_SUPPORT_TICKET' || actionType === 'ESCALATE_HUMAN_DISPATCH') {
      const isEscalation = actionType === 'ESCALATE_HUMAN_DISPATCH';
      const shipmentId = String(payload.shipmentId || 'shp-001');
      const shipment = findShipmentByAnyIdentifier(shipmentId) || store.shipments[0];
      const summaryText = String(payload.summary || 'Customer service request from AI Concierge')
        .trim()
        .slice(0, 500);
      const refCode = `${isEscalation ? 'ESC' : 'TKT'}-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const nowIso = new Date().toISOString();

      const ticketRecord = {
        id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
        referenceCode: refCode,
        kind: (payload.kind === 'DISPUTE_EPOD' ? 'DISPUTE_EPOD' : 'DISPUTE_DETENTION') as
          | 'DISPUTE_EPOD'
          | 'DISPUTE_DETENTION',
        targetType: 'SHIPMENT' as const,
        targetId: shipment?.id || 'shp-001',
        targetLabelEn: shipment ? `${shipment.ref} · ${shipment.route}` : 'General Customer Support',
        targetLabelAr: shipment ? `${shipment.ref} · ${shipment.routeAr || shipment.route}` : 'خدمة العملاء العامة',
        reportedBy: `${actorName} (AI Concierge)`,
        severity: (isEscalation ? 'CRITICAL' : 'HIGH') as 'CRITICAL' | 'HIGH',
        status: 'OPEN' as const,
        summaryEn: summaryText,
        summaryAr: summaryText,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      adminStore.disputes.unshift(ticketRecord);

      dispatchPlatformNotification({
        recipientRoleScope: isEscalation ? 'SUPER_ADMIN' : 'ADMIN',
        category: isEscalation ? 'TELEMETRY_EXCEPTION' : 'ADMIN_GOVERNANCE',
        priority: isEscalation ? 'CRITICAL' : 'HIGH',
        titleEn: isEscalation
          ? `CRITICAL Dispatch Escalation — ${refCode}`
          : `New 24/7 Support Ticket — ${refCode}`,
        titleAr: isEscalation
          ? `تصعيد طوارئ عاجل لغرفة العمليات — ${refCode}`
          : `تذكرة خدمة عملاء جديدة — ${refCode}`,
        bodyEn: `${actorName}: ${summaryText}`,
        bodyAr: `${actorName}: ${summaryText}`,
        deepLink: '/platform-admin',
        operationId: shipment?.id,
        channels: ['IN_APP', 'WHATSAPP', 'EMAIL'],
        whatsappPhone: SUPPORT_PHONE,
        emailTo: SUPPORT_EMAIL,
      });

      appendAdminAuditLog({
        actorUserId,
        actorName,
        actorRole,
        tenantSlug: user?.tenant_slug,
        scope: 'PLATFORM_ADMIN',
        action: isEscalation ? 'AI_HUMAN_DISPATCH_ESCALATED' : 'AI_SUPPORT_TICKET_CREATED',
        targetType: 'SUPPORT_TICKET',
        targetId: refCode,
        summaryEn: `Confirmed AI action created ${refCode}: ${summaryText.slice(0, 120)}`,
        summaryAr: `تم إنشاء ${refCode} بتأكيد المستخدم: ${summaryText.slice(0, 120)}`,
        twoFactorVerified: false,
        clientIp,
      });

      const whatsappUrl = buildWhatsAppDeepLink({
        phone: SUPPORT_PHONE,
        locale,
        operationRef: refCode,
        customNote: summaryText.slice(0, 140),
      });

      return NextResponse.json(
        {
          ok: true,
          actionType,
          referenceCode: refCode,
          ticket: ticketRecord,
          whatsappUrl,
          messageEn: isEscalation
            ? `Escalation ${refCode} is now live with our 24/7 Dispatch & Super Admin desk.`
            : `Support ticket ${refCode} has been created and assigned to our 24/7 Customer Care team.`,
          messageAr: isEscalation
            ? `تم تسجيل التصعيد العاجل ${refCode} وإشعار غرفة العمليات والإدارة العليا فوراً.`
            : `تم فتح تذكرة الدعم ${refCode} وإحالتها لفريق خدمة العملاء على مدار الساعة.`,
        },
        { status: 201 }
      );
    }

    // 2. Trigger Atlas Driver Check-Call (Rest-Window & RBAC Aware)
    if (actionType === 'TRIGGER_ATLAS_CHECK_CALL') {
      const shipmentId = String(payload.shipmentId || 'shp-001');
      const shipment = findShipmentByAnyIdentifier(shipmentId);
      if (!shipment) {
        return NextResponse.json({ detail: 'Target shipment not found for Atlas check-call.' }, { status: 404 });
      }

      if (
        user &&
        !['CARRIER', 'DRIVER', 'BROKER', 'ADMIN'].includes(user.active_role) &&
        user.role !== 'SUPER_ADMIN' &&
        user.role !== 'PLATFORM_OPS'
      ) {
        return NextResponse.json(
          { detail: 'Forbidden: Only Carrier, Driver, Broker, or Ops roles may trigger Atlas driver check-calls.' },
          { status: 403 }
        );
      }

      const deferred = Boolean(payload.deferredForRestWindow);
      const evt = recordAuditEvent({
        shipmentId: shipment.id,
        eventType: 'CHECKPOINT',
        actorName: `Atlas AI (${actorName})`,
        actorRole,
        titleEn: deferred
          ? 'Atlas Check-Call Queued (Driver Rest Window Protected)'
          : 'Atlas Hands-Free Driver Check-Call Logged',
        titleAr: deferred
          ? 'تمت جدولة متابعة أطلس (حماية وقت راحة السائق)'
          : 'تم تسجيل متابعة أطلس الصوتية الآمنة للسائق',
        notes: deferred
          ? 'Deferred to 05:00 AST to respect 22:00–05:00 driver rest policy.'
          : 'Voice-safe ETA & corridor welfare check logged with zero driver typing required.',
      });

      dispatchPlatformNotification({
        recipientRoleScope: 'CARRIER',
        category: 'SHIPMENT_MILESTONE',
        priority: 'NORMAL',
        titleEn: `Atlas Check-Call · ${shipment.ref}`,
        titleAr: `متابعة أطلس · ${shipment.ref}`,
        bodyEn: evt.titleEn,
        bodyAr: evt.titleAr,
        deepLink: `/shipments/${shipment.id}`,
        operationId: shipment.id,
        channels: ['IN_APP', 'WHATSAPP'],
      });

      return NextResponse.json(
        {
          ok: true,
          actionType,
          auditEvent: evt,
          messageEn: deferred
            ? `Atlas queued a silent check-call for ${shipment.ref} at 05:00 AST to protect driver rest.`
            : `Atlas logged a hands-free check-call on ${shipment.ref} and notified dispatch.`,
          messageAr: deferred
            ? `قام أطلس بجدولة متابعة صامتة للشحنة ${shipment.ref} الساعة 05:00 صباحاً حمايةً لراحة السائق.`
            : `قام أطلس بتسجيل المتابعة الصوتية للشحنة ${shipment.ref} وإشعار غرفة الإرسال.`,
        },
        { status: 201 }
      );
    }

    // 3. Submit Confirmed Carrier Bid (Strict Carrier/Broker RBAC + Integer Cents)
    if (actionType === 'SUBMIT_DRAFT_BID') {
      if (!user) {
        return NextResponse.json(
          { detail: 'Authentication required to submit a carrier freight bid.' },
          { status: 401 }
        );
      }
      const allowedBid =
        user.active_role === 'CARRIER' ||
        user.active_role === 'DRIVER' ||
        user.active_role === 'BROKER' ||
        user.role === 'SUPER_ADMIN';
      if (!allowedBid) {
        return NextResponse.json(
          { detail: 'Forbidden: Only Carrier, Fleet, Hybrid, or Broker roles can submit freight bids.' },
          { status: 403 }
        );
      }

      const shipmentId = String(payload.shipmentId || '');
      const shipment = findShipmentByAnyIdentifier(shipmentId);
      if (!shipment) {
        return NextResponse.json({ detail: 'Target shipment not found.' }, { status: 404 });
      }

      const amountUsdCents = Math.round(Number(payload.amountUsdCents) || 0);
      if (!Number.isSafeInteger(amountUsdCents) || amountUsdCents < 5000 || amountUsdCents > 50_000_000) {
        return NextResponse.json({ detail: 'Invalid bid amount in integer USD cents.' }, { status: 400 });
      }

      const bidId = `bid-ai-${crypto.randomUUID().slice(0, 8)}`;
      const nowIso = new Date().toISOString();

      store.bids.unshift({
        id: bidId,
        shipmentId: shipment.id,
        carrierSlug: user.tenant_slug,
        carrierNameEn: user.tenant_name_en,
        carrierNameAr: user.tenant_name_ar,
        truckPlate: store.trucks.find((t) => t.carrier_slug === user.tenant_slug)?.plate || 'YE-FLEET-01',
        offeredRateCents: amountUsdCents,
        transitHoursEstimate: Math.max(6, Math.round((shipment.distanceKm || 380) / 50)),
        notes: 'Submitted via Mercury AI Assistant with explicit human confirmation.',
        status: 'SUBMITTED',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      shipment.bids = (shipment.bids || 0) + 1;

      const formattedEn = formatCurrencyFromUsdCents(amountUsdCents, currency, 'en', store.fxRates);
      const formattedAr = formatCurrencyFromUsdCents(amountUsdCents, currency, 'ar', store.fxRates);

      dispatchPlatformNotification({
        recipientRoleScope: 'SHIPPER',
        category: 'MARKETPLACE_BID',
        priority: 'HIGH',
        titleEn: `New Confirmed Carrier Bid on ${shipment.ref} (${formattedEn})`,
        titleAr: `عرض سعر مؤكد جديد على ${shipment.ref} (${formattedAr})`,
        bodyEn: `${user.tenant_name_en} submitted a verified bid of ${formattedEn}.`,
        bodyAr: `قدمت ${user.tenant_name_ar} عرض سعر موثق بقيمة ${formattedAr}.`,
        deepLink: `/shipments/${shipment.id}`,
        operationId: shipment.id,
        channels: ['IN_APP', 'WHATSAPP'],
      });

      return NextResponse.json(
        {
          ok: true,
          actionType,
          bidId,
          amountUsdCents,
          messageEn: `Confirmed carrier bid (${formattedEn}) submitted on ${shipment.ref}.`,
          messageAr: `تم إرسال عرض السعر المؤكد (${formattedAr}) على الشحنة ${shipment.ref} بنجاح.`,
        },
        { status: 201 }
      );
    }

    return NextResponse.json({ detail: `Unsupported executable AI action: ${actionType}` }, { status: 400 });
  }

  return NextResponse.json({ detail: `Unknown AI POST route: /api/v2/${path.join('/')}` }, { status: 404 });
}
