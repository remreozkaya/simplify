// Per-process backstop. Edge and provider quotas must cover all instances.
export function createBudget(limit: number, interval = 60_000, capacity = 4096) {
  const buckets = new Map<string, { until: number; count: number }>();
  return (key: string, now = Date.now()) => {
    const bucket = buckets.get(key);
    if (bucket && bucket.until > now) {
      if (bucket.count >= limit) return false;
      bucket.count++;
      return true;
    }
    buckets.delete(key);
    if (buckets.size >= capacity) buckets.delete(buckets.keys().next().value!);
    buckets.set(key, { until: now + interval, count: 1 });
    return true;
  };
}

const allowLog = createBudget(10);
export function securityEvent(event: "auth_failure" | "access_denied" | "limited" |
  "password_changed" | "revocation_failed" | "account_deleted" | "upstream_failure") {
  if (allowLog(event)) console.warn("security", event);
}
