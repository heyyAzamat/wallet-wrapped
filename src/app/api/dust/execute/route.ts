import { jupExecute } from "@/lib/jupiter";

/** POST {signedTransaction, requestId} → Jupiter /execute. The transaction was signed in the user's wallet. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { signedTransaction?: string; requestId?: string } | null;
  if (!b?.signedTransaction || !b.requestId || b.signedTransaction.length > 4000 || !/^[A-Za-z0-9+/=]+$/.test(b.signedTransaction) || !/^[\w-]{8,80}$/.test(b.requestId)) return Response.json({ status: "Failed", error: "bad request" }, { status: 400 });
  try {
    return Response.json(await jupExecute(b.signedTransaction, b.requestId));
  } catch {
    return Response.json({ status: "Failed", error: "Jupiter is not reachable right now." }, { status: 502 });
  }
}
