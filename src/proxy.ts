import { isIP } from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { createBudget, securityEvent } from "@/lib/security/budget";
import { updateSession } from "@/lib/supabase/proxy";

const allowNetwork = createBudget(600);
function blocked(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const api = pathname.startsWith("/api/");
  const callback = pathname === "/auth/callback";
  const write = request.method === "PUT" || request.method === "POST";
  const methods = pathname === "/api/academic-records" ? ["GET", "HEAD", "PUT"]
    : api || callback ? ["GET", "HEAD"] : ["GET", "HEAD", "POST"];
  if (!methods.includes(request.method)) {
    return new NextResponse(null, { status: 405, headers: { Allow: methods.join(", ") } });
  }
  if (write) {
    const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || request.nextUrl.origin;
    if (request.headers.get("origin") !== origin || request.headers.get("sec-fetch-site") === "cross-site") {
      securityEvent("access_denied");
      return new NextResponse(null, { status: 403 });
    }
  }
  if (api || callback) {
    const seen = new Set<string>();
    for (const [key] of searchParams) {
      if (key === "code" && pathname === "/api/itu/course-credits") continue;
      if (seen.has(key)) return new NextResponse(null, { status: 400 });
      seen.add(key);
    }
  }
  if (!write && !callback) return;
  // Only trust the platform header on Vercel. Never fall back to a client header.
  const ip = process.env.VERCEL === "1" && process.env.VERCEL_ENV === "production"
    ? request.headers.get("x-vercel-forwarded-for")
    : process.env.TRUST_SIMPLIFY_INGRESS === "1"
      ? request.headers.get("x-simplify-client-ip") : null;
  if (ip && isIP(ip) && !allowNetwork(ip)) {
    securityEvent("limited");
    return new NextResponse(null, { status: 429, headers: { "Retry-After": "60" } });
  }
}

export async function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'", "base-uri 'none'", "frame-ancestors 'none'", "object-src 'none'",
    "frame-src 'none'", "form-action 'self'", "img-src 'self' data: blob:", "worker-src 'self' blob:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
    "connect-src 'self'" + (dev ? " ws: wss:" : ""),
  ].join("; ");
  request.headers.set("x-nonce", nonce);
  request.headers.set("Content-Security-Policy", policy);
  const response = blocked(request) ?? await updateSession(request);
  response.headers.set("Content-Security-Policy", policy);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
