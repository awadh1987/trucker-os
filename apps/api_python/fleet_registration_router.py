from __future__ import annotations

import os
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from dotenv import load_dotenv
from geoalchemy2 import Geography
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles

load_dotenv()
compiles(Geography, "sqlite")(lambda e, c, **kw: "TEXT")
compiles(JSONB, "sqlite")(lambda e, c, **kw: "JSON")

from apps.api_python.models import (
    Base, CurrencyCode, DriverProfile, LocaleCode, Tenant, TenantType,
    Truck, TruckAvailabilityStatus, TruckType, User, UserRole
)

router = APIRouter(prefix="/v2/fleet", tags=["Fleet & Driver Registration"])

def _get_session_factory():
    url = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./trucker_local.db")
    engine = create_async_engine(url, echo=False)
    return engine, async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)

class DriverTruckRegisterRequest(BaseModel):
    driver_name_ar: str = Field(..., min_length=2)
    driver_name_en: str = ""
    phone_e164: str = Field(..., min_length=6)
    license_number: str = Field(..., min_length=3)
    national_id_or_passport: str = ""
    gcc_cross_border_approved: bool = True
    plate_country_iso2: str = "YE"
    plate_number: str = Field(..., min_length=3)
    truck_type: str = "FLATBED_12M"
    make_model: str = "Heavy Commercial Truck"
    payload_capacity_kg: int = 30000
    daily_rental_rate_usd: float = 450.0
    per_km_rate_usd: float = 2.20

@router.get("/registered-units")
async def list_registered_units():
    engine, factory = _get_session_factory()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with factory() as db:
        trucks = (await db.execute(select(Truck).order_by(Truck.created_at.desc()))).scalars().all()
        users = {u.id: u for u in (await db.execute(select(User))).scalars().all()}
        profiles = {p.user_id: p for p in (await db.execute(select(DriverProfile))).scalars().all()}
        result = []
        for tr in trucks:
            drv = users.get(tr.assigned_driver_id)
            prof = profiles.get(tr.assigned_driver_id) if tr.assigned_driver_id else None
            result.append({
                "id": str(tr.id),
                "plate": tr.plate_number,
                "model": tr.make_model or tr.truck_type.value,
                "type": tr.truck_type.value,
                "driver": f"{drv.full_name_ar or drv.full_name_en} ({drv.phone_e164})" if drv else "Unassigned",
                "license": prof.commercial_license_no if prof else "VERIFIED-YE",
                "rate": tr.daily_rental_rate_cents or 42000,
                "status": tr.availability_status.value,
            })
    await engine.dispose()
    return result

@router.post("/register-driver-and-truck")
async def register_driver_and_truck(payload: DriverTruckRegisterRequest):
    engine, factory = _get_session_factory()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    now = datetime.now(timezone.utc)
    async with factory() as db:
        existing_plate = await db.scalar(select(Truck).where(Truck.plate_number == payload.plate_number.strip().upper()))
        if existing_plate:
            await engine.dispose()
            raise HTTPException(status_code=400, detail="Truck plate number already registered.")

        carrier = await db.scalar(select(Tenant).where(Tenant.tenant_type == TenantType.CARRIER).limit(1))
        if not carrier:
            carrier = Tenant(
                id=uuid.uuid4(),
                slug="yemen-independent-fleet",
                name_en="Yemen & GCC Independent Fleet",
                name_ar="أسطول النقل المستقل - اليمن والخليج",
                tenant_type=TenantType.CARRIER,
                default_currency=CurrencyCode.USD,
                default_locale=LocaleCode.AR,
                kyc_verified=True,
                is_active=True,
                branding_config={},
            )
            db.add(carrier)
            await db.flush()

        clean_phone = payload.phone_e164.strip()
        driver_user = await db.scalar(select(User).where(User.phone_e164 == clean_phone))
        if not driver_user:
            driver_user = User(
                id=uuid.uuid4(),
                tenant_id=carrier.id,
                email=f"drv.{uuid.uuid4().hex[:8]}@trucker-ye.online",
                phone_e164=clean_phone,
                password_hash="otp_registered",
                full_name_en=payload.driver_name_en.strip() or payload.driver_name_ar.strip(),
                full_name_ar=payload.driver_name_ar.strip(),
                role=UserRole.DRIVER,
                preferred_locale=LocaleCode.AR,
                preferred_currency=CurrencyCode.USD,
                is_active=True,
            )
            db.add(driver_user)
            await db.flush()

            db.add(DriverProfile(
                user_id=driver_user.id,
                commercial_license_no=payload.license_number.strip().upper(),
                license_issuing_country=payload.plate_country_iso2.upper(),
                passport_or_national_id=payload.national_id_or_passport.strip() or None,
                gcc_visa_eligible=payload.gcc_cross_border_approved,
                is_available_for_dispatch=True,
            ))

        try:
            t_type = TruckType(payload.truck_type)
        except ValueError:
            t_type = TruckType.FLATBED_12M

        new_truck = Truck(
            id=uuid.uuid4(),
            carrier_tenant_id=carrier.id,
            assigned_driver_id=driver_user.id,
            plate_number=payload.plate_number.strip().upper(),
            plate_country_iso2=payload.plate_country_iso2.upper(),
            truck_type=t_type,
            make_model=payload.make_model.strip() or "Heavy Commercial Truck",
            manufacture_year=2023,
            payload_capacity_kg=payload.payload_capacity_kg,
            cargo_volume_cbm=Decimal("68.0"),
            has_reefer_unit=(t_type == TruckType.REEFER_53),
            has_gps_tracker=True,
            gcc_cross_border_approved=payload.gcc_cross_border_approved,
            availability_status=TruckAvailabilityStatus.AVAILABLE_NOW,
            available_from_at=now,
            is_public_listed=True,
            allow_direct_rental=True,
            daily_rental_rate_cents=int(round(payload.daily_rental_rate_usd * 100)),
            per_km_rate_cents=int(round(payload.per_km_rate_usd * 100)),
            current_latitude=15.3694,
            current_longitude=44.1910,
            last_gps_ping_at=now,
        )
        db.add(new_truck)
        await db.commit()

        response_obj = {
            "id": str(new_truck.id),
            "plate": new_truck.plate_number,
            "model": new_truck.make_model,
            "type": new_truck.truck_type.value,
            "driver": f"{driver_user.full_name_ar} ({driver_user.phone_e164})",
            "license": payload.license_number.strip().upper(),
            "rate": new_truck.daily_rental_rate_cents,
            "status": new_truck.availability_status.value,
        }
    await engine.dispose()
    return response_obj


class TruckAvailabilityUpdateRequest(BaseModel):
    status: str | None = None
    latitude: float | None = None
    longitude: float | None = None


@router.post("/units/{truck_id}/update")
async def update_truck_availability(truck_id: str, payload: TruckAvailabilityUpdateRequest):
    engine, factory = _get_session_factory()
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with factory() as db:
        truck = None
        try:
            truck = await db.scalar(select(Truck).where(Truck.id == uuid.UUID(truck_id)))
        except ValueError:
            truck = await db.scalar(select(Truck).where(Truck.plate_number == truck_id.upper()))
        if not truck:
            await engine.dispose()
            raise HTTPException(status_code=404, detail="Truck unit not found.")
        if payload.status:
            try:
                truck.availability_status = TruckAvailabilityStatus(payload.status.upper())
            except ValueError as exc:
                await engine.dispose()
                raise HTTPException(status_code=400, detail="Invalid truck availability status.") from exc
        if payload.latitude is not None and payload.longitude is not None:
            truck.current_latitude = Decimal(str(payload.latitude))
            truck.current_longitude = Decimal(str(payload.longitude))
            truck.last_gps_ping_at = datetime.now(timezone.utc)
        await db.commit()
        out = {
            "id": str(truck.id),
            "plate": truck.plate_number,
            "status": truck.availability_status.value,
            "latitude": float(truck.current_latitude) if truck.current_latitude else None,
            "longitude": float(truck.current_longitude) if truck.current_longitude else None,
        }
    await engine.dispose()
    return out