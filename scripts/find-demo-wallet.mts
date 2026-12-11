// Finds public, active wallets with a moderate, varied portfolio (for the demo button). Prints candidates.
import { cg } from "../src/lib/coingecko";
import { rpc, getSolBalance, getTokenAccounts, getSignaturesSince } from "../src/lib/solana";
import { parseBalances } from "../src/lib/wallet";
import { resolveTokens } from "../src/lib/prices";
const pools = new Map<string, string>();
const mints = ["JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB", "jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL", "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3", "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4"];
const c = cg();
const wallets = new Set<string>();
for (const m of mints) {
  const p = await c.get<{ data: { attributes: { address: string } }[] }>(`/onchain/networks/solana/tokens/${m}/pools`);
  const pool = p.data?.[0]?.attributes.address;
  if (!pool) continue;
  const tr = await c.get<{ data: { attributes: { tx_from_address: string; volume_in_usd: string } }[] }>(`/onchain/networks/solana/pools/${pool}/trades`, { trade_volume_in_usd_greater_than: 100 });
  for (const t of tr.data.slice(0, 60)) wallets.add(t.attributes.tx_from_address);
}
console.error("candidates", wallets.size);
const r = rpc();
for (const w of wallets) {
  try {
    const bal = parseBalances(await getSolBalance(r, w), await getTokenAccounts(r, w));
    console.error("w", w.slice(0,6), bal.holdings.length, bal.totalAccounts);
    if (bal.holdings.length < 5 || bal.holdings.length > 90 || bal.totalAccounts > 400) continue;
    const { sigs } = await getSignaturesSince(r, w, Math.floor(Date.now() / 1000) - 7 * 86400, 400);
    if (sigs.length < 2 || sigs.length > 300) continue;
    const metas = await resolveTokens(c, bal.holdings.map((h) => h.mint));
    const vals = bal.holdings.map((h) => ({ s: metas.get(h.mint)?.symbol ?? "?", v: h.amount * (metas.get(h.mint)?.priceNow ?? 0), listed: metas.get(h.mint)?.listed })).filter((x) => x.v >= 2).sort((a, b) => b.v - a.v);
    const total = vals.reduce((a, x) => a + x.v, 0);
    if (vals.length < 3 || total < 100 || total > 200000) continue;
    const top = vals[0].v / total;
    console.log(JSON.stringify({ w, total: Math.round(total), n: vals.length, weekTx: sigs.length, top: +top.toFixed(2), tokens: vals.slice(0, 8).map((x) => `${x.s}:${Math.round(x.v)}${x.listed ? "" : "*"}`).join(" ") }));
  } catch (e) {
    console.error("skip", w, String(e).slice(0, 80));
  }
}
