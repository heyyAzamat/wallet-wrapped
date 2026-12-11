/** In-memory report cache (per server instance). Keyed by a hash of the address — addresses are not logged or stored. */
import { createHash } from "node:crypto";
import { buildReport, type Progress, type WrappedReport } from "./report";

const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; report: WrappedReport }>();
const inflight = new Map<string, Promise<WrappedReport>>();
const listeners = new Map<string, Set<Progress>>();

const key = (address: string) => createHash("sha256").update(address).digest("hex").slice(0, 32);

export function cachedReport(address: string): WrappedReport | null {
  const hit = cache.get(key(address));
  return hit && Date.now() - hit.at < TTL ? hit.report : null;
}

export async function getReport(address: string, onProgress?: Progress): Promise<WrappedReport> {
  const k = key(address);
  const hit = cachedReport(address);
  if (hit) return hit;
  if (onProgress) {
    if (!listeners.has(k)) listeners.set(k, new Set());
    listeners.get(k)!.add(onProgress);
  }
  let p = inflight.get(k);
  if (!p) {
    p = buildReport(address, { onProgress: (s, d) => listeners.get(k)?.forEach((l) => l(s, d)) })
      .then((report) => {
        cache.set(k, { at: Date.now(), report });
        if (cache.size > 500) cache.delete(cache.keys().next().value as string);
        return report;
      })
      .finally(() => {
        inflight.delete(k);
        listeners.delete(k);
      });
    inflight.set(k, p);
  }
  return p;
}
