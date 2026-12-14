from __future__ import annotations
import os, uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from dotenv import load_dotenv
from geoalchemy2 import Geography
from fastapi import APIRouter
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles

load_dotenv()
compiles(Geography, "sqlite")(lambda e, c, **kw: "TEXT")
compiles(JSONB, "sqlite")(lambda e, c, **kw: "JSON")

from apps.api_python.models import (
    Base, CurrencyCode, LocaleCode, Shipment, ShipmentStatus, Tenant, TenantType, TruckType
)

router = APIRouter(prefix="/v2/shipments", tags=["Shipper Live Loads"])

def _sf():
    eng = create_async_engine(os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./trucker_local.db"), echo=False)
    return eng, async_sessionmaker(eng, expire_on_commit=False, class_=AsyncSession)

class PublishReq(BaseModel):
    title_ar: str = Field(..., min_length=2)
    title_en: str = ""
    origin_label: str = "Al Hudaydah Port"
    destination_label: str = "Sana'a Industrial Zone"
    cargo_weight_kg: int = 24000
    target_rate_usd: float = 1450.0

@router.get("/live")
async def list_live():
    eng, sf = _sf()
    async with eng.begin() as c:
        await c.run_sync(Base.metadata.create_all)
    async with sf() as db:
        rows = (await db.execute(select(Shipment).order_by(Shipment.created_at.desc()))).scalars().all()
        out = [{
            "id": str(s.id), "ref": s.reference_code, "titleEn": s.title_en, "titleAr": s.title_ar,
            "route": f"{s.origin_address_en} -> {s.destination_address_en}",
            "bids": 3, "status": s.status.value, "rate": s.target_rate_cents or 145000
        } for s in rows]
    await eng.dispose()
    return out

@router.post("/publish")
async def publish_load(p: PublishReq):
    eng, sf = _sf()
    async with eng.begin() as c:
        await c.run_sync(Base.metadata.create_all)
    now = datetime.now(timezone.utc)
    async with sf() as db:
        sh = await db.scalar(select(Tenant).where(Tenant.tenant_type == TenantType.SHIPPER).limit(1))
        if not sh:
            sh = Tenant(id=uuid.uuid4(), slug="ye-gcc-shippers", name_en="Yemen & GCC Shippers", name_ar="تجار اليمن والخليج", tenant_type=TenantType.SHIPPER, default_currency=CurrencyCode.USD, default_locale=LocaleCode.AR, kyc_verified=True, is_active=True, branding_config={})
            db.add(sh); await db.flush()
        ref = f"TRK-YE-{now.strftime('%Y')}-{uuid.uuid4().hex[:4].upper()}"
        orig = p.origin_label.split("|")[0].strip()
        dest = p.destination_label.split("|")[0].strip()
        s = Shipment(
            id=uuid.uuid4(), reference_code=ref, shipper_tenant_id=sh.id,
            origin_address_en=orig, origin_address_ar=p.origin_label.strip(),
            destination_address_en=dest, destination_address_ar=p.destination_label.strip(),
            title_en=p.title_en.strip() or p.title_ar.strip(), title_ar=p.title_ar.strip(),
            commodity_category="GENERAL", required_truck_type=TruckType.FLATBED_12M,
            cargo_weight_kg=p.cargo_weight_kg, cargo_volume_cbm=Decimal("60.0"),
            requires_temperature_control=False, estimated_distance_km=250,
            pickup_window_start=now + timedelta(hours=4), pickup_window_end=now + timedelta(hours=18),
            delivery_deadline_at=now + timedelta(days=2), status=ShipmentStatus.PUBLISHED,
            is_public_marketplace=True, mask_contact_for_guests=True,
            shipper_contact_phone="+967777889900", consignee_contact_phone="+967771122334",
            target_rate_cents=int(round(p.target_rate_usd * 100)), display_currency=CurrencyCode.USD
        )
        db.add(s); await db.commit()
        res = {"id": str(s.id), "ref": s.reference_code, "titleEn": s.title_en, "titleAr": s.title_ar, "route": f"{orig} -> {dest}", "bids": 0, "status": s.status.value, "rate": s.target_rate_cents}
    await eng.dispose()
    return res