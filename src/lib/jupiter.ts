/* Jupiter Swap API v2 (Ultra): GET /order → unsigned tx + requestId; POST /execute → Jupiter lands it. Key stays server-side. */
const BASE = "https://api.jup.ag/swap/v2";

export type JupOrder = {
  transaction: string;
  requestId: string;
  inAmount: string;
  outAmount: string;
  priceImpact?: number;
  feeBps?: number;
  inUsdValue?: number;
  outUsdValue?: number;
  router?: string;
  errorCode?: number;
  errorMessage?: string;
  error?: string;
};

function headers(): Record<string, string> {
  const k = process.env.JUPITER_API_KEY;
  return k ? { "x-api-key": k, "content-type": "application/json" } : { "content-type": "application/json" };
}

export async function jupOrder(p: { inputMint: string; outputMint: string; amount: string; taker: string }): Promise<JupOrder> {
  const u = new URL(`${BASE}/order`);
  for (const [k, v] of Object.entries(p)) u.searchParams.set(k, v);
  const res = await fetch(u, { headers: headers(), cache: "no-store" });
  const j = (await res.json().catch(() => ({}))) as JupOrder;
  if (!res.ok && !j.errorCode) j.errorMessage = j.error ?? `Jupiter ${res.status}`;
  return j;
}

export async function jupExecute(signedTransaction: string, requestId: string): Promise<{ status?: string; signature?: string; code?: number; error?: string; totalOutputAmount?: string }> {
  const res = await fetch(`${BASE}/execute`, { method: "POST", headers: headers(), body: JSON.stringify({ signedTransaction, requestId }), cache: "no-store" });
  return res.json().catch(() => ({ status: "Failed", error: `Jupiter ${res.status}` }));
}
