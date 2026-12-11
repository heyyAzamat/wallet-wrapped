import { describe, expect, it, vi } from "vitest";
import { priceAtTime } from "../src/lib/prices";
import { createCoinGecko, fiatRates, onchainTokens } from "../src/lib/coingecko";
import { parseBalances, toUi } from "../src/lib/wallet";

const H = 3_600_000;

describe("priceAtTime", () => {
  const pts: [number, number][] = [[0, 1], [H, 2], [2 * H, 3], [10 * H, 4]];
  it("exact hit", () => expect(priceAtTime(pts, H)).toBe(2));
  it("prefers the last point before", () => expect(priceAtTime(pts, 1.6 * H)).toBe(2));
  it("uses the next point when the previous is too far", () => expect(priceAtTime(pts, 9 * H)).toBe(4));
  it("null when there is a gap", () => expect(priceAtTime(pts, 6 * H)).toBeNull());
  it("before the first and after the last point (within tolerance)", () => {
    expect(priceAtTime(pts, -H)).toBe(1);
    expect(priceAtTime(pts, 12 * H)).toBe(4);
    expect(priceAtTime(pts, 20 * H)).toBeNull();
  });
});

function fakeFetch(handler: (url: string, init?: RequestInit) => { status?: number; body: unknown; headers?: Record<string, string> }) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    const r = handler(String(url), init);
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: r.headers });
  }) as unknown as typeof fetch;
}

describe("CoinGecko client", () => {
  it("sends the pro key header and caches", async () => {
    const f = fakeFetch(() => ({ body: { rates: { usd: { name: "US Dollar", unit: "$", value: 50000, type: "fiat" }, kzt: { name: "Kazakhstani Tenge", unit: "₸", value: 25_000_000, type: "fiat" }, eth: { name: "Ether", unit: "ETH", value: 30, type: "crypto" } } } }));
    const c = createCoinGecko({ apiKey: "k", fetchImpl: f, rpm: 6000 });
    const r = await fiatRates(c);
    await fiatRates(c);
    expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0];
    expect(url).toBe("https://pro-api.coingecko.com/api/v3/exchange_rates");
    expect((init.headers as Record<string, string>)["x-cg-pro-api-key"]).toBe("k");
    expect(r.get("kzt")!.perUsd).toBe(500);
    expect(r.has("eth")).toBe(false);
  });

  it("retries on 429 then succeeds", async () => {
    let n = 0;
    const f = fakeFetch(() => (++n === 1 ? { status: 429, body: {}, headers: { "retry-after": "0.01" } } : { body: { rates: {} } }));
    const c = createCoinGecko({ apiKey: "k", fetchImpl: f, rpm: 6000 });
    await fiatRates(c);
    expect(n).toBe(2);
  });

  it("falls back to the keyless public API when the key is rejected", async () => {
    const urls: string[] = [];
    const f = fakeFetch((u) => {
      urls.push(u);
      return u.startsWith("https://pro-api") ? { status: 401, body: { error: "expired" } } : { body: { rates: {} } };
    });
    const c = createCoinGecko({ apiKey: "k", fetchImpl: f, rpm: 6000 });
    await fiatRates(c);
    expect(urls[1]).toBe("https://api.coingecko.com/api/v3/exchange_rates");
    expect(c.status.mode).toBe("public");
  });

  it("keyless mode sends on-chain calls to GeckoTerminal", async () => {
    const urls: string[] = [];
    const f = fakeFetch((u) => (urls.push(u), { body: { data: [] } }));
    const c = createCoinGecko({ fetchImpl: f });
    await c.get("/onchain/networks/solana/tokens/multi/M1", { include: "top_pools" });
    await c.get("/simple/price", { ids: "solana", vs_currencies: "usd" });
    expect(urls[0]).toBe("https://api.geckoterminal.com/api/v2/networks/solana/tokens/multi/M1?include=top_pools");
    expect(urls[1]).toMatch(/^https:\/\/api\.coingecko\.com\/api\/v3\/simple\/price/);
  });

  it("parses tokens/multi with top pool", async () => {
    const f = fakeFetch(() => ({
      body: {
        data: [{ attributes: { address: "M1", name: "Bonk", symbol: "Bonk", decimals: 5, image_url: "missing.png", coingecko_coin_id: "bonk", price_usd: "0.00002", total_reserve_in_usd: "1500000.5", volume_usd: { h24: "1000" }, market_cap_usd: null }, relationships: { top_pools: { data: [{ id: "solana_P1" }] } } }],
        included: [{ id: "solana_P1", attributes: { pool_created_at: "2024-01-01T00:00:00Z" } }],
      },
    }));
    const m = await onchainTokens(createCoinGecko({ apiKey: "k", fetchImpl: f, rpm: 6000 }), ["M1"]);
    expect(m.get("M1")).toMatchObject({ symbol: "Bonk", image: null, coingeckoId: "bonk", priceUsd: 0.00002, reserveUsd: 1500000.5, topPoolCreatedAt: "2024-01-01T00:00:00Z" });
  });
});

describe("parseBalances", () => {
  const acc = (pubkey: string, mint: string, amount: string, decimals: number, program: "spl-token" | "spl-token-2022" = "spl-token") => ({
    pubkey,
    program,
    account: { lamports: 2039280, data: { program, parsed: { type: "account", info: { mint, owner: "O", tokenAmount: { amount, decimals, uiAmountString: "" } } } } },
  });
  it("merges SOL + wSOL, separates NFTs, counts empty accounts, keeps Token-2022", () => {
    const b = parseBalances(1_500_000_000, [
      acc("a1", "So11111111111111111111111111111111111111112", "500000000", 9),
      acc("a2", "USDC", "1234567", 6),
      acc("a3", "USDC", "1000000", 6),
      acc("a4", "NFT1", "1", 0),
      acc("a5", "EMPTY", "0", 6),
      acc("a6", "T22", "42000", 3, "spl-token-2022"),
    ]);
    const by = Object.fromEntries(b.holdings.map((h) => [h.mint, h]));
    expect(by["So11111111111111111111111111111111111111112"].amount).toBe(2);
    expect(by.USDC.amount).toBeCloseTo(2.234567);
    expect(by.USDC.accounts).toEqual(["a2", "a3"]);
    expect(by.T22).toMatchObject({ amount: 42, program: "spl-token-2022" });
    expect(b.nfts).toHaveLength(1);
    expect(b.emptyAccounts).toBe(1);
  });
  it("toUi handles big integers exactly", () => {
    expect(toUi(BigInt("123456789012345678"), 9)).toBeCloseTo(123456789.012345678);
    expect(toUi(BigInt(5), 6)).toBe(0.000005);
  });
});
