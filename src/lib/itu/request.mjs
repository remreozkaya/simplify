const origins = new Set([
  "https://obs.itu.edu.tr",
  "https://www.sis.itu.edu.tr",
  "https://www.takvim.sis.itu.edu.tr",
]);

const maxBytes = 4 * 1024 * 1024;
let active = 0;
let lastWarning = -Infinity;
const pending = new Set();

async function acquire(signal) {
  signal.throwIfAborted();
  if (active < 12) {
    active++;
    return;
  }
  if (pending.size >= 128) throw new Error("Upstream queue full");
  await new Promise((resolve, reject) => {
    const start = () => {
      signal.removeEventListener("abort", abort);
      resolve();
    };
    function abort() {
      pending.delete(start);
      reject(signal.reason);
    }
    pending.add(start);
    signal.addEventListener("abort", abort, { once: true });
  });
}

async function readBounded(response) {
  if (!response.ok || !response.body || Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    if (!response.ok) return new Response(null, { status: response.status });
    throw new Error("Invalid upstream size");
  }
  const reader = response.body.getReader();
  const chunks = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxBytes || chunks.length >= 16384) {
      await reader.cancel();
      throw new Error("Upstream limit exceeded");
    }
    chunks.push(value);
  }
  if (!bytes) throw new Error("Empty upstream response");
  return new Response(new Blob(chunks), { status: response.status });
}

/** @param {URL|string} input @param {RequestInit} [options] */
export async function requestItu(input, options = {}) {
  const url = new URL(input);
  if (!origins.has(url.origin) || url.username || url.password || url.href.length > 4096) {
    throw new Error("Unexpected academic source");
  }
  const deadline = AbortSignal.timeout(25000);
  const signal = options.signal ? AbortSignal.any([deadline, options.signal]) : deadline;
  try {
    await acquire(signal);
    try {
      // Raw responses must pass the stream limits before any parser or catalog cache.
      const response = await fetch(url, {
        ...options, signal, redirect: "error", credentials: "omit", cache: "no-store",
      });
      if (response.redirected || (response.status >= 300 && response.status < 400)) {
        await response.body?.cancel();
        throw new Error("Unexpected academic redirect");
      }
      return await readBounded(response);
    } finally {
      const next = pending.values().next().value;
      if (next) {
        pending.delete(next);
        next();
      } else active--;
    }
  } catch (error) {
    if (Date.now() - lastWarning >= 60000) {
      console.warn("security", "upstream_failure");
      lastWarning = Date.now();
    }
    throw error;
  }
}
