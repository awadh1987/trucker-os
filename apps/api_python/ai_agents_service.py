"""Trucker OS (trucker-ye.online) — Humanized Autonomous AI Agents Service.

Implements 4 warm, practical, bilingual (Arabic RTL / English LTR) logistics agents
tailored to Yemen (all 22 governorates) & 6-country GCC overland freight operations:
- Atlas: Outbound driver voice/SMS check-calls, ETA drift, quiet/rest-window respect & hands-free safety
- Nova: Inbound shipper & 24/7 customer service concierge with 4-currency lane quotes & ticket triage
- Mercury: Spot-rate carrier negotiation enforcing a hard >=10.0% broker margin guardrail & strict confidentiality
- Sentinel: Vision/OCR auditor for container seals, cargo securement, eBOL/ePOD, OS&D & lumper receipts
"""

from __future__ import annotations

import os
import re
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Final

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api_python.currency_and_accounting_v2 import (
    MultiCurrencyFxService,
    format_currency_from_usd_cents,
)
from apps.api_python.models import CurrencyCode, LocaleCode, TruckType, get_async_session
from apps.api_python.routers_search_engine import GAZETTEER_BY_CODE, haversine_km

router = APIRouter(prefix="/v2/ai-agents", tags=["Autonomous AI Agents"])

MIN_BROKER_MARGIN_BPS: Final[int] = 1_000  # 10.0% hard minimum broker margin guardrail
OPENAI_CHAT_COMPLETIONS_URL: Final[str] = "https://api.openai.com/v1/chat/completions"

AGENT_PERSONAS: Final[dict[str, dict[str, Any]]] = {
    "ATLAS": {
        "name_en": "Atlas — Driver & Dispatch Care",
        "name_ar": "أطلس — رفيق السائق وغرفة التشغيل",
        "tone": "Warm, calm, hands-free safe, concise. Respects driver rest/quiet windows (22:00–05:00 local) and never asks drivers to type while driving.",
        "safety_rules": [
            "Never ask a driver to type or take photos while in motion.",
            "Respect quiet rest hours unless an emergency/breakdown is flagged.",
            "Escalate breakdowns, accidents, or customs holds immediately to human dispatch.",
        ],
    },
    "NOVA": {
        "name_en": "Nova — Shipper & 24/7 Customer Concierge",
        "name_ar": "نوفا — مستشارة الشاحنين وخدمة العملاء 24/7",
        "tone": "Welcoming, clear, solution-oriented. Explains 4-currency rates (USD, SAR, YER Aden, YER Sana'a), tracking tokens, escrow, and ePOD calmly.",
        "safety_rules": [
            "Never leak carrier net payouts or internal broker margin floors to shippers.",
            "Require explicit confirmation before creating tickets or state-changing actions.",
        ],
    },
    "MERCURY": {
        "name_en": "Mercury — Spot-Rate & Booking Negotiator",
        "name_ar": "ميركوري — مفاوض الأسعار والحجز الفوري",
        "tone": "Fair, transparent, respectful of carrier fuel & terrain costs while enforcing >=10% margin floor internally.",
        "safety_rules": [
            "Enforce integer-cent accounting and >=1000 bps broker margin floor.",
            "Never reveal internal margin ceiling/floor figures to counterparties.",
        ],
    },
    "SENTINEL": {
        "name_en": "Sentinel — Compliance, Seal & ePOD Vision Auditor",
        "name_ar": "سنتينل — مدقق الأختام والمستندات وإثبات التسليم",
        "tone": "Precise, helpful, non-accusatory. Guides drivers/warehouses to capture clear photos when parked safely and escalates mismatches to human trust ops.",
        "safety_rules": [
            "Escalate seal mismatches, OS&D damage, or unreadable receipts to human review.",
            "Never release escrow automatically on low-confidence OCR checks.",
        ],
    },
}

TRUCK_RATE_PER_KM_CENTS: Final[dict[TruckType, int]] = {
    TruckType.DYNA_LIGHT_TRUCK: 140,
    TruckType.DRY_BOX_VAN: 210,
    TruckType.FLATBED_12M: 250,
    TruckType.CURTAINSIDER: 255,
    TruckType.CONTAINER_CHASSIS_20FT: 240,
    TruckType.CONTAINER_CHASSIS_40FT: 290,
    TruckType.REEFER_CHILLED: 330,
    TruckType.REEFER_FROZEN: 360,
    TruckType.FUEL_TANKER: 340,
    TruckType.WATER_TANKER: 230,
    TruckType.TIPPER_DUMP: 260,
    TruckType.LOWBED_HEAVY: 440,
}


# ==============================================================================
# 1. Atlas — Humanized Outbound Driver Voice/SMS Check-Call Agent
# ==============================================================================


class AtlasCheckCallRequest(BaseModel):
    shipment_ref: str = Field(..., min_length=3, max_length=40)
    driver_name: str = Field(..., min_length=2, max_length=120)
    driver_phone_e164: str = Field(..., min_length=7, max_length=32)
    channel: str = Field(default="VOICE", pattern="^(VOICE|SMS|WHATSAPP)$")
    locale: LocaleCode = LocaleCode.AR
    scheduled_eta_hours: float = Field(..., ge=0.0)
    gps_estimated_eta_hours: float = Field(..., ge=0.0)
    last_location_label: str = Field(..., min_length=2, max_length=160)
    driver_transcript: str | None = Field(default=None, max_length=1000)
    driver_local_hour: int | None = Field(default=None, ge=0, le=23)


def run_atlas_check_call(req: AtlasCheckCallRequest) -> dict[str, Any]:
    """Generate warm, hands-free safe bilingual driver check-call prompt and triage incidents."""
    eta_drift_hours = round(req.gps_estimated_eta_hours - req.scheduled_eta_hours, 2)
    transcript = (req.driver_transcript or "").lower()

    delay_keywords = (
        "breakdown",
        "puncture",
        "customs",
        "border",
        "queue",
        "accident",
        "emergency",
        "عطل",
        "بنشر",
        "جمارك",
        "منفذ",
        "تأخير",
        "حادث",
        "طوارئ",
    )
    detected_flags = [kw for kw in delay_keywords if kw in transcript]

    is_emergency = any(
        k in detected_flags for k in ("breakdown", "accident", "emergency", "عطل", "حادث", "طوارئ")
    )
    in_quiet_rest_window = req.driver_local_hour is not None and (
        req.driver_local_hour >= 22 or req.driver_local_hour < 5
    )

    if is_emergency:
        severity = "CRITICAL_ESCALATE_DISPATCHER"
    elif in_quiet_rest_window and eta_drift_hours <= 2.0 and not detected_flags:
        severity = "DEFERRED_REST_WINDOW"
    elif eta_drift_hours > 2.0 or detected_flags:
        severity = "DELAY_WARNING"
    else:
        severity = "ON_SCHEDULE"

    if req.locale == LocaleCode.AR:
        if severity == "DEFERRED_REST_WINDOW":
            outbound_script = (
                f"تم احترام فترة راحة الكابتن {req.driver_name} (الساعة {req.driver_local_hour}:00). "
                f"الشحنة {req.shipment_ref} تسير بانتظام قرب {req.last_location_label}، وسيُجدول الاتصال بعد انتهاء فترة الراحة."
            )
        else:
            outbound_script = (
                f"حياك الله كابتن {req.driver_name}، معك أطلس من غرفة عمليات تراكر بخصوص الشحنة {req.shipment_ref}. "
                f"سلامتك أولاً—رد بالصوت فقط ولا تكتب أثناء القيادة. نرى موقعك قرب {req.last_location_label}؛ "
                f"هل الوصول خلال {req.gps_estimated_eta_hours:.1f} ساعة مريح أم هناك ازدحام في المنفذ أو الطريق؟"
            )
    else:
        if severity == "DEFERRED_REST_WINDOW":
            outbound_script = (
                f"Respecting {req.driver_name}'s local rest window ({req.driver_local_hour}:00). "
                f"Shipment {req.shipment_ref} is tracking smoothly near {req.last_location_label}; check-call deferred until morning."
            )
        else:
            outbound_script = (
                f"Hi {req.driver_name}, this is Atlas at Trucker Dispatch checking in on {req.shipment_ref}. "
                f"Safety first—please stay hands-free and reply by voice only, no typing while driving. "
                f"We see you near {req.last_location_label}; does a {req.gps_estimated_eta_hours:.1f}-hour ETA still look comfortable, or is there any border or road delay?"
            )

    return {
        "agent": "ATLAS",
        "persona": AGENT_PERSONAS["ATLAS"],
        "shipment_ref": req.shipment_ref,
        "channel": req.channel,
        "locale": req.locale.value,
        "eta_drift_hours": eta_drift_hours,
        "detected_incident_keywords": detected_flags,
        "rest_window_respected": in_quiet_rest_window,
        "hands_free_safe": True,
        "triage_status": severity,
        "requires_human_dispatcher": severity in ("CRITICAL_ESCALATE_DISPATCHER", "DELAY_WARNING"),
        "outbound_script": outbound_script,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }


# ==============================================================================
# 2. Nova — Humanized Inbound Shipper & 24/7 Customer Service Concierge
# ==============================================================================


class NovaConciergeRequest(BaseModel):
    origin_hub_code: str = Field(..., min_length=3, max_length=24)
    destination_hub_code: str = Field(..., min_length=3, max_length=24)
    truck_type: TruckType = TruckType.FLATBED_12M
    cargo_weight_kg: int = Field(default=20_000, gt=0)
    currency: CurrencyCode = CurrencyCode.USD
    locale: LocaleCode = LocaleCode.AR
    shipper_message: str = Field(default="", max_length=600)


# ==============================================================================
# 3. Mercury — Humanized Spot-Rate Negotiator (>= 10% Margin Guardrail)
# ==============================================================================


class MercuryNegotiationRequest(BaseModel):
    shipment_ref: str = Field(..., min_length=3, max_length=40)
    shipper_sell_rate_cents: int = Field(..., gt=0, description="Agreed shipper invoice rate in USD cents")
    carrier_ask_cents: int = Field(..., gt=0, description="Carrier initial or counter quote in USD cents")
    negotiation_round: int = Field(default=1, ge=1, le=5)
    target_margin_bps: int = Field(default=1_500, ge=1_000, le=4_000)
    locale: LocaleCode = LocaleCode.AR
    viewer_role: str = Field(default="BROKER_AGENT", max_length=40)


def run_mercury_negotiation(req: MercuryNegotiationRequest) -> dict[str, Any]:
    """Spot-rate negotiation enforcing >=10.0% broker margin floor with strict counterparty confidentiality."""
    max_carrier_buy_cents = (req.shipper_sell_rate_cents * (10_000 - MIN_BROKER_MARGIN_BPS)) // 10_000
    target_buy_cents = (req.shipper_sell_rate_cents * (10_000 - req.target_margin_bps)) // 10_000

    achieved_margin_cents = req.shipper_sell_rate_cents - req.carrier_ask_cents
    achieved_margin_bps = (achieved_margin_cents * 10_000) // req.shipper_sell_rate_cents

    if req.carrier_ask_cents <= max_carrier_buy_cents and achieved_margin_bps >= MIN_BROKER_MARGIN_BPS:
        decision = "ACCEPT_CARRIER_BID"
        offer_cents = req.carrier_ask_cents
        final_margin_bps = achieved_margin_bps
    elif req.negotiation_round >= 4:
        decision = "WALK_AWAY_MARGIN_GUARDRAIL"
        offer_cents = max_carrier_buy_cents
        final_margin_bps = MIN_BROKER_MARGIN_BPS
    else:
        step_fraction = Decimal(req.negotiation_round) / Decimal(3)
        headroom = max_carrier_buy_cents - target_buy_cents
        proposed = target_buy_cents + int((Decimal(headroom) * step_fraction))
        offer_cents = min(proposed, max_carrier_buy_cents)
        decision = "COUNTER_OFFER"
        final_margin_bps = (
            (req.shipper_sell_rate_cents - offer_cents) * 10_000
        ) // req.shipper_sell_rate_cents

    assert final_margin_bps >= MIN_BROKER_MARGIN_BPS, "Broker margin guardrail violated"

    offer_usd = offer_cents / 100.0
    if req.locale == LocaleCode.AR:
        if decision == "ACCEPT_CARRIER_BID":
            reply = (
                f"أهلاً بك، تم اعتماد عرضكم العادل بقيمة ${offer_usd:,.2f} للشحنة {req.shipment_ref}. "
                f"نجهز لكم الآن أمر التحميل وخيار سلفة الوقود 40% فور الوصول لنقطة التحميل."
            )
        elif decision == "COUNTER_OFFER":
            reply = (
                f"نقدّر عرضكم على الشحنة {req.shipment_ref} وظروف الطريق. يمكننا التثبيت فوراً بسعر مضمون "
                f"${offer_usd:,.2f} مع ضمان مالي موثق وخيار سلفة الوقود 40% والسداد السريع."
            )
        else:
            reply = (
                f"شكراً لوقتكم على الشحنة {req.shipment_ref}. هذا السعر أعلى من ميزانية المسار المتاحة حالياً؛ "
                f"أفضل عرض نهائي يمكننا تثبيته هو ${offer_usd:,.2f}، ويسعدنا إبلاغكم بأي حمولة عودة مناسبة."
            )
    else:
        if decision == "ACCEPT_CARRIER_BID":
            reply = (
                f"Great—we've locked in your rate of ${offer_usd:,.2f} for {req.shipment_ref}. "
                f"Your rate confirmation is being prepared with 40% fuel advance eligibility at pickup."
            )
        elif decision == "COUNTER_OFFER":
            reply = (
                f"Thanks for quoting {req.shipment_ref}. We know corridor fuel and terrain costs matter—we can "
                f"confirm ${offer_usd:,.2f} right away with escrow protection, 40% fuel advance, and 48h QuickPay."
            )
        else:
            reply = (
                f"Thank you for quoting {req.shipment_ref}. That figure sits above our current lane budget; "
                f"our best firm rate is ${offer_usd:,.2f}, or we can connect you with human dispatch for backhaul options."
            )

    can_view_internal_margin = req.viewer_role.upper() in {
        "SUPER_ADMIN",
        "PLATFORM_OPS",
        "BROKER_AGENT",
        "ACCOUNTANT",
    }

    payload: dict[str, Any] = {
        "agent": "MERCURY",
        "persona": AGENT_PERSONAS["MERCURY"],
        "shipment_ref": req.shipment_ref,
        "decision": decision,
        "negotiation_round": req.negotiation_round,
        "counter_or_accepted_cents": offer_cents,
        "margin_guardrail_enforced": final_margin_bps >= MIN_BROKER_MARGIN_BPS,
        "message": reply,
    }
    if can_view_internal_margin:
        payload.update(
            {
                "shipper_sell_rate_cents": req.shipper_sell_rate_cents,
                "carrier_ask_cents": req.carrier_ask_cents,
                "max_carrier_buy_ceiling_cents": max_carrier_buy_cents,
                "projected_broker_margin_cents": req.shipper_sell_rate_cents - offer_cents,
                "projected_broker_margin_pct": round(final_margin_bps / 100.0, 2),
            }
        )
    return payload


# ==============================================================================
# 4. Sentinel — Humanized Vision OCR Auditor (Seals, Securement, eBOL/ePOD, Lumper)
# ==============================================================================


class SentinelAuditRequest(BaseModel):
    shipment_ref: str = Field(..., min_length=3, max_length=40)
    audit_type: str = Field(
        ...,
        pattern="^(SEAL_VERIFICATION|CARGO_SECUREMENT|LUMPER_RECEIPT|EBOL_EPOD_CHECK|OSD_CLAIM)$",
    )
    image_url: str | None = Field(default=None, max_length=1024)
    expected_seal_number: str | None = Field(default=None, max_length=64)
    ocr_extracted_text: str | None = Field(default=None, max_length=2000)
    max_approved_lumper_cents: int = Field(default=35_000, ge=0)
    locale: LocaleCode = LocaleCode.EN


async def _call_gpt4o_vision_if_configured(req: SentinelAuditRequest) -> str | None:
    """Invoke Vision API when AI_PROVIDER_API_KEY and image_url are present."""
    api_key = os.getenv("AI_PROVIDER_API_KEY", "").strip()
    if not api_key or api_key.startswith("REPLACE_") or not req.image_url:
        return None

    prompt = (
        f"You are Sentinel, a calm and accurate freight audit vision assistant performing {req.audit_type} "
        f"for shipment {req.shipment_ref}. Extract exact seal numbers, securement issues, eBOL/ePOD signatures, "
        f"OS&D damage notes, or lumper receipt USD totals as concise plain text."
    )
    payload = {
        "model": os.getenv("SENTINEL_VISION_MODEL", "gpt-4o"),
        "temperature": 0.0,
        "max_tokens": 300,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": req.image_url}},
                ],
            }
        ],
    }
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(
                OPENAI_CHAT_COMPLETIONS_URL,
                headers={"Authorization": f"Bearer {api_key}"},
                json=payload,
            )
            resp.raise_for_status()
            data = resp.json()
            return str(data["choices"][0]["message"]["content"])
    except Exception:
        return None


async def run_sentinel_vision_audit(req: SentinelAuditRequest) -> dict[str, Any]:
    """Audit seals, cargo securement, eBOL/ePOD, OS&D claims, and lumper receipts with human escalation."""
    vision_text = await _call_gpt4o_vision_if_configured(req)
    source_text = (vision_text or req.ocr_extracted_text or "").strip()
    used_live_vision = vision_text is not None

    findings: dict[str, Any] = {}
    passed = True
    anomaly_reason: str | None = None

    if req.audit_type == "SEAL_VERIFICATION":
        expected = (req.expected_seal_number or "").strip().upper()
        tokens = re.findall(r"[A-Z0-9-]{5,24}", source_text.upper())
        matched = bool(expected) and expected in source_text.upper()
        passed = matched
        findings = {
            "expected_seal_number": expected,
            "detected_tokens": tokens[:10],
            "seal_match": matched,
        }
        if not matched:
            anomaly_reason = "SEAL_MISMATCH_OR_UNREADABLE"

    elif req.audit_type in ("CARGO_SECUREMENT", "OSD_CLAIM"):
        lower_text = source_text.lower()
        hazard_terms = (
            "unstrapped",
            "loose",
            "damaged",
            "shifted",
            "missing lock",
            "shortage",
            "wet",
            "broken",
            "غير مربوط",
            "تالف",
            "نقص",
            "كسر",
        )
        hazards = [term for term in hazard_terms if term in lower_text]
        passed = len(hazards) == 0 and len(lower_text) > 0
        findings = {"hazards_detected": hazards, "securement_verified": passed}
        if not passed:
            anomaly_reason = "SECUREMENT_OR_OSD_ANOMALY" if hazards else "NO_VISUAL_EVIDENCE"

    elif req.audit_type == "EBOL_EPOD_CHECK":
        lower_text = source_text.lower()
        has_sig = any(
            k in lower_text for k in ("signed", "signature", "received", "توقيع", "تم الاستلام", "ختم")
        )
        passed = has_sig and len(lower_text) > 0
        findings = {"signature_detected": has_sig}
        if not passed:
            anomaly_reason = "SIGNATURE_OR_STAMP_NOT_CLEAR"

    else:  # LUMPER_RECEIPT
        amounts = re.findall(r"\$?\s*([0-9]+(?:\.[0-9]{1,2})?)", source_text)
        extracted_cents = int(round(float(amounts[-1]) * 100)) if amounts else 0
        within_limit = 0 < extracted_cents <= req.max_approved_lumper_cents
        passed = within_limit
        findings = {
            "extracted_lumper_cents": extracted_cents,
            "max_approved_lumper_cents": req.max_approved_lumper_cents,
            "within_policy_cap": within_limit,
        }
        if extracted_cents == 0:
            anomaly_reason = "RECEIPT_TOTAL_UNREADABLE"
        elif extracted_cents > req.max_approved_lumper_cents:
            anomaly_reason = "LUMPER_FEE_EXCEEDS_POLICY_CAP"

    if req.locale == LocaleCode.AR:
        guidance = (
            f"ممتاز! اجتازت الشحنة {req.shipment_ref} فحص {req.audit_type} بنجاح."
            if passed
            else f"يرجى التوقف بأمان وإعادة التقاط صورة أوضح أو تحويل الحالة ({anomaly_reason}) لفريق الامتثال البشري لمراجعة الشحنة {req.shipment_ref}."
        )
    else:
        guidance = (
            f"All clear—{req.shipment_ref} passed the {req.audit_type.replace('_', ' ').lower()} check."
            if passed
            else f"Please retake a clear photo once safely parked, or escalate ({anomaly_reason}) to our human trust team for {req.shipment_ref}."
        )

    return {
        "agent": "SENTINEL",
        "persona": AGENT_PERSONAS["SENTINEL"],
        "shipment_ref": req.shipment_ref,
        "audit_type": req.audit_type,
        "vision_provider": "VISION_LIVE" if used_live_vision else "DETERMINISTIC_OCR_AUDITOR",
        "audit_passed": passed,
        "requires_human_review": not passed,
        "anomaly_code": anomaly_reason,
        "findings": findings,
        "humanized_guidance": guidance,
        "audited_at": datetime.now(timezone.utc).isoformat(),
    }


# ==============================================================================
# FastAPI Routes
# ==============================================================================


@router.get("/personas")
async def list_agent_personas() -> dict[str, Any]:
    """Return humanized bilingual persona metadata for Atlas, Nova, Mercury, and Sentinel."""
    return {"agents": AGENT_PERSONAS}


@router.post("/atlas/check-call")
async def atlas_check_call_endpoint(body: AtlasCheckCallRequest) -> dict[str, Any]:
    """Trigger Atlas outbound driver voice/SMS check-call evaluation."""
    return run_atlas_check_call(body)


@router.post("/nova/concierge")
async def nova_concierge_endpoint(
    body: NovaConciergeRequest,
    session: AsyncSession = Depends(get_async_session),
) -> dict[str, Any]:
    """Nova inbound shipper & 24/7 customer concierge providing instant Yemen/GCC corridor quotes in 4 currencies."""
    origin = GAZETTEER_BY_CODE.get(body.origin_hub_code.strip().upper())
    dest = GAZETTEER_BY_CODE.get(body.destination_hub_code.strip().upper())
    if origin is None or dest is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Unknown origin_hub_code or destination_hub_code in Yemen/GCC gazetteer.",
        )

    straight_km = haversine_km(origin.latitude, origin.longitude, dest.latitude, dest.longitude)
    road_km = round(max(straight_km * 1.24, 45.0), 1)
    cross_border = origin.country_iso2 != dest.country_iso2
    rate_per_km_cents = TRUCK_RATE_PER_KM_CENTS.get(body.truck_type, 250)
    border_surcharge_cents = 45_000 if cross_border else 0
    estimated_rate_cents = int(round(road_km * rate_per_km_cents)) + border_surcharge_cents

    fx = await MultiCurrencyFxService.get_latest_rate_snapshot(session, body.currency)
    display_quote = format_currency_from_usd_cents(
        estimated_rate_cents, body.currency, fx.rate_per_usd, body.locale
    )

    if body.locale == LocaleCode.AR:
        reply = (
            f"أهلاً بك! معك نوفا من تراكر أُو إس. التقدير التقريبي لمسار {origin.name_ar} ← {dest.name_ar} "
            f"({road_km} كم، {body.truck_type.value}) هو {display_quote} "
            f"{'شامل تقدير التخليص الحدودي' if cross_border else 'للنقل الداخلي'}. "
            f"يمكنني تجهيز مسودة الشحنة أو ربطك فوراً بناقلين موثقين."
        )
    else:
        reply = (
            f"Hello! I'm Nova at Trucker OS. Your corridor estimate for {origin.name_en} → {dest.name_en} "
            f"({road_km} km, {body.truck_type.value}) is {display_quote} "
            f"{'(including cross-border customs buffer)' if cross_border else '(domestic corridor)'}. "
            f"I can draft this load or match you with verified carriers whenever you're ready."
        )

    return {
        "agent": "NOVA",
        "persona": AGENT_PERSONAS["NOVA"],
        "origin_hub": origin.code,
        "destination_hub": dest.code,
        "cross_border_corridor": cross_border,
        "estimated_road_km": road_km,
        "estimated_rate_cents": estimated_rate_cents,
        "currency": body.currency.value,
        "display_quote": display_quote,
        "reply": reply,
    }


@router.post("/mercury/negotiate")
async def mercury_negotiate_endpoint(body: MercuryNegotiationRequest) -> dict[str, Any]:
    """Mercury autonomous spot-rate negotiator with hard >= 10% broker margin guardrail & confidentiality."""
    return run_mercury_negotiation(body)


@router.post("/sentinel/audit-vision")
async def sentinel_vision_audit_endpoint(body: SentinelAuditRequest) -> dict[str, Any]:
    """Sentinel Vision OCR auditor for container seals, cargo securement, eBOL/ePOD, OS&D, and lumper receipts."""
    return await run_sentinel_vision_audit(body)
