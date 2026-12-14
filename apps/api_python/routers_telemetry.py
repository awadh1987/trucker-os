"""Trucker OS (trucker-ye.online) — Phase 3 Live Telemetry, Geofence & Detention Router.

Implements:
- 10-second GPS & reefer temperature ingestion (POST /v2/telemetry/pings)
- PostGIS / WGS84 0.5-mile (804.672 m) geofence arrival & departure detection
- Automated 2-hour free-time detention timer billing $75/hr (7,500 USD cents/hr)
- Redis Pub/Sub live fan-out for Control Tower dashboards
- Zero-login public shipment tracking (GET /v2/tracking/public/{tracking_token})
"""

from __future__ import annotations

import contextlib
import json
import math
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Final

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import asc, desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api_python.models import (
    GpsTelemetryPing,
    LocaleCode,
    LogisticsHub,
    Shipment,
    ShipmentStatus,
    Truck,
    get_async_session,
)
from apps.api_python.routers_search_engine import haversine_km

router = APIRouter(tags=["Live Telemetry & Public Tracking"])

HALF_MILE_METERS: Final[float] = 804.672
HALF_MILE_KM: Final[float] = 0.804672
DETENTION_FREE_SECONDS: Final[int] = 7_200  # 2 hours free wait time
DETENTION_HOURLY_RATE_CENTS: Final[int] = 7_500  # $75.00/hr in integer USD cents
REEFER_TOLERANCE_CELSIUS: Final[Decimal] = Decimal("2.50")
GPS_PUBSUB_CHANNEL: Final[str] = "trucker:gps:live:v1"


# ==============================================================================
# Pure Geofence, Detention & Reefer Evaluation Functions
# ==============================================================================


class DetentionAssessment(BaseModel):
    """Exact integer USD-cent detention calculation after 2 hours of geofence dwell."""

    geofence_state: str
    distance_to_pickup_meters: float | None = None
    distance_to_delivery_meters: float | None = None
    dwell_seconds: int = 0
    free_time_seconds: int = DETENTION_FREE_SECONDS
    billable_detention_minutes: int = 0
    hourly_rate_cents: int = DETENTION_HOURLY_RATE_CENTS
    billable_detention_cents: int = 0
    is_detention_active: bool = False


def compute_detention_from_dwell(dwell_seconds: int, geofence_state: str) -> DetentionAssessment:
    """Compute exact billable detention at $75/hr (7,500 cents/hr) after 2 hours (7,200 s)."""
    safe_dwell = max(0, int(dwell_seconds))
    if safe_dwell <= DETENTION_FREE_SECONDS:
        return DetentionAssessment(
            geofence_state=geofence_state,
            dwell_seconds=safe_dwell,
            billable_detention_minutes=0,
            billable_detention_cents=0,
            is_detention_active=False,
        )

    overage_seconds = safe_dwell - DETENTION_FREE_SECONDS
    billable_minutes = math.ceil(overage_seconds / 60)
    # Exact integer cents: 7500 cents / 60 min = 125 cents per minute ($1.25/min = $75/hr)
    billable_cents = billable_minutes * (DETENTION_HOURLY_RATE_CENTS // 60)
    return DetentionAssessment(
        geofence_state=geofence_state,
        dwell_seconds=safe_dwell,
        billable_detention_minutes=billable_minutes,
        billable_detention_cents=billable_cents,
        is_detention_active=True,
    )


def evaluate_reefer_excursion(
    target_temp_celsius: Decimal | None,
    observed_temp_celsius: Decimal | None,
) -> dict[str, Any]:
    """Evaluate whether a reefer load has drifted beyond +/- 2.5 C tolerance."""
    if target_temp_celsius is None or observed_temp_celsius is None:
        return {"monitored": False, "alert": False, "delta_celsius": None}
    delta = observed_temp_celsius - target_temp_celsius
    alert = abs(delta) > REEFER_TOLERANCE_CELSIUS
    return {
        "monitored": True,
        "target_celsius": float(target_temp_celsius),
        "observed_celsius": float(observed_temp_celsius),
        "delta_celsius": round(float(delta), 2),
        "alert": alert,
    }


# ==============================================================================
# Request Payload
# ==============================================================================


class TelemetryPingIngestRequest(BaseModel):
    """10-second live GPS + reefer sensor ping from driver mobile or IoT ELD."""

    truck_id: uuid.UUID
    shipment_id: uuid.UUID | None = None
    latitude: Decimal = Field(..., ge=Decimal("-90"), le=Decimal("90"))
    longitude: Decimal = Field(..., ge=Decimal("-180"), le=Decimal("180"))
    speed_kmh: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"))
    heading_deg: Decimal = Field(default=Decimal("0.00"), ge=Decimal("0"), le=Decimal("360"))
    altitude_meters: Decimal | None = None
    fuel_level_pct: Decimal | None = Field(default=None, ge=Decimal("0"), le=Decimal("100"))
    reefer_temp_celsius: Decimal | None = None
    battery_pct: int | None = Field(default=None, ge=0, le=100)
    is_offline_synced: bool = False
    recorded_at: datetime | None = None


# ==============================================================================
# Telemetry Ingestion & Public Zero-Login Tracking Endpoints
# ==============================================================================


@router.post("/v2/telemetry/pings", status_code=status.HTTP_202_ACCEPTED)
async def ingest_telemetry_ping(
    body: TelemetryPingIngestRequest,
    request: Request,
    session: AsyncSession = Depends(get_async_session),
) -> dict[str, Any]:
    """Ingest 10s GPS & reefer ping, run 0.5-mile geofence + 2h detention timer, broadcast via Redis."""
    recorded_at = body.recorded_at or datetime.now(timezone.utc)
    wkt_point = f"SRID=4326;POINT({body.longitude} {body.latitude})"

    ping = GpsTelemetryPing(
        truck_id=body.truck_id,
        recorded_at=recorded_at,
        shipment_id=body.shipment_id,
        latitude=body.latitude,
        longitude=body.longitude,
        location=wkt_point,
        speed_kmh=body.speed_kmh,
        heading_deg=body.heading_deg,
        altitude_meters=body.altitude_meters,
        fuel_level_pct=body.fuel_level_pct,
        reefer_temp_celsius=body.reefer_temp_celsius,
        battery_pct=body.battery_pct,
        is_offline_synced=body.is_offline_synced,
    )
    session.add(ping)

    truck = await session.scalar(select(Truck).where(Truck.id == body.truck_id))
    if truck is not None:
        truck.current_latitude = body.latitude
        truck.current_longitude = body.longitude
        truck.current_location = wkt_point
        truck.current_speed_kmh = body.speed_kmh
        truck.current_heading_deg = body.heading_deg
        truck.last_gps_ping_at = recorded_at

    geofence_state = "IN_TRANSIT"
    dist_pickup_m: float | None = None
    dist_delivery_m: float | None = None
    detention = DetentionAssessment(geofence_state="IN_TRANSIT")
    reefer_status: dict[str, Any] = {"monitored": False, "alert": False, "delta_celsius": None}

    if body.shipment_id is not None:
        shipment = await session.scalar(select(Shipment).where(Shipment.id == body.shipment_id))
        if shipment is not None:
            origin_hub = await session.scalar(
                select(LogisticsHub).where(LogisticsHub.id == shipment.origin_hub_id)
            )
            dest_hub = await session.scalar(
                select(LogisticsHub).where(LogisticsHub.id == shipment.destination_hub_id)
            )

            if origin_hub is not None:
                dist_pickup_m = round(
                    haversine_km(
                        float(body.latitude),
                        float(body.longitude),
                        float(origin_hub.latitude),
                        float(origin_hub.longitude),
                    )
                    * 1000.0,
                    2,
                )
            if dest_hub is not None:
                dist_delivery_m = round(
                    haversine_km(
                        float(body.latitude),
                        float(body.longitude),
                        float(dest_hub.latitude),
                        float(dest_hub.longitude),
                    )
                    * 1000.0,
                    2,
                )

            in_pickup_zone = dist_pickup_m is not None and dist_pickup_m <= HALF_MILE_METERS
            in_delivery_zone = dist_delivery_m is not None and dist_delivery_m <= HALF_MILE_METERS

            if in_pickup_zone:
                geofence_state = "ARRIVED_PICKUP"
                if shipment.status in {ShipmentStatus.DISPATCHED, ShipmentStatus.ESCROW_FUNDED}:
                    shipment.status = ShipmentStatus.AT_PICKUP
            elif in_delivery_zone:
                geofence_state = "ARRIVED_DELIVERY"
                if shipment.status in {
                    ShipmentStatus.IN_TRANSIT,
                    ShipmentStatus.AT_BORDER_CUSTOMS,
                    ShipmentStatus.AT_PICKUP,
                }:
                    shipment.status = ShipmentStatus.AT_DELIVERY
            elif shipment.status == ShipmentStatus.AT_PICKUP:
                geofence_state = "DEPARTED_PICKUP"
                shipment.status = ShipmentStatus.IN_TRANSIT
            elif shipment.status == ShipmentStatus.AT_DELIVERY:
                geofence_state = "DEPARTED_DELIVERY"

            if in_pickup_zone or in_delivery_zone:
                anchor_lat = float(origin_hub.latitude) if (in_pickup_zone and origin_hub) else float(dest_hub.latitude)  # type: ignore[union-attr]
                anchor_lng = float(origin_hub.longitude) if (in_pickup_zone and origin_hub) else float(dest_hub.longitude)  # type: ignore[union-attr]

                recent_pings = (
                    await session.scalars(
                        select(GpsTelemetryPing)
                        .where(
                            GpsTelemetryPing.truck_id == body.truck_id,
                            GpsTelemetryPing.shipment_id == body.shipment_id,
                        )
                        .order_by(desc(GpsTelemetryPing.recorded_at))
                        .limit(720)
                    )
                ).all()

                earliest_in_zone = recorded_at
                for past in recent_pings:
                    d_km = haversine_km(
                        float(past.latitude), float(past.longitude), anchor_lat, anchor_lng
                    )
                    if d_km <= HALF_MILE_KM:
                        if past.recorded_at < earliest_in_zone:
                            earliest_in_zone = past.recorded_at
                    else:
                        break

                dwell_seconds = int((recorded_at - earliest_in_zone).total_seconds())
                detention = compute_detention_from_dwell(dwell_seconds, geofence_state)
            else:
                detention = DetentionAssessment(geofence_state=geofence_state)

            detention.distance_to_pickup_meters = dist_pickup_m
            detention.distance_to_delivery_meters = dist_delivery_m

            if shipment.requires_temperature_control:
                reefer_status = evaluate_reefer_excursion(
                    shipment.target_temp_celsius, body.reefer_temp_celsius
                )

    await session.commit()

    broadcast_event = {
        "event": "TELEMETRY_PING_V2",
        "truck_id": str(body.truck_id),
        "shipment_id": str(body.shipment_id) if body.shipment_id else None,
        "latitude": float(body.latitude),
        "longitude": float(body.longitude),
        "speed_kmh": float(body.speed_kmh),
        "heading_deg": float(body.heading_deg),
        "reefer_temp_celsius": (
            float(body.reefer_temp_celsius) if body.reefer_temp_celsius is not None else None
        ),
        "geofence_state": geofence_state,
        "detention": detention.model_dump(),
        "reefer_monitoring": reefer_status,
        "recorded_at": recorded_at.isoformat(),
    }

    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is not None:
        with contextlib.suppress(Exception):
            await redis_client.publish(GPS_PUBSUB_CHANNEL, json.dumps(broadcast_event))
            await redis_client.geoadd(
                "trucker:geo:trucks",
                (float(body.longitude), float(body.latitude), str(body.truck_id)),
            )

    return broadcast_event


@router.get("/v2/tracking/public/{tracking_token}")
async def public_zero_login_tracking(
    tracking_token: str,
    locale: LocaleCode = Query(default=LocaleCode.EN),
    session: AsyncSession = Depends(get_async_session),
) -> dict[str, Any]:
    """Zero-login public shipment tracking link returning live GPS, ETA, detention & route GeoJSON."""
    normalized = tracking_token.strip()
    ref_candidate = normalized[4:] if normalized.upper().startswith("TRK-") else normalized

    shipment = await session.scalar(
        select(Shipment).where(Shipment.reference_code == ref_candidate)
    )
    if shipment is None:
        with contextlib.suppress(ValueError):
            parsed_uuid = uuid.UUID(ref_candidate)
            shipment = await session.scalar(select(Shipment).where(Shipment.id == parsed_uuid))

    if shipment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Tracking token '{tracking_token}' not found.",
        )

    origin_hub = await session.scalar(
        select(LogisticsHub).where(LogisticsHub.id == shipment.origin_hub_id)
    )
    dest_hub = await session.scalar(
        select(LogisticsHub).where(LogisticsHub.id == shipment.destination_hub_id)
    )

    pings = (
        await session.scalars(
            select(GpsTelemetryPing)
            .where(GpsTelemetryPing.shipment_id == shipment.id)
            .order_by(asc(GpsTelemetryPing.recorded_at))
            .limit(500)
        )
    ).all()

    latest_ping = pings[-1] if pings else None
    remaining_km: float | None = None
    eta_hours: float | None = None
    if latest_ping is not None and dest_hub is not None:
        remaining_km = round(
            haversine_km(
                float(latest_ping.latitude),
                float(latest_ping.longitude),
                float(dest_hub.latitude),
                float(dest_hub.longitude),
            ),
            2,
        )
        avg_speed = max(float(latest_ping.speed_kmh), 55.0)
        eta_hours = round(remaining_km / avg_speed, 2)

    breadcrumb_coords = [[float(p.longitude), float(p.latitude)] for p in pings]
    features: list[dict[str, Any]] = []
    if origin_hub is not None:
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(origin_hub.longitude), float(origin_hub.latitude)],
                },
                "properties": {
                    "point_role": "ORIGIN",
                    "hub_code": origin_hub.hub_code,
                    "name": origin_hub.name_ar if locale == LocaleCode.AR else origin_hub.name_en,
                },
            }
        )
    if dest_hub is not None:
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(dest_hub.longitude), float(dest_hub.latitude)],
                },
                "properties": {
                    "point_role": "DESTINATION",
                    "hub_code": dest_hub.hub_code,
                    "name": dest_hub.name_ar if locale == LocaleCode.AR else dest_hub.name_en,
                },
            }
        )
    if len(breadcrumb_coords) >= 2:
        features.append(
            {
                "type": "Feature",
                "geometry": {"type": "LineString", "coordinates": breadcrumb_coords},
                "properties": {"point_role": "TRAJECTORY"},
            }
        )
    if latest_ping is not None:
        features.append(
            {
                "type": "Feature",
                "geometry": {
                    "type": "Point",
                    "coordinates": [float(latest_ping.longitude), float(latest_ping.latitude)],
                },
                "properties": {
                    "point_role": "LIVE_VEHICLE",
                    "speed_kmh": float(latest_ping.speed_kmh),
                    "heading_deg": float(latest_ping.heading_deg),
                    "reefer_temp_celsius": (
                        float(latest_ping.reefer_temp_celsius)
                        if latest_ping.reefer_temp_celsius is not None
                        else None
                    ),
                },
            }
        )

    return {
        "tracking_token": f"TRK-{shipment.reference_code}",
        "reference_code": shipment.reference_code,
        "status": shipment.status.value,
        "cargo_title": shipment.title_ar if locale == LocaleCode.AR else shipment.title_en,
        "origin_hub_code": origin_hub.hub_code if origin_hub else None,
        "destination_hub_code": dest_hub.hub_code if dest_hub else None,
        "remaining_distance_km": remaining_km,
        "estimated_eta_hours": eta_hours,
        "latest_position": (
            {
                "latitude": float(latest_ping.latitude),
                "longitude": float(latest_ping.longitude),
                "speed_kmh": float(latest_ping.speed_kmh),
                "heading_deg": float(latest_ping.heading_deg),
                "reefer_temp_celsius": (
                    float(latest_ping.reefer_temp_celsius)
                    if latest_ping.reefer_temp_celsius is not None
                    else None
                ),
                "recorded_at": latest_ping.recorded_at.isoformat(),
            }
            if latest_ping
            else None
        ),
        "geojson": {"type": "FeatureCollection", "features": features},
    }
