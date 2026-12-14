import { NextRequest, NextResponse } from 'next/server';
import {
  computeSubdomainRewritePath,
  resolveHostContext,
} from '@trucker-os/shared-contracts';

/**
 * Trucker OS (trucker-ye.online) — Subdomain & Dynamic <slug> Hierarchy Middleware.
 *
 * Inspects `x-forwarded-host` / `host` headers (with safe `?subdomain=` preview fallback on
 * localhost / port 3000) to map:
 *   - market.trucker-ye.online        -> /market
 *   - driver.trucker-ye.online        -> /truck-portal
 *   - shipper.trucker-ye.online       -> /shipper-portal
 *   - track.trucker-ye.online/{token} -> /track/{token}
 *   - {tenant}.trucker-ye.online/*    -> /{tenant}/*
 */
export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  // Skip Next.js static assets, API routes, and files with extensions (except known SEO routes)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon') ||
    /\.(png|jpg|jpeg|webp|svg|ico|css|js|map|woff2?)$/i.test(pathname)
  ) {
    return NextResponse.next();
  }

  const forwardedHost = req.headers.get('x-forwarded-host') || req.headers.get('host');
  const previewSubdomain = searchParams.get('subdomain');
  const hostContext = resolveHostContext(forwardedHost, previewSubdomain);

  const rewritePath = computeSubdomainRewritePath(hostContext, pathname);

  let response: NextResponse;
  if (rewritePath) {
    const rewriteUrl = req.nextUrl.clone();
    rewriteUrl.pathname = rewritePath;
    if (
      rewriteUrl.protocol === 'https:' &&
      (rewriteUrl.hostname === 'localhost' || rewriteUrl.hostname === '127.0.0.1')
    ) {
      rewriteUrl.protocol = 'http:';
    }
    response = NextResponse.rewrite(rewriteUrl);
  } else {
    response = NextResponse.next();
  }

  response.headers.set('x-trucker-host-mode', hostContext.kind);
  if (hostContext.tenantSlug) {
    response.headers.set('x-trucker-tenant-subdomain', hostContext.tenantSlug);
  }

  // Propagate explicit ?lang=ar|en hint cleanly without mutating external redirects
  const langParam = searchParams.get('lang');
  if (langParam === 'ar' || langParam === 'en') {
    response.headers.set('x-trucker-lang', langParam);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/).*)'],
};
