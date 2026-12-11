import { emptyAccounts, pickDust, type PriceInfo } from "@/lib/dust";
import { getReport } from "@/lib/report-cache";
import { getTokenAccounts, isAddress, rpc } from "@/lib/solana";

export const maxDuration = 60;

/** GET → live list of tiny balances (priced with this week's report) and empty token accounts. Read-only. */
export async function GET(_req: Request, ctx: RouteContext<"/api/dust/[address]">) {
  const { address } = await ctx.params;
  if (!isAddress(address)) return Response.json({ error: "bad address" }, { status: 400 });
  try {
    const [report, accounts, lamports] = await Promise.all([getReport(address), getTokenAccounts(rpc(), address), rpc().call<{ value: number }>("getBalance", [address, { commitment: "confirmed" }])]);
    const prices = new Map<string, PriceInfo>();
    for (const t of report.tokens) if (t.amount > 0 && t.valueUsd > 0) prices.set(t.mint, { symbol: t.symbol, name: t.name, image: t.image, priceUsd: t.valueUsd / t.amount });
    return Response.json({ dust: pickDust(accounts, prices), empty: emptyAccounts(accounts), solLamports: lamports.value }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ error: "read failed" }, { status: 502 });
  }
}
