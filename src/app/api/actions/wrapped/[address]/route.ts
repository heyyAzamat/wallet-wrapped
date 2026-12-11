import { createActionHeaders, type ActionError, type ActionPostRequest, type ActionPostResponse } from "@solana/actions";
import { cg, fiatRates } from "@/lib/coingecko";
import { buildGet, stampResponse } from "@/lib/blink";
import { getReport } from "@/lib/report-cache";
import { isAddress, rpc } from "@/lib/solana";
import { USD, type Lang } from "@/i18n/format";

export const maxDuration = 60;
const headers = createActionHeaders({ chainId: "mainnet", actionVersion: "2.4" });

function params(req: Request) {
  const url = new URL(req.url);
  const lang = (["en", "ru", "kk"].includes(url.searchParams.get("lang") ?? "") ? url.searchParams.get("lang") : "en") as Lang;
  const cur = (url.searchParams.get("cur") ?? "usd").toLowerCase().replace(/[^a-z]/g, "").slice(0, 6) || "usd";
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || url.origin;
  return { url, lang, cur, origin };
}
const fail = (message: string, status = 400) => Response.json({ message } satisfies ActionError, { status, headers });

/** GET → the Blink card for this wallet's week. */
export async function GET(req: Request, ctx: RouteContext<"/api/actions/wrapped/[address]">) {
  const { address } = await ctx.params;
  if (!isAddress(address)) return fail("Not a Solana wallet address.");
  const { lang, cur, origin } = params(req);
  const [report, rates] = await Promise.all([getReport(address).catch(() => null), fiatRates(cg()).catch(() => new Map())]);
  const fiat = rates.get(cur) ?? USD;
  return Response.json(buildGet({ origin, address, report, fiat, lang, cur: fiat.code }), { headers });
}

/** POST ?do=open|mine → external link; ?do=stamp → unsigned Memo transaction for the user to sign. */
export async function POST(req: Request, ctx: RouteContext<"/api/actions/wrapped/[address]">) {
  const { address } = await ctx.params;
  if (!isAddress(address)) return fail("Not a Solana wallet address.");
  const { url, lang, cur, origin } = params(req);
  const q = `cur=${cur}&lang=${lang}`;
  const what = url.searchParams.get("do");

  if (what === "open") return Response.json({ type: "external-link", externalLink: `${origin}/w/${address}?${q}` } satisfies ActionPostResponse, { headers });
  if (what === "mine") {
    const w = (url.searchParams.get("wallet") ?? "").trim();
    if (!isAddress(w)) return fail("That doesn't look like a Solana wallet address.");
    return Response.json({ type: "external-link", externalLink: `${origin}/w/${w}?${q}` } satisfies ActionPostResponse, { headers });
  }
  if (what === "stamp") {
    let body: ActionPostRequest;
    try {
      body = (await req.json()) as ActionPostRequest;
    } catch {
      return fail("Invalid request body.");
    }
    if (!body?.account || !isAddress(body.account)) return fail("Connect a wallet first.");
    try {
      const [report, bh] = await Promise.all([getReport(address), rpc().call<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }])]);
      return Response.json(stampResponse(body.account, report, bh.value.blockhash, lang, origin, cur), { headers });
    } catch {
      return fail("We couldn't prepare the transaction right now. Please try again.", 500);
    }
  }
  return fail("Unknown action.");
}

export const OPTIONS = () => new Response(null, { headers });
