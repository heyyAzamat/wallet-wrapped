import { rpc } from "@/lib/solana";

/** POST {signedTransaction} → sendTransaction via our RPC (the user already signed it in their wallet). */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { signedTransaction?: string } | null;
  if (!b?.signedTransaction || b.signedTransaction.length > 4000 || !/^[A-Za-z0-9+/=]+$/.test(b.signedTransaction)) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const signature = await rpc().call<string>("sendTransaction", [b.signedTransaction, { encoding: "base64", preflightCommitment: "confirmed", maxRetries: 3 }]);
    return Response.json({ signature });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message.slice(0, 200) : "send failed" }, { status: 502 });
  }
}
