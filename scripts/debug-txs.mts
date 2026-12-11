import { rpc, getSignaturesSince, getParsedTx } from "../src/lib/solana";
import { txDelta } from "../src/lib/history";
const addr = process.argv[2];
const { sigs } = await getSignaturesSince(rpc(), addr, Math.floor(Date.now() / 1000) - 7 * 86400);
for (const s of sigs) {
  const tx = await getParsedTx(rpc(), s.signature);
  const d = tx && txDelta(tx, addr, s.signature);
  console.log(new Date(s.blockTime! * 1000).toISOString().slice(5, 16), d?.kind, JSON.stringify(Object.fromEntries(Object.entries(d?.deltas ?? {}).map(([k, v]) => [k.slice(0, 6), +v.toPrecision(6)]))));
}
