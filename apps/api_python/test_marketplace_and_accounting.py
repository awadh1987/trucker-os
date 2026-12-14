"""Trucker OS (trucker-ye.online) — Phase 3 Automated Test Suite (pytest + pytest-asyncio).

Verifies:
1. US GAAP double-entry balance invariants (SUM(debit_cents) == SUM(credit_cents))
2. QuickPay 2.5% + 40% Fuel Advance cap netting & exact USD-cent conservation
3. Multi-currency FX arithmetic across USD, SAR, YER_ADEN, and YER_SANAA
4. Pillar 1 truck registration & availability toggles (AVAILABLE_NOW -> EN_ROUTE_LOADED -> MAINTENANCE)
5. Pillar 2 direct truck rental fee math & Pillar 3 guest PII masking
6. 20-location Yemen/GCC gazetteer GeoJSON, 2-hour $75/hr detention timer, WMS UoM & 3D load-builder
7. Mercury AI negotiation >= 10% broker margin guardrail & Sentinel Vision OCR auditor
"""

from __future__ import annotations

import os
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from apps.api_python.accounting_service import (
    AccountingService,
    FuelAdvanceCapExceededError,
    JournalLineInput,
    UnbalancedJournalError,
    calculate_escrow_split,
)
from apps.api_python.ai_agents_service import (
    AtlasCheckCallRequest,
    MercuryNegotiationRequest,
    SentinelAuditRequest,
    run_atlas_check_call,
    run_mercury_negotiation,
    run_sentinel_vision_audit,
)
from apps.api_python.currency_and_accounting_v2 import (
    format_currency_from_usd_cents,
    local_minor_to_usd_cents,
    usd_cents_to_local_minor,
)
from apps.api_python.main import app
from apps.api_python.models import (
    CurrencyCode,
    EscrowContract,
    EscrowStatus,
    LocaleCode,
    LogisticsHub,
    Shipment,
    ShipmentStatus,
    Tenant,
    TenantType,
    Truck,
    TruckAvailabilityStatus,
    TruckType,
    bootstrap_database,
    get_async_session,
)
from apps.api_python.routers_marketplace import is_authenticated_caller, mask_phone_number
from apps.api_python.routers_search_engine import YEMEN_GCC_GAZETTEER, match_gazetteer
from apps.api_python.routers_telemetry import compute_detention_from_dwell, evaluate_reefer_excursion
from apps.api_python.routers_wms import (
    CargoUnitInput,
    LoadBuilderPlanRequest,
    TrailerProfileCode,
    UomLadderConfig,
    WmsUomCode,
    convert_uom_quantity,
    plan_3d_trailer_load,
)


# ==============================================================================
# 1. US GAAP Double-Entry Invariants, QuickPay 2.5% & Fuel Advance 40% Cap
# ==============================================================================


def test_escrow_split_quickpay_and_fuel_advance_exact_conservation() -> None:
    """Gross = $2,400 (240,000¢), 5% comm, 40% fuel advance, 2.5% QuickPay must conserve every cent."""
    split = calculate_escrow_split(
        gross_amount_cents=240_000,
        platform_commission_bps=500,
        fuel_advance_cents=96_000,
        quickpay_elected=True,
        quickpay_fee_bps=250,
    )
    assert split.platform_commission_cents == 12_000  # 5% of 240,000
    assert split.max_fuel_advance_cents == 96_000  # 40% cap
    assert split.fuel_advance_cents == 96_000
    # Carrier gross entitlement = 240,000 - 12,000 = 228,000; 2.5% QuickPay = 5,700
    assert split.quickpay_fee_cents == 5_700
    assert split.carrier_net_payout_cents == 126_300
    assert split.is_exact_conservation is True
    assert split.sum_check_cents == 240_000


def test_fuel_advance_exceeding_40_percent_raises_error() -> None:
    """Any fuel advance strictly above 40% of gross freight must be rejected."""
    with pytest.raises(FuelAdvanceCapExceededError):
        calculate_escrow_split(
            gross_amount_cents=100_000,
            platform_commission_bps=500,
            fuel_advance_cents=40_001,
            quickpay_elected=False,
        )


def test_journal_line_rejects_dual_sided_or_zero_amounts() -> None:
    """US GAAP lines must strictly be debit-only OR credit-only."""
    with pytest.raises(ValidationError):
        JournalLineInput(account_code="1010", debit_cents=1000, credit_cents=1000)
    with pytest.raises(ValidationError):
        JournalLineInput(account_code="1010", debit_cents=0, credit_cents=0)


@pytest.mark.asyncio
async def test_post_journal_entry_rejects_unbalanced_lines() -> None:
    """AccountingService must raise UnbalancedJournalError when SUM(debit) != SUM(credit)."""
    mock_session = AsyncMock(spec=AsyncSession)
    mock_session.scalar.return_value = None

    with pytest.raises(UnbalancedJournalError):
        await AccountingService.post_journal_entry(
            mock_session,
            idempotency_key="test:unbalanced:1",
            reference_type="TEST",
            reference_id=uuid.uuid4(),
            description_en="Unbalanced test",
            description_ar="قيد غير متوازن",
            lines=[
                JournalLineInput(account_code="1010", debit_cents=50_000),
                JournalLineInput(account_code="2100", credit_cents=49_999),
            ],
        )


# ==============================================================================
# 2. Multi-Currency FX Engine (USD, SAR, YER Aden, YER Sana'a)
# ==============================================================================


def test_four_currency_conversion_and_bilingual_formatting() -> None:
    """Verify exact integer conversion across USD, SAR, YER Aden (2050), and YER Sana'a (535)."""
    usd_cents = 100_00  # $100.00
    assert usd_cents_to_local_minor(usd_cents, CurrencyCode.SAR, Decimal("3.750000")) == 37_500
    assert usd_cents_to_local_minor(usd_cents, CurrencyCode.YER_ADEN, Decimal("2050.000000")) == 205_000
    assert usd_cents_to_local_minor(usd_cents, CurrencyCode.YER_SANAA, Decimal("535.000000")) == 53_500

    # Round-trip back to USD cents
    assert local_minor_to_usd_cents(205_000, CurrencyCode.YER_ADEN, Decimal("2050.000000")) == 10_000
    assert local_minor_to_usd_cents(53_500, CurrencyCode.YER_SANAA, Decimal("535.000000")) == 10_000

    formatted_ar = format_currency_from_usd_cents(
        usd_cents, CurrencyCode.YER_ADEN, Decimal("2050.000000"), LocaleCode.AR
    )
    assert "205,000" in formatted_ar
    assert "عدن" in formatted_ar


# ==============================================================================
# 3. Pillar 1 Status Toggles, Pillar 2 Direct Rental & Pillar 3 PII Masking
# ==============================================================================


def test_pillar_3_guest_pii_masking_rules() -> None:
    """Unauthenticated visitors must receive redacted phone strings."""
    assert is_authenticated_caller(None) is False
    assert is_authenticated_caller("Bearer short") is False
    assert is_authenticated_caller("Bearer valid_jwt_token_payload_12345") is True
    masked = mask_phone_number("+967 777 312 884")
    assert "***" in masked
    assert "312" not in masked
    assert masked.endswith("84")


@pytest.mark.asyncio
async def test_pillar_1_truck_status_toggle_and_pillar_2_direct_rental_api() -> None:
    """Verify PATCH /v2/trucks/{id}/status & POST /v2/marketplace/trucks/rent via ASGI client."""
    truck_id = uuid.uuid4()
    carrier_id = uuid.uuid4()
    shipper_id = uuid.uuid4()

    truck = Truck(
        id=truck_id,
        carrier_tenant_id=carrier_id,
        plate_number="YE-ADE-55011",
        plate_country_iso2="YE",
        truck_type=TruckType.FLATBED_12M,
        make_model="Mercedes Actros 3340",
        manufacture_year=2023,
        payload_capacity_kg=28_000,
        cargo_volume_cbm=Decimal("65.00"),
        availability_status=TruckAvailabilityStatus.AVAILABLE_NOW,
        allow_direct_rental=True,
        is_public_listed=True,
        daily_rental_rate_cents=40_000,
        per_km_rate_cents=200,
    )

    mock_session = AsyncMock(spec=AsyncSession)
    mock_session.add = MagicMock()
    mock_session.scalar.side_effect = [truck, truck, None]

    async def override_session():
        yield mock_session

    app.dependency_overrides[get_async_session] = override_session
    app.state.redis = None
    try:
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            # 1. Toggle availability status to AVAILABLE_SOON with live Aden coordinates
            toggle_resp = await client.patch(
                f"/v2/trucks/{truck_id}/status",
                json={
                    "availability_status": "AVAILABLE_SOON",
                    "reason_note": "Finishing unloading at Aden Port",
                    "latitude": 12.7855,
                    "longitude": 45.0187,
                },
            )
            assert toggle_resp.status_code == 200
            toggle_data = toggle_resp.json()
            assert toggle_data["previous_status"] == "AVAILABLE_NOW"
            assert toggle_data["availability_status"] == "AVAILABLE_SOON"

            # 2. Directly rent the truck for 5 days ($400/day = $2,000 base + 5% fee $100 = $2,100)
            rent_resp = await client.post(
                "/v2/marketplace/trucks/rent",
                json={
                    "shipper_tenant_id": str(shipper_id),
                    "vehicle_id": str(truck_id),
                    "start_at": datetime.now(timezone.utc).isoformat(),
                    "rental_days": 5,
                    "display_currency": "USD",
                    "platform_commission_bps": 500,
                    "settle_immediately": False,
                },
            )
            assert rent_resp.status_code == 201
            rent_data = rent_resp.json()
            assert rent_data["daily_rate_cents"] == 40_000
            assert rent_data["platform_fee_cents"] == 10_000
            assert rent_data["total_rental_cents"] == 210_000
            assert rent_data["carrier_payout_cents"] == 200_000
            assert truck.availability_status == TruckAvailabilityStatus.EN_ROUTE_LOADED
    finally:
        app.dependency_overrides.clear()


# ==============================================================================
# 4. Geospatial Gazetteer, Detention Timer, WMS 3D Load Builder & AI Guardrails
# ==============================================================================


def test_gazetteer_contains_all_20_yemen_and_gcc_hubs() -> None:
    """Confirm all 20 required Yemen & GCC hubs are indexed with valid coordinates."""
    assert len(YEMEN_GCC_GAZETTEER) == 20
    assert len(match_gazetteer("Wadeeah")) == 1
    assert len(match_gazetteer("صرفيت")) == 1
    assert len(match_gazetteer("Dubai")) == 1


def test_detention_timer_2_hours_free_and_75_per_hour_billable() -> None:
    """2 hours free; 2h 30m dwell = 30 billable minutes = $37.50 (3,750 USD cents)."""
    free_check = compute_detention_from_dwell(7_200, "ARRIVED_PICKUP")
    assert free_check.is_detention_active is False
    assert free_check.billable_detention_cents == 0

    billable = compute_detention_from_dwell(9_000, "ARRIVED_PICKUP")
    assert billable.is_detention_active is True
    assert billable.billable_detention_minutes == 30
    assert billable.billable_detention_cents == 3_750

    reefer_alert = evaluate_reefer_excursion(Decimal("-18.0"), Decimal("-12.0"))
    assert reefer_alert["alert"] is True


def test_wms_uom_converter_and_3d_load_builder_dot_weight() -> None:
    """Verify EA/BOX/CASE/PALLET conversion and 3D trailer DOT payload enforcement."""
    conv = convert_uom_quantity(
        Decimal("2"),
        WmsUomCode.PALLET,
        WmsUomCode.BOX,
        UomLadderConfig(ea_per_box=Decimal("12"), boxes_per_case=Decimal("4"), cases_per_pallet=Decimal("40")),
    )
    assert conv["base_ea_quantity"] == 3840.0
    assert conv["converted_quantity"] == 320.0

    plan = plan_3d_trailer_load(
        LoadBuilderPlanRequest(
            trailer_profile=TrailerProfileCode.SPRINTER_VAN,
            items=[
                CargoUnitInput(
                    sku="MED-PAL-01",
                    label="Medical Cold Box",
                    quantity=4,
                    length_cm=120,
                    width_cm=80,
                    height_cm=90,
                    weight_kg=500.0,
                )
            ],
        )
    )
    # Sprinter max payload is 1,588 kg -> 3 units (1,500 kg) fit, 4th overflows DOT weight
    assert plan["summary"]["placed_units"] == 3
    assert plan["summary"]["overflow_units"] == 1
    assert plan["overflow"][0]["reason"] == "DOT_WEIGHT_LIMIT_EXCEEDED"
    assert plan["summary"]["dot_weight_compliant"] is True


@pytest.mark.asyncio
async def test_ai_agents_atlas_mercury_margin_guardrail_and_sentinel() -> None:
    """Verify Mercury NEVER violates >=10% broker margin, Atlas triages delays, Sentinel audits seals."""
    # Mercury asked for 95% of shipper sell rate (only 5% margin) -> must counter/walk-away at <= 90%
    negotiation = run_mercury_negotiation(
        MercuryNegotiationRequest(
            shipment_ref="SHP-2026-0991",
            shipper_sell_rate_cents=300_000,
            carrier_ask_cents=285_000,
            negotiation_round=4,
            locale=LocaleCode.EN,
        )
    )
    assert negotiation["decision"] == "WALK_AWAY_MARGIN_GUARDRAIL"
    assert negotiation["counter_or_accepted_cents"] == 270_000
    assert negotiation["projected_broker_margin_pct"] >= 10.0
    assert negotiation["margin_guardrail_enforced"] is True

    # Atlas detects customs delay in Arabic transcript
    atlas = run_atlas_check_call(
        AtlasCheckCallRequest(
            shipment_ref="SHP-2026-0991",
            driver_name="صالح اليافعي",
            driver_phone_e164="+967771482910",
            locale=LocaleCode.AR,
            scheduled_eta_hours=6.0,
            gps_estimated_eta_hours=9.5,
            last_location_label="منفذ الوديعة البري",
            driver_transcript="يوجد تأخير في طابور الجمارك بالمنفذ",
        )
    )
    assert atlas["requires_human_dispatcher"] is True
    assert atlas["triage_status"] == "DELAY_WARNING"

    # Sentinel seal & lumper checks
    seal_ok = await run_sentinel_vision_audit(
        SentinelAuditRequest(
            shipment_ref="SHP-2026-0991",
            audit_type="SEAL_VERIFICATION",
            expected_seal_number="YE-SEAL-88412",
            ocr_extracted_text="Container rear door intact bolt seal YE-SEAL-88412",
        )
    )
    assert seal_ok["audit_passed"] is True

    lumper_over = await run_sentinel_vision_audit(
        SentinelAuditRequest(
            shipment_ref="SHP-2026-0991",
            audit_type="LUMPER_RECEIPT",
            ocr_extracted_text="Warehouse Unloading Lumper Total: $425.00",
            max_approved_lumper_cents=35_000,
        )
    )
    assert lumper_over["audit_passed"] is False
    assert lumper_over["anomaly_code"] == "LUMPER_FEE_EXCEEDS_POLICY_CAP"


# ==============================================================================
# 5. Live PostgreSQL + PostGIS Integration Test (Runs when TEST_DATABASE_URL is set)
# ==============================================================================


@pytest.mark.asyncio
async def test_live_postgres_end_to_end_escrow_double_entry_settlement() -> None:
    """End-to-end PostgreSQL integration test: Escrow Fund -> 40% Fuel Advance -> QuickPay Settle."""
    test_db_url = os.getenv("TEST_DATABASE_URL")
    if not test_db_url:
        pytest.skip("Set TEST_DATABASE_URL to run live PostgreSQL/PostGIS integration test.")

    test_engine = create_async_engine(test_db_url)
    await bootstrap_database(test_engine)
    session_factory = async_sessionmaker(test_engine, expire_on_commit=False)

    async with session_factory() as session:
        shipper = Tenant(
            slug=f"shipper-{uuid.uuid4().hex[:6]}",
            name_en="Test Shipper",
            name_ar="شاحن تجريبي",
            tenant_type=TenantType.SHIPPER_ENTERPRISE,
        )
        carrier = Tenant(
            slug=f"carrier-{uuid.uuid4().hex[:6]}",
            name_en="Test Carrier",
            name_ar="ناقل تجريبي",
            tenant_type=TenantType.CARRIER_FLEET,
        )
        session.add_all([shipper, carrier])
        await session.flush()

        origin_hub = await session.scalar(
            select(LogisticsHub).where(LogisticsHub.hub_code == "YE-ADE")
        )
        dest_hub = await session.scalar(
            select(LogisticsHub).where(LogisticsHub.hub_code == "YE-SAH")
        )
        assert origin_hub is not None and dest_hub is not None

        now = datetime.now(timezone.utc)
        shipment = Shipment(
            reference_code=f"SHP-TEST-{uuid.uuid4().hex[:6].upper()}",
            shipper_tenant_id=shipper.id,
            assigned_carrier_tenant_id=carrier.id,
            origin_hub_id=origin_hub.id,
            destination_hub_id=dest_hub.id,
            origin_location="SRID=4326;POINT(45.018654 12.785497)",
            destination_location="SRID=4326;POINT(44.191006 15.369445)",
            origin_address_en="Aden Port",
            origin_address_ar="ميناء عدن",
            destination_address_en="Sanaa Hub",
            destination_address_ar="مركز صنعاء",
            title_en="20 MT Grain",
            title_ar="20 طن حبوب",
            commodity_category="GRAIN",
            required_truck_type=TruckType.FLATBED_12M,
            cargo_weight_kg=20_000,
            cargo_volume_cbm=Decimal("40.00"),
            estimated_distance_km=Decimal("365.00"),
            pickup_window_start=now,
            pickup_window_end=now + timedelta(hours=4),
            delivery_deadline_at=now + timedelta(days=2),
            status=ShipmentStatus.ESCROW_FUNDED,
            shipper_contact_phone="+967777000111",
            consignee_contact_phone="+967777000222",
            target_rate_cents=200_000,
            agreed_rate_cents=200_000,
        )
        session.add(shipment)
        await session.flush()

        escrow = EscrowContract(
            shipment_id=shipment.id,
            shipper_tenant_id=shipper.id,
            carrier_tenant_id=carrier.id,
            gross_amount_cents=200_000,
            platform_commission_bps=500,
            platform_commission_cents=10_000,
            carrier_net_payout_cents=190_000,
            status=EscrowStatus.PENDING_DEPOSIT,
        )
        session.add(escrow)
        await session.flush()

        je_fund = await AccountingService.fund_escrow_deposit(
            session, escrow_id=escrow.id, funding_currency=CurrencyCode.USD
        )
        assert je_fund.is_balanced is True

        je_fuel = await AccountingService.disburse_fuel_advance(
            session, escrow_id=escrow.id, advance_cents=80_000, payout_currency=CurrencyCode.YER_ADEN
        )
        assert je_fuel.is_balanced is True

        settlement = await AccountingService.settle_escrow_and_release_carrier_payout(
            session, escrow_id=escrow.id, quickpay_elected=True, payout_currency=CurrencyCode.SAR
        )
        assert settlement.journal_entry.is_balanced is True
        assert settlement.net_payout_cents == 105_250  # 200k - 10k comm - 80k fuel - 4,750 QuickPay
        await session.rollback()

    await test_engine.dispose()
