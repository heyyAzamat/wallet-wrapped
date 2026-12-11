/**
 * Price lookups for any Solana mint, from CoinGecko:
 *  - CoinGecko-listed coins: current price /simple/price, history /coins/{id}/market_chart/range (hourly)
 *  - everything else: current DEX price from /onchain tokens/multi, history from onchain token OHLCV (hourly)
 * One source per token, so the start and end prices are comparable.
 */
import { type CoinGecko, type OnchainToken, type Point, type Series, listedHistory, onchainHistory, onchainTokens, simplePrices } from "./coingecko";
import { WSOL_MINT } from "./solana";
import { HOUR, limiter } from "./util";

export const MIN_LIQUIDITY_USD = 1_000;

export type PriceSource = "coingecko" | "onchain";
export type TokenMeta = OnchainToken & { listed: boolean; priceSource: PriceSource | null; priceNow: number | null; change24h: number | null };

/** Nearest point to `t` within `toleranceMs`; prefers the last point at or before `t`. */
export function priceAtTime(points: Point[], t: number, toleranceMs = 3 * HOUR): number | null {
  if (!points.length) return null;
  let lo = 0, hi = points.length - 1;
  if (t < points[0][0]) return points[0][0] - t <= toleranceMs ? points[0][1] : null;
  if (t >= points[hi][0]) return t - points[hi][0] <= toleranceMs ? points[hi][1] : null;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const before = points[lo], after = points[hi];
  if (t - before[0] <= toleranceMs) return before[1];
  if (after[0] - t <= toleranceMs) return after[1];
  return null;
}

/** Resolve metadata + current price for many mints (batched). */
export async function resolveTokens(client: CoinGecko, mints: string[]): Promise<Map<string, TokenMeta>> {
  const onchain = await onchainTokens(client, mints);
  const ids = [...onchain.values()].map((t) => t.coingeckoId).filter((x): x is string => !!x);
  const listed = ids.length ? await simplePrices(client, ids) : new Map();
  const out = new Map<string, TokenMeta>();
  for (const mint of mints) {
    const t = onchain.get(mint);
    if (!t) continue;
    const l = t.coingeckoId ? listed.get(t.coingeckoId) : undefined;
    let priceSource: PriceSource | null = null;
    let priceNow: number | null = null;
    if (l) {
      priceSource = "coingecko";
      priceNow = l.price;
    } else if (t.priceUsd !== null && (t.reserveUsd ?? 0) >= MIN_LIQUIDITY_USD) {
      priceSource = "onchain";
      priceNow = t.priceUsd;
    }
    out.set(mint, { ...t, listed: !!l, priceSource, priceNow, change24h: l?.change24h ?? null });
  }
  return out;
}

/** Hourly price + volume history for the priced tokens, from `fromMs` to now. */
export async function loadHistories(client: CoinGecko, metas: TokenMeta[], fromMs: number, toMs: number): Promise<Map<string, Series>> {
  const out = new Map<string, Series>();
  const limit = limiter(8);
  await Promise.all(
    metas.map((m) =>
      limit(async () => {
        try {
          const s = m.priceSource === "coingecko" && m.coingeckoId ? await listedHistory(client, m.coingeckoId, fromMs, toMs) : m.priceSource === "onchain" ? await onchainHistory(client, m.mint, fromMs, toMs) : null;
          if (s) out.set(m.mint, s);
        } catch {
          /* leave unset → this token is treated as unpriced for history */
        }
      }),
    ),
  );
  return out;
}

export const SOL_ID = "solana";
export const isSol = (mint: string) => mint === WSOL_MINT;
