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
