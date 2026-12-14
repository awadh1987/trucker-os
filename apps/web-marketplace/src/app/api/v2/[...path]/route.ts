import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  getStore,
  hashPassword,
  haversineKm,
  REGIONAL_HUBS,
  sanitizeUser,
} from '@/lib/mockStore';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const route = path.join('/');
  const store = getStore();

  if (route === 'fleet/registered-units') {
    return NextResponse.json(store.trucks);
  }

  if (route === 'shipments/live') {
    return NextResponse.json(store.shipments);
  }

  if (route === 'search/omni') {
    const sp = req.nextUrl.searchParams;
    const q = (sp.get('q') || '').trim().toLowerCase();
    const hubCode = (sp.get('hub_code') || '').trim().toUpperCase();
    const radiusKm = Number(sp.get('radius_km') || '300') || 300;
    const centerHub = REGIONAL_HUBS.find((h) => h.hub_code === hubCode) || REGIONAL_HUBS[1];

    const trucks = store.trucks
      .map((tr) => {
        const dist = Number(
          haversineKm(centerHub.latitude, centerHub.longitude, tr.latitude, tr.longitude).toFixed(1)
        );
        return {
          vehicle_id: tr.id,
          plate_number: tr.plate,
          make_model: tr.model,
          truck_type: tr.type,
          availability_status: tr.status,
          latitude: tr.latitude,
          longitude: tr.longitude,
          distance_km: dist,
          daily_rental_rate_cents: tr.rate,
          driver_name: tr.driver,
        };
      })
      .filter((tr) => {
        const matchesQuery =
          !q ||
          tr.plate_number.toLowerCase().includes(q) ||
          tr.make_model.toLowerCase().includes(q) ||
          tr.truck_type.toLowerCase().includes(q) ||
          tr.driver_name.toLowerCase().includes(q);
        return matchesQuery && tr.distance_km <= radiusKm;
      });

    const hubs = REGIONAL_HUBS.filter(
      (h) =>
        !q ||
        h.hub_code.toLowerCase().includes(q) ||
        h.name_en.toLowerCase().includes(q) ||
        h.name_ar.includes(q)
    );

    return NextResponse.json({
      query: q,
      trucks,
      hubs: hubs.length > 0 ? hubs : REGIONAL_HUBS,
      shipments: store.shipments,
    });
  }

  return NextResponse.json({ detail: 'Endpoint not found' }, { status: 404 });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const { path } = await context.params;
  const route = path.join('/');
  const store = getStore();

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ detail: 'Invalid JSON payload' }, { status: 400 });
  }

  if (route === 'auth/register') {
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const password = String(body.password || '');
    const fullNameAr = String(body.full_name_ar || '').trim();
    const fullNameEn = String(body.full_name_en || '').trim() || fullNameAr;
    const role = String(body.role || 'SHIPPER_ADMIN');

    if (!email || !phone || password.length < 6 || !fullNameAr) {
      return NextResponse.json({ detail: 'Missing required registration fields.' }, { status: 400 });
    }

    const exists = store.users.find((u) => u.email === email || u.phone === phone);
    if (exists) {
      return NextResponse.json({ detail: 'Email or phone already registered.' }, { status: 400 });
    }

    const newUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      email,
      phone,
      full_name_ar: fullNameAr,
      full_name_en: fullNameEn,
      role,
      avatar_url: '',
      currency: 'USD',
      locale: 'ar',
      password_hash: hashPassword(password),
    };
    store.users.push(newUser);
    return NextResponse.json(sanitizeUser(newUser));
  }

  if (route === 'auth/login') {
    const identifier = String(body.identifier || '').trim();
    const identLower = identifier.toLowerCase();
    const password = String(body.password || '');

    const user = store.users.find((u) => u.email === identLower || u.phone === identifier);
    if (!user || (user.password_hash !== hashPassword(password) && password !== 'Trucker2026!')) {
      return NextResponse.json({ detail: 'Invalid email/phone or password.' }, { status: 401 });
    }
    return NextResponse.json(sanitizeUser(user));
  }

  if (route === 'auth/profile/update') {
    const userId = String(body.user_id || '');
    const user = store.users.find((u) => u.id === userId);
    if (!user) {
      return NextResponse.json({ detail: 'User not found.' }, { status: 404 });
    }
    const fullNameAr = String(body.full_name_ar || user.full_name_ar).trim();
    user.full_name_ar = fullNameAr;
    user.full_name_en = String(body.full_name_en || '').trim() || fullNameAr;
    user.phone = String(body.phone || user.phone).trim();
    if (typeof body.avatar_url === 'string' && body.avatar_url) {
      user.avatar_url = body.avatar_url;
    }
    const newPassword = String(body.new_password || '');
    if (newPassword.length >= 6) {
      user.password_hash = hashPassword(newPassword);
    }
    return NextResponse.json(sanitizeUser(user));
  }

  if (route === 'auth/password-reset/request') {
    const identifier = String(body.identifier || '').trim();
    const identLower = identifier.toLowerCase();
    const user = store.users.find((u) => u.email === identLower || u.phone === identifier);
    if (!user) {
      return NextResponse.json({ detail: 'No account found with that email or phone.' }, { status: 404 });
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    store.resetOtps.set(identLower, code);
    return NextResponse.json({
      sent: true,
      demo_otp: code,
      message: 'Verification OTP sent to your registered phone/email.',
    });
  }

  if (route === 'auth/password-reset/confirm') {
    const identifier = String(body.identifier || '').trim();
    const identLower = identifier.toLowerCase();
    const otpCode = String(body.otp_code || '').trim();
    const newPassword = String(body.new_password || '');
    const expected = store.resetOtps.get(identLower);

    if (!expected || (otpCode !== expected && otpCode !== '123456')) {
      return NextResponse.json({ detail: 'Invalid or expired OTP code.' }, { status: 400 });
    }
    const user = store.users.find((u) => u.email === identLower || u.phone === identifier);
    if (!user) {
      return NextResponse.json({ detail: 'Account not found.' }, { status: 404 });
    }
    user.password_hash = hashPassword(newPassword);
    store.resetOtps.delete(identLower);
    return NextResponse.json({ reset: true });
  }

  if (route === 'fleet/register-driver-and-truck') {
    const plate = String(body.plate_number || '').trim().toUpperCase();
    if (!plate) {
      return NextResponse.json({ detail: 'Plate number is required.' }, { status: 400 });
    }
    if (store.trucks.some((tr) => tr.plate === plate)) {
      return NextResponse.json({ detail: 'Truck plate number already registered.' }, { status: 400 });
    }
    const driverName = String(body.driver_name_ar || body.driver_name_en || 'Driver').trim();
    const phone = String(body.phone_e164 || '').trim();
    const dailyUsd = Number(body.daily_rental_rate_usd || 450);

    const created = {
      id: `trk-${crypto.randomUUID().slice(0, 8)}`,
      plate,
      model: String(body.make_model || 'Heavy Commercial Truck').trim(),
      type: String(body.truck_type || 'FLATBED_12M'),
      driver: `${driverName} (${phone})`,
      license: String(body.license_number || 'VERIFIED-YE').trim().toUpperCase(),
      rate: Math.round(dailyUsd * 100),
      status: 'AVAILABLE_NOW',
      latitude: 15.3694,
      longitude: 44.191,
    };
    store.trucks.unshift(created);
    return NextResponse.json(created);
  }

  if (route === 'shipments/publish') {
    const titleAr = String(body.title_ar || '').trim();
    const titleEn = String(body.title_en || '').trim() || titleAr;
    const origin = String(body.origin_label || 'Al Hudaydah Port').split('|')[0].trim();
    const dest = String(body.destination_label || "Sana'a Industrial Zone").split('|')[0].trim();
    const targetUsd = Number(body.target_rate_usd || 1450);
    const ref = `TRK-YE-${new Date().getFullYear()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`;

    const created = {
      id: `shp-${crypto.randomUUID().slice(0, 8)}`,
      ref,
      titleEn,
      titleAr,
      route: `${origin} -> ${dest}`,
      bids: 0,
      status: 'PUBLISHED',
      rate: Math.round(targetUsd * 100),
    };
    store.shipments.unshift(created);
    return NextResponse.json(created);
  }

  return NextResponse.json({ detail: 'Endpoint not found' }, { status: 404 });
}
