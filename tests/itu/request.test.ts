import { afterEach, expect, it, vi } from "vitest";
import { requestItu } from "@/lib/itu/request.mjs";

const origin = "https://obs.itu.edu.tr";
afterEach(() => vi.unstubAllGlobals());

it("restricts destinations and rejects redirects without following them", async () => {
  const fetch = vi.fn(async () => Response.redirect(origin + "/other"));
  vi.stubGlobal("fetch", fetch);
  for (const url of ["http://obs.itu.edu.tr", origin + ".invalid", origin + ":8443", "https://user@obs.itu.edu.tr"]) {
    await expect(requestItu(url)).rejects.toThrow();
  }
  expect(fetch).not.toHaveBeenCalled();
  await expect(requestItu(origin)).rejects.toThrow();
  expect(fetch).toHaveBeenCalledWith(new URL(origin), expect.objectContaining({ redirect: "error", credentials: "omit" }));
});

it("caps declared and streamed bytes, preserves missing prerequisite status", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce(new Response("x", {headers:{"content-length":"9999999"}}))
    .mockResolvedValueOnce(new Response(new Uint8Array(4194305)))
    .mockResolvedValueOnce(new Response(null,{status:404})));
  await expect(requestItu(origin)).rejects.toThrow();
  await expect(requestItu(origin)).rejects.toThrow();
  expect((await requestItu(origin)).status).toBe(404);
});

it("bounds concurrency and queue length, recovers after cancellation", async () => {
  let peak = 0, active = 0;
  vi.stubGlobal("fetch", async () => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return new Response("ok");
  });
  const load = Array.from({length: 150}, () => requestItu(origin));
  const results = await Promise.allSettled(load);
  expect(results.filter(r => r.status === "fulfilled")).toHaveLength(140);
  expect(peak).toBe(12);
  await expect(requestItu(origin, {signal:AbortSignal.abort()})).rejects.toThrow();
  expect(await (await requestItu(origin)).text()).toBe("ok");
});

it("shares public lookups, skips incomplete data and retries failures", async () => {
  const { publicCache } = await import("@/lib/itu/services/publicCache");
  const cache = publicCache<number>(60, n => n > 0);
  const load = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce(0).mockResolvedValue(2);
  await expect(cache("a",load)).rejects.toThrow();
  expect(await cache("a",load)).toBe(0);
  expect(await Promise.all([cache("a",load),cache("a",load)])).toEqual([2,2]);
  expect(await cache("a",load)).toBe(2);
  expect(load).toHaveBeenCalledTimes(3);
});
