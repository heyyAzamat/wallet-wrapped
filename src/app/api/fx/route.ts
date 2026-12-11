import { cg, fiatRates } from "@/lib/coingecko";

/** Fiat currencies CoinGecko supports (from /exchange_rates, which also includes KZT/UZS), with units per 1 USD. */
export async function GET() {
  try {
    const rates = await fiatRates(cg());
    const popular = ["usd", "eur", "kzt", "rub", "gbp", "uah", "try", "inr", "brl", "jpy", "cny", "uzs"];
    const list = [...rates.values()].sort((a, b) => {
      const ia = popular.indexOf(a.code), ib = popular.indexOf(b.code);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      return a.name.localeCompare(b.name);
    });
    return Response.json({ updatedAt: Date.now(), currencies: list }, { headers: { "cache-control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
  } catch {
    return Response.json({ updatedAt: Date.now(), currencies: [{ code: "usd", name: "US Dollar", unit: "$", perUsd: 1 }], degraded: true });
  }
}
