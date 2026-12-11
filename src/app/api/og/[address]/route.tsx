import { ImageResponse } from "next/og";
import { cg, fiatRates } from "@/lib/coingecko";
import { homeCard, ogFonts, renderCard, renderSquare } from "@/lib/og";
import { getReport } from "@/lib/report-cache";
import { isAddress } from "@/lib/solana";
import { USD, type Lang } from "@/i18n/format";

export const maxDuration = 60;

/** GET /api/og/{address}?card=0..6&cur=kzt&lang=ru → PNG share card (1200×630); &shape=square → 1080×1080 Blink icon. /api/og/home → generic card. */
export async function GET(req: Request, ctx: RouteContext<"/api/og/[address]">) {
  const { address } = await ctx.params;
  const url = new URL(req.url);
  const fonts = await ogFonts();
  const headers = { "cache-control": "public, max-age=600, s-maxage=3600" };
  const square = url.searchParams.get("shape") === "square";
  const sq = { width: 1080, height: 1080, fonts };
  if (address === "home" || !isAddress(address)) {
    if (square) return new ImageResponse(renderSquare(null, USD, "en"), { ...sq, headers });
    return new ImageResponse(homeCard(), { width: 1200, height: 630, fonts, headers });
  }

  const card = Math.max(0, Math.min(6, Number(url.searchParams.get("card") ?? 1) || 0));
  const lang = (["en", "ru", "kk"].includes(url.searchParams.get("lang") ?? "") ? url.searchParams.get("lang") : "en") as Lang;
  const cur = (url.searchParams.get("cur") ?? "usd").toLowerCase();
  try {
    const [report, rates] = await Promise.all([getReport(address), fiatRates(cg()).catch(() => new Map())]);
    const fiat = rates.get(cur) ?? USD;
    if (square) return new ImageResponse(renderSquare(report, fiat, lang), { ...sq, headers });
    return new ImageResponse(renderCard(report, card, fiat, lang), { width: 1200, height: 630, fonts, headers });
  } catch {
    if (square) return new ImageResponse(renderSquare(null, USD, lang), { ...sq, headers: { "cache-control": "no-store" } });
    return new ImageResponse(homeCard(), { width: 1200, height: 630, fonts, headers: { "cache-control": "no-store" } });
  }
}
