import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import { proxy } from "@/proxy";
import { createBudget } from "@/lib/security/budget";

vi.mock("@/lib/supabase/proxy", () => ({updateSession: () => new Response(null, {status: 204})}));
it("rejects ambiguous parameters and unsafe methods before authentication", async () => {
  const url = "https://example.test";
  for (const path of ["/api/itu/courses?branchId=1&branchId=2","/auth/callback?code=a&code=b"]) {
    expect((await proxy(new NextRequest(url+path))).status).toBe(400);
  }
  expect((await proxy(new NextRequest(url+"/api/itu/course-credits?code=a&code=b"))).status).toBe(204);
  expect((await proxy(new NextRequest(url+"/api/health",{ method:"POST" }))).status).toBe(405);
  expect((await proxy(new NextRequest(url+"/login",{ method:"POST" }))).status).toBe(403);
});

it("keeps quotas separate with a fixed window and bounded key count", () => {
  const allow = createBudget(2, 60, 2);
  expect([allow("a",0),allow("a",1),allow("a",2),allow("b",2),allow("a",60)]).toEqual([true,true,false,true,true]);
  for (let i=0;i<1000;i++) expect(allow(String(i),61)).toBe(true);
});

it("uses only the platform IP for the shared Vercel production write budget", async () => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://example.test");
  const callback = (ip: string) => proxy(new NextRequest("https://example.test/auth/callback", {
    headers: { "x-vercel-forwarded-for": ip },
  }));
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    for (let n = 0; n < 600; n++) {
      expect((await callback("192.0.2.1")).status).toBe(204);
    }
    const response = await proxy(new NextRequest("https://example.test/login", {
      method: "POST",
      headers: {
        origin: "https://example.test",
        "x-vercel-forwarded-for": "192.0.2.1",
        "x-simplify-client-ip": "192.0.2.2",
        "x-forwarded-for": "192.0.2.3",
      },
    }));
    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect((await callback("192.0.2.2")).status).toBe(204);
    vi.stubEnv("VERCEL", undefined);
    expect((await callback("192.0.2.1")).status).toBe(204);
  } finally {
    vi.unstubAllEnvs();
    warn.mockRestore();
  }
});
