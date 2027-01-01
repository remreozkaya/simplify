// Only for parsed public catalogs. Share in-flight work and cap retained data
// at 32 entries of at most 256 KiB each per cache (serialized).
export function publicCache<T>(seconds: number, complete: (value: T) => boolean) {
  const entries = new Map<string, { expires: number; json: string }>();
  const pending = new Map<string, Promise<T>>();
  return async (key: string, load: () => Promise<T>) => {
    const hit = entries.get(key);
    if (hit && hit.expires > Date.now()) return JSON.parse(hit.json) as T;
    const existing = pending.get(key);
    if (existing) return existing;
    if (pending.size >= 32) throw new Error("Catalog busy");
    const task = load().then(value => {
      if (complete(value)) {
        const json = JSON.stringify(value);
        if (Buffer.byteLength(json) <= 256 * 1024) {
          entries.delete(key);
          if (entries.size >= 32) entries.delete(entries.keys().next().value!);
          entries.set(key, { json, expires: Date.now() + seconds * 1000 });
        }
      }
      return value;
    }).finally(() => pending.delete(key));
    pending.set(key, task);
    return task;
  };
}
