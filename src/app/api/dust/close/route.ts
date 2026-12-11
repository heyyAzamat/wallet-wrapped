import { closeAccountsTx, CLOSE_PER_TX, emptyAccounts } from "@/lib/dust";
import { getTokenAccounts, isAddress, rpc } from "@/lib/solana";

/** POST {owner} → unsigned tx closing (up to 20) of the owner's empty SPL token accounts, re-checked on chain right now. */
export async function POST(req: Request) {
  const b = (await req.json().catch(() => null)) as { owner?: string } | null;
  if (!b?.owner || !isAddress(b.owner)) return Response.json({ error: "bad request" }, { status: 400 });
  try {
    const empty = emptyAccounts(await getTokenAccounts(rpc(), b.owner)).slice(0, CLOSE_PER_TX);
    if (!empty.length) return Response.json({ error: "nothing to close" }, { status: 409 });
    const bh = await rpc().call<{ value: { blockhash: string } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
    return Response.json({ transaction: closeAccountsTx(b.owner, empty.map((e) => e.account), bh.value.blockhash), count: empty.length, lamports: empty.reduce((a, e) => a + e.lamports, 0) });
  } catch {
    return Response.json({ error: "could not prepare" }, { status: 502 });
  }
}
