import { createBudget, securityEvent } from "@/lib/security/budget";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/auth/config";
import {
  applySessionPersistence,
  REMEMBER_COOKIE,
} from "@/lib/auth/cookies";
import { getRouteDecision } from "@/lib/auth/redirects";

const allowRead = createBudget(600);
const allowWrite = createBudget(120);
const allowCurriculum = createBudget(90);

export async function updateSession(request: NextRequest) {
  // The liveness probe must work even during an auth provider outage.
  const { pathname } = request.nextUrl;
  if (pathname === "/api/health" || pathname === "/legal" || pathname.startsWith("/legal/")) {
    return NextResponse.next({ request });
  }
  const configured = isSupabaseConfigured();
  let response = NextResponse.next({ request });
  let isAuthenticated = false;

  if (configured) {
    const { url, publishableKey } = getSupabaseConfig();
    const remember = request.cookies.get(REMEMBER_COOKIE)?.value !== "0";
    const supabase = createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(
              name,
              value,
              applySessionPersistence(options, remember),
            ),
          );
        },
      },
    });

    const { data, error } = await supabase.auth.getClaims();
    isAuthenticated = !error && Boolean(data?.claims?.sub);

    const userId = data?.claims?.sub;
    if (isAuthenticated && userId && pathname.startsWith("/api/")) {
      const allow = request.method === "PUT" ? allowWrite :
        pathname.startsWith("/api/itu/curriculum/") ? allowCurriculum : allowRead;
      if (!allow(userId)) {
        securityEvent("limited");
        const limited = NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "60" } });
        response.cookies.getAll().forEach(cookie => limited.cookies.set(cookie));
        return limited;
      }
    }

    if (
      isAuthenticated &&
      (request.nextUrl.pathname === "/login" ||
        request.nextUrl.pathname === "/signup" || pathname.startsWith("/api/itu/"))
    ) {
      const { data: userData, error: userError } =
        await supabase.auth.getUser();
      isAuthenticated =
        !userError && Boolean(userData.user?.email_confirmed_at);
    }
  }

  const decision = getRouteDecision(
    request.nextUrl.pathname,
    request.nextUrl.search,
    isAuthenticated,
  );

  if (decision.type === "app") {
    const redirectResponse = NextResponse.redirect(new URL("/", request.url));
    response.cookies.getAll().forEach((cookie) =>
      redirectResponse.cookies.set(cookie),
    );
    return redirectResponse;
  }

  if (decision.type === "login") {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      securityEvent("access_denied");
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }

    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", decision.next);
    const redirectResponse = NextResponse.redirect(loginUrl);
    response.cookies.getAll().forEach((cookie) =>
      redirectResponse.cookies.set(cookie),
    );
    return redirectResponse;
  }

  return response;
}
