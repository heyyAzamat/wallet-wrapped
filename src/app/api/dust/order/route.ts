import { USDC_MINT } from "@/lib/dust";
import { jupOrder } from "@/lib/jupiter";
import { isAddress } from "@/lib/solana";

/** GET ?inputMint&amount&taker → Jupiter order to USDC (output fixed to USDC; this is not a general proxy). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const inputMint = u.searchParams.get("inputMint") ?? "";
  const amount = u.searchParams.get("amount") ?? "";
  const taker = u.searchParams.get("taker") ?? "";
  if (!isAddress(inputMint) || !isAddress(taker) || !/^\d{1,30}$/.test(amount) || inputMint === USDC_MINT) return Response.json({ errorMessage: "bad request" }, { status: 400 });
  try {
    const o = await jupOrder({ inputMint, outputMint: USDC_MINT, amount, taker });
    return Response.json(o, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ errorMessage: "Jupiter is not reachable right now." }, { status: 502 });
  }
}
