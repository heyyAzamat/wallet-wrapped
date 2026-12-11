/**
 * CoinGecko API client (Pro/Analyst key; endpoints verified against docs.coingecko.com and live calls 11 Dec 2026).
 * - Base https://pro-api.coingecko.com/api/v3, header `x-cg-pro-api-key`.
 * - Self-throttles below the plan limit, retries 429/5xx with Retry-After, caches by URL.
 * - Degrades gracefully: if the key is missing, rejected or expired (the hackathon key ends 31 Dec), it falls back
 *   to the keyless public API (https://api.coingecko.com/api/v3) and marks results as "partial".
 */
import { TtlCache, backoffMs, chunk, pacer, sleep } from "./util";

export const CG_PRO = "https://pro-api.coingecko.com/api/v3";
export const CG_PUBLIC = "https://api.coingecko.com/api/v3";
/** Keyless on-chain data (CoinGecko's GeckoTerminal API): the public CoinGecko API rejects /onchain without a key. */
export const GT_PUBLIC = "https://api.geckoterminal.com/api/v2";

export class CoinGeckoError extends Error {
  constructor(public status: number, public path: string, message: string) {
    super(message);
  }
}

type Params = Record<string, string | number | boolean | undefined>;
export type CgStatus = { mode: "pro" | "public"; calls: number; errors: number };

export function createCoinGecko(opts: { apiKey?: string; fetchImpl?: typeof fetch; rpm?: number; maxRetries?: number } = {}) {
  const apiKey = opts.apiKey ?? process.env.COINGECKO_API_KEY ?? "";
  const f = opts.fetchImpl ?? fetch;
  const maxRetries = opts.maxRetries ?? 4;
  const wait = pacer((opts.rpm ?? 400) / 60);
  const waitPublic = pacer(0.4); // keyless API: ~5–15 calls/min, keep well under
  const cache = new TtlCache();
  const status: CgStatus = { mode: apiKey ? "pro" : "public", calls: 0, errors: 0 };

  async function request<T>(path: string, params: Params): Promise<T> {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, String(v));
    for (let attempt = 0; ; attempt++) {
      const pro = status.mode === "pro";
      await (pro ? wait() : waitPublic());
      const base = pro ? CG_PRO : path.startsWith("/onchain/") ? GT_PUBLIC : CG_PUBLIC;
      const url = `${base}${pro ? path : path.replace(/^\/onchain/, "")}${qs.size ? `?${qs}` : ""}`;
      let res: Response;
      try {
        res = await f(url, { headers: pro ? { accept: "application/json", "x-cg-pro-api-key": apiKey } : { accept: "application/json" } });
      } catch (e) {
        status.errors++;
        if (attempt >= maxRetries) throw e;
        await sleep(backoffMs(attempt));
        continue;
      }
      status.calls++;
      if (res.ok) return (await res.json()) as T;
      status.errors++;
      if (pro && (res.status === 401 || res.status === 403)) {
        // Key rejected/expired → degrade to the public API for the rest of this process.
        status.mode = "public";
        continue;
      }
      if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
        const ra = Number(res.headers.get("retry-after"));
        await sleep(backoffMs(attempt, Number.isFinite(ra) ? ra * 1000 : undefined));
        continue;
      }
      const body = await res.text().catch(() => "");
      throw new CoinGeckoError(res.status, path, `CoinGecko ${res.status} on ${path}: ${body.slice(0, 160)}`);
    }
  }

  /** GET with cache. ttlMs = how long the response is reused. */
  function get<T>(path: string, params: Params = {}, ttlMs = 60_000): Promise<T> {
    const key = `${path}?${JSON.stringify(params)}`;
    return cache.get(key, ttlMs, () => request<T>(path, params));
  }

  return { get, status, clearCache: () => cache.clear() };
}

export type CoinGecko = ReturnType<typeof createCoinGecko>;

let shared: CoinGecko | undefined;
export const cg = () => (shared ??= createCoinGecko());

// ---------------- Typed endpoint wrappers ----------------

export type OnchainToken = {
  mint: string;
  name: string;
  symbol: string;
  decimals: number | null;
  image: string | null;
  coingeckoId: string | null;
  priceUsd: number | null;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null;
  topPoolCreatedAt: string | null;
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

type MultiResp = {
  data: { attributes: Record<string, unknown>; relationships?: { top_pools?: { data: { id: string }[] } } }[];
  included?: { id: string; attributes: Record<string, unknown> }[];
};

/** GET /onchain/networks/solana/tokens/multi/{addresses}?include=top_pools — up to 30 mints per call. */
export async function onchainTokens(client: CoinGecko, mints: string[]): Promise<Map<string, OnchainToken>> {
  const out = new Map<string, OnchainToken>();
  const batches = chunk([...new Set(mints)], 30);
  await Promise.all(
    batches.map(async (batch) => {
      const r = await client.get<MultiResp>(`/onchain/networks/solana/tokens/multi/${batch.join(",")}`, { include: "top_pools" }, 5 * 60_000);
      const pools = new Map((r.included ?? []).map((p) => [p.id, p.attributes]));
      for (const t of r.data ?? []) {
        const a = t.attributes;
        const topId = t.relationships?.top_pools?.data?.[0]?.id;
        const pool = topId ? pools.get(topId) : undefined;
        const mint = String(a.address);
        out.set(mint, {
          mint,
          name: String(a.name ?? ""),
          symbol: String(a.symbol ?? ""),
          decimals: num(a.decimals),
          image: (a.image_url as string) && a.image_url !== "missing.png" ? (a.image_url as string) : null,
          coingeckoId: (a.coingecko_coin_id as string) ?? null,
          priceUsd: num(a.price_usd),
          reserveUsd: num(a.total_reserve_in_usd),
          volume24hUsd: num((a.volume_usd as Record<string, unknown> | undefined)?.h24),
          marketCapUsd: num(a.market_cap_usd),
          topPoolCreatedAt: (pool?.pool_created_at as string) ?? null,
        });
      }
    }),
  );
  return out;
}

/** GET /simple/price — current prices for CoinGecko-listed coins. */
export async function simplePrices(client: CoinGecko, ids: string[], vs = "usd"): Promise<Map<string, { price: number; change24h: number | null }>> {
  const out = new Map<string, { price: number; change24h: number | null }>();
  for (const batch of chunk([...new Set(ids)], 250)) {
    const r = await client.get<Record<string, Record<string, number>>>("/simple/price", { ids: batch.join(","), vs_currencies: vs, include_24hr_change: true }, 60_000);
    for (const [id, v] of Object.entries(r)) if (typeof v[vs] === "number") out.set(id, { price: v[vs], change24h: v[`${vs}_24h_change`] ?? null });
  }
  return out;
}

export type Point = [ms: number, value: number];
export type Series = { prices: Point[]; volumes: Point[]; source: string };

/**
 * GET /coins/{id}/market_chart/range?vs_currency=usd&from&to — hourly points for ranges of 1–90 days.
 * `to` is rounded to the hour so wallets share the cache.
 */
export async function listedHistory(client: CoinGecko, id: string, fromMs: number, toMs: number): Promise<Series> {
  const from = Math.floor(fromMs / 3_600_000) * 3600;
  const to = Math.ceil(toMs / 3_600_000) * 3600;
  const r = await client.get<{ prices: Point[]; total_volumes: Point[] }>(`/coins/${id}/market_chart/range`, { vs_currency: "usd", from, to }, 30 * 60_000);
  return { prices: r.prices ?? [], volumes: r.total_volumes ?? [], source: `/coins/${id}/market_chart/range` };
}

/**
 * GET /onchain/networks/solana/tokens/{mint}/ohlcv/hour — hourly candles across the token's pools (for tokens
 * CoinGecko does not list). Returns close prices and hourly USD volume, oldest first.
 */
export async function onchainHistory(client: CoinGecko, mint: string, fromMs: number, toMs: number): Promise<Series> {
  const hours = Math.min(1000, Math.ceil((toMs - fromMs) / 3_600_000) + 2);
  const before = Math.ceil(toMs / 3_600_000) * 3600;
  const r = await client.get<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `/onchain/networks/solana/tokens/${mint}/ohlcv/hour`,
    { limit: hours, before_timestamp: before, currency: "usd" },
    30 * 60_000,
  );
  const list = (r.data?.attributes?.ohlcv_list ?? []).slice().sort((a, b) => a[0] - b[0]);
  return {
    prices: list.map((c) => [c[0] * 1000, c[4]] as Point),
    volumes: list.map((c) => [c[0] * 1000, c[5]] as Point),
    source: `/onchain/networks/solana/tokens/${mint.slice(0, 6)}…/ohlcv/hour`,
  };
}

export type FiatRate = { code: string; name: string; unit: string; perUsd: number };

/** GET /exchange_rates — BTC-based rates; we derive "units of fiat per 1 USD". Includes KZT, UZS, RUB, EUR… */
export async function fiatRates(client: CoinGecko): Promise<Map<string, FiatRate>> {
  const r = await client.get<{ rates: Record<string, { name: string; unit: string; value: number; type: string }> }>("/exchange_rates", {}, 30 * 60_000);
  const usd = r.rates.usd?.value;
  const out = new Map<string, FiatRate>();
  if (!usd) return out;
  for (const [code, v] of Object.entries(r.rates)) {
    if (v.type !== "fiat") continue;
    out.set(code, { code, name: v.name, unit: v.unit, perUsd: v.value / usd });
  }
  return out;
}

/** GET /coins/{id} (no tickers/market data) → category names. */
export async function coinCategories(client: CoinGecko, id: string): Promise<string[]> {
  const r = await client.get<{ categories?: (string | null)[] }>(
    `/coins/${id}`,
    { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false, sparkline: false },
    24 * 3_600_000,
  );
  return (r.categories ?? []).filter((c): c is string => !!c);
}

/** GET /coins/categories/list → name → category_id. */
export async function categoryIds(client: CoinGecko): Promise<Map<string, string>> {
  const r = await client.get<{ category_id: string; name: string }[]>("/coins/categories/list", {}, 24 * 3_600_000);
  return new Map(r.map((c) => [c.name, c.category_id]));
}

/**
 * Category performance over 7 days: GET /coins/markets?category=…&price_change_percentage=7d (top 20 by market cap),
 * market-cap weighted average of the 7-day change.
 */
export async function categoryChange7d(client: CoinGecko, categoryId: string): Promise<{ change7d: number; coins: number } | null> {
  const r = await client.get<{ market_cap: number | null; price_change_percentage_7d_in_currency: number | null }[]>(
    "/coins/markets",
    { vs_currency: "usd", category: categoryId, order: "market_cap_desc", per_page: 20, page: 1, price_change_percentage: "7d" },
    30 * 60_000,
  );
  let w = 0, s = 0, n = 0;
  for (const c of r) {
    if (!c.market_cap || c.price_change_percentage_7d_in_currency == null) continue;
    w += c.market_cap;
    s += c.market_cap * c.price_change_percentage_7d_in_currency;
    n++;
  }
  return w > 0 && n >= 3 ? { change7d: s / w, coins: n } : null;
}

/** GET /global → total market cap change in the last 24h (context only). */
export async function globalMarket(client: CoinGecko): Promise<{ marketCapChange24h: number | null }> {
  const r = await client.get<{ data?: { market_cap_change_percentage_24h_usd?: number } }>("/global", {}, 5 * 60_000);
  return { marketCapChange24h: r.data?.market_cap_change_percentage_24h_usd ?? null };
}
