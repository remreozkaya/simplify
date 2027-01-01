import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { GET } from "@/app/api/health/route";
import { updateSession } from "@/lib/supabase/proxy";
import { onRequestError } from "@/instrumentation";

it("serves only the exact liveness path without authentication or cache", async () => {
  const proxy = await updateSession(new NextRequest("https://test.invalid/api/health"));
  expect(proxy.headers.get("x-middleware-next")).toBe("1");
  const response = GET();
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
  for (const path of ["/api/health/private", "/api/academic-records"]) {
    expect((await updateSession(new NextRequest("https://test.invalid" + path))).status).toBe(401);
  }
});

it("emits only the route template and error category", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    await onRequestError(new Error("private"), {
      method: "GET", path: "/auth/callback?code=private", headers: { cookie: "private" },
    }, { routerKind: "App Router", routePath: "/auth/callback", routeType: "route", revalidateReason: undefined });
    expect(log.mock.calls).toEqual([[JSON.stringify({
      event: "simplify.request_error", route: "/auth/callback", type: "route",
    })]]);
  } finally {
    log.mockRestore();
  }
});
