"""Trucker OS (trucker-ye.online) — Phase 3 Autonomous AI Agents Service.

Implements 4 autonomous bilingual (Arabic RTL / English LTR) logistics agents:
- Atlas: Outbound driver voice/SMS check-calls, ETA drift & border delay triage
- Nova: Inbound shipper concierge for instant multi-currency lane quotes & status lookup
- Mercury: Spot-rate carrier negotiation enforcing a hard >=10.0% broker margin guardrail
- Sentinel: GPT-4o Vision OCR auditor for container seals, cargo securement & lumper receipts
"""

from __future__ import annotations

import json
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
# 1. Atlas — Outbound Driver Voice/SMS Check-Call Agent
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


def run_atlas_check_call(req: AtlasCheckCallRequest) -> dict[str, Any]:
    """Generate bilingual outbound check-call prompt and triage driver delay/breakdown responses."""
    eta_drift_hours = round(req.gps_estimated_eta_hours - req.scheduled_eta_hours, 2)
    transcript = (req.driver_transcript or "").lower()

    delay_keywords = (
        "breakdown",
        "puncture",
        "customs",
        "border",
        "queue",
        "accident",
        "عطل",
        "بنشر",
        "جمارك",
        "منفذ",
        "تأخير",
        "حادث",
    )
    detected_flags = [kw for kw in delay_keywords if kw in transcript]

    if any(k in detected_flags for k in ("breakdown", "accident", "عطل", "حادث")):
        severity = "CRITICAL_ESCALATE_DISPATCHER"
    elif eta_drift_hours > 2.0 or detected_flags:
        severity = "DELAY_WARNING"
    else:
        severity = "ON_SCHEDULE"

    if req.locale == LocaleCode.AR:
        outbound_script = (
            f"مرحباً {req.driver_name}، معك أطلس من غرفة عمليات تراكر بخصوص الشحنة {req.shipment_ref}. "
            f"آخر موقع مسجل بالقرب من {req.last_location_label}. هل الوصول خلال "
            f"{req.gps_estimated_eta_hours:.1f} ساعة مؤكد أم يوجد تأخير في الطريق أو المنفذ؟"
        )
    else:
        outbound_script = (
            f"Hello {req.driver_name}, this is Atlas from Trucker Dispatch checking on shipment "
            f"{req.shipment_ref} near {req.last_location_label}. Please confirm if your ETA of "
            f"{req.gps_estimated_eta_hours:.1f} hours is on track or if you have any road or customs delay."
        )

    return {
        "agent": "ATLAS",
        "shipment_ref": req.shipment_ref,
        "channel": req.channel,
        "locale": req.locale.value,
        "eta_drift_hours": eta_drift_hours,
        "detected_incident_keywords": detected_flags,
        "triage_status": severity,
        "requires_human_dispatcher": severity != "ON_SCHEDULE",
        "outbound_script": outbound_script,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
    }


# ==============================================================================
# 2. Nova — Inbound Shipper Concierge Agent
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
# 3. Mercury — Spot-Rate Negotiation Agent (>= 10% Broker Margin Guardrail)
# ==============================================================================


class MercuryNegotiationRequest(BaseModel):
    shipment_ref: str = Field(..., min_length=3, max_length=40)
    shipper_sell_rate_cents: int = Field(..., gt=0, description="Agreed shipper invoice rate in USD cents")
    carrier_ask_cents: int = Field(..., gt=0, description="Carrier initial or counter quote in USD cents")
    negotiation_round: int = Field(default=1, ge=1, le=5)
    target_margin_bps: int = Field(default=1_500, ge=1_000, le=4_000)
    locale: LocaleCode = LocaleCode.AR


def run_mercury_negotiation(req: MercuryNegotiationRequest) -> dict[str, Any]:
    """Autonomous spot-rate negotiation enforcing a hard >= 10.0% (1000 bps) broker margin floor."""
    # Hard guardrail: broker must retain AT LEAST 10.0% gross margin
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
        # Step smoothly from target buy up toward max ceiling across rounds 1..3 without EVER breaching 10% floor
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
            reply = f"تم قبول عرضكم بقيمة ${offer_usd:,.2f} للشحنة {req.shipment_ref}. جاري إصدار أمر التحميل."
        elif decision == "COUNTER_OFFER":
            reply = (
                f"شكراً لعرضكم على الشحنة {req.shipment_ref}. يمكننا اعتماد سعر مضمون قدره "
                f"${offer_usd:,.2f} مع خيار سلفة الوقود 40% والسداد السريع."
            )
        else:
            reply = (
                f"نعتذر، السعر المطلوب يتجاوز الحد الأقصى المعتمد للشحنة {req.shipment_ref}. "
                f"أقصى عرض نهائي متاح هو ${offer_usd:,.2f}."
            )
    else:
        if decision == "ACCEPT_CARRIER_BID":
            reply = f"Accepted your rate of ${offer_usd:,.2f} for shipment {req.shipment_ref}. Dispatching rate confirmation."
        elif decision == "COUNTER_OFFER":
            reply = (
                f"Thank you for quoting {req.shipment_ref}. We can lock in ${offer_usd:,.2f} "
                f"immediately with 40% fuel advance and QuickPay eligibility."
            )
        else:
            reply = (
                f"We cannot clear that ask on {req.shipment_ref} due to lane margin limits. "
                f"Our firm ceiling is ${offer_usd:,.2f}."
            )

    return {
        "agent": "MERCURY",
        "shipment_ref": req.shipment_ref,
        "decision": decision,
        "negotiation_round": req.negotiation_round,
        "shipper_sell_rate_cents": req.shipper_sell_rate_cents,
        "carrier_ask_cents": req.carrier_ask_cents,
        "counter_or_accepted_cents": offer_cents,
        "max_carrier_buy_ceiling_cents": max_carrier_buy_cents,
        "projected_broker_margin_cents": req.shipper_sell_rate_cents - offer_cents,
        "projected_broker_margin_pct": round(final_margin_bps / 100.0, 2),
        "margin_guardrail_enforced": final_margin_bps >= MIN_BROKER_MARGIN_BPS,
        "message": reply,
    }


# ==============================================================================
# 4. Sentinel — GPT-4o Vision OCR Auditor (Seals, Securement, Lumper Receipts)
# ==============================================================================


class SentinelAuditRequest(BaseModel):
    shipment_ref: str = Field(..., min_length=3, max_length=40)
    audit_type: str = Field(..., pattern="^(SEAL_VERIFICATION|CARGO_SECUREMENT|LUMPER_RECEIPT)$")
    image_url: str | None = Field(default=None, max_length=1024)
    expected_seal_number: str | None = Field(default=None, max_length=64)
    ocr_extracted_text: str | None = Field(default=None, max_length=2000)
    max_approved_lumper_cents: int = Field(default=35_000, ge=0)
    locale: LocaleCode = LocaleCode.EN


async def _call_gpt4o_vision_if_configured(req: SentinelAuditRequest) -> str | None:
    """Invoke GPT-4o Vision API when AI_PROVIDER_API_KEY and image_url are present."""
    api_key = os.getenv("AI_PROVIDER_API_KEY", "").strip()
    if not api_key or api_key.startswith("REPLACE_") or not req.image_url:
        return None

    prompt = (
        f"You are Sentinel, a freight audit vision system performing {req.audit_type} "
        f"for shipment {req.shipment_ref}. Extract exact seal numbers, strap/securement issues, "
        f"or lumper receipt USD totals as concise plain text."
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
    """Audit container seals, cargo securement, and lumper receipts via GPT-4o Vision + rules."""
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

    elif req.audit_type == "CARGO_SECUREMENT":
        lower_text = source_text.lower()
        hazard_terms = ("unstrapped", "loose", "damaged", "shifted", "missing lock", "غير مربوط", "تالف")
        hazards = [term for term in hazard_terms if term in lower_text]
        passed = len(hazards) == 0 and len(lower_text) > 0
        findings = {"hazards_detected": hazards, "securement_verified": passed}
        if not passed:
            anomaly_reason = "SECUREMENT_HAZARD_DETECTED" if hazards else "NO_VISUAL_EVIDENCE"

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

    return {
        "agent": "SENTINEL",
        "shipment_ref": req.shipment_ref,
        "audit_type": req.audit_type,
        "vision_provider": "GPT-4O_VISION_LIVE" if used_live_vision else "DETERMINISTIC_OCR_AUDITOR",
        "audit_passed": passed,
        "anomaly_code": anomaly_reason,
        "findings": findings,
        "audited_at": datetime.now(timezone.utc).isoformat(),
    }


# ==============================================================================
# FastAPI Routes
# ==============================================================================


@router.post("/atlas/check-call")
async def atlas_check_call_endpoint(body: AtlasCheckCallRequest) -> dict[str, Any]:
    """Trigger Atlas outbound driver voice/SMS check-call evaluation."""
    return run_atlas_check_call(body)


@router.post("/nova/concierge")
async def nova_concierge_endpoint(
    body: NovaConciergeRequest,
    session: AsyncSession = Depends(get_async_session),
) -> dict[str, Any]:
    """Nova inbound shipper concierge providing instant Yemen/GCC corridor quotes in 4 currencies."""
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
            f"أهلاً بك في خدمة نوفا من تراكر. التقدير الفوري لمسار {origin.name_ar} ← {dest.name_ar} "
            f"({road_km} كم، {body.truck_type.value}) هو {display_quote} "
            f"{'شامل رسوم التخليص الحدودي' if cross_border else 'للنقل الداخلي'}."
        )
    else:
        reply = (
            f"Welcome to Trucker Nova Concierge. Instant quote for {origin.name_en} -> {dest.name_en} "
            f"({road_km} km, {body.truck_type.value}) is {display_quote} "
            f"{'(includes GCC cross-border clearance buffer)' if cross_border else '(domestic corridor)'}."
        )

    return {
        "agent": "NOVA",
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
    """Mercury autonomous spot-rate negotiator with hard >= 10% broker margin guardrail."""
    return run_mercury_negotiation(body)


@router.post("/sentinel/audit-vision")
async def sentinel_vision_audit_endpoint(body: SentinelAuditRequest) -> dict[str, Any]:
    """Sentinel GPT-4o Vision OCR auditor for container seals, cargo securement, and lumper receipts."""
    return await run_sentinel_vision_audit(body)
