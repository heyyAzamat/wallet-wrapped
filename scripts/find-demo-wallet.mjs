// Finds a public, active wallet with a moderate, varied portfolio for the demo.
import fs from "node:fs";
const env = Object.fromEntries(fs.readFileSync(".env.local", "utf8").split("\n").filter(l => l.includes("=")).map(l => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const CG = "https://pro-api.coingecko.com/api/v3", H = { "x-cg-pro-api-key": env.COINGECKO_API_KEY };
const rpc = async (method, params) => (await (await fetch(env.SOLANA_RPC_URL, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json()).result;
const mints = ["JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN", "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm", "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB"];
const wallets = new Set();
for (const m of mints) {
  const pools = await (await fetch(`${CG}/onchain/networks/solana/tokens/${m}/pools`, { headers: H })).json();
  const pool = pools.data?.[0]?.attributes?.address; if (!pool) continue;
  const tr = await (await fetch(`${CG}/onchain/networks/solana/pools/${pool}/trades?trade_volume_in_usd_greater_than=200`, { headers: H })).json();
  for (const t of tr.data ?? []) wallets.add(t.attributes.tx_from_address);
}
console.log("candidates", wallets.size);
const out = [];
for (const w of [...wallets].slice(0, 80)) {
  const [a, b] = await Promise.all(["TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA", "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb"].map(p => rpc("getTokenAccountsByOwner", [w, { programId: p }, { encoding: "jsonParsed" }])));
  const n = (a?.value ?? []).concat(b?.value ?? []).filter(x => +x.account.data.parsed.info.tokenAmount.amount > 0).length;
  if (n < 6 || n > 40) continue;
  const sigs = await rpc("getSignaturesForAddress", [w, { limit: 300 }]);
  const wk = Date.now() / 1000 - 7 * 86400; const week = (sigs ?? []).filter(s => s.blockTime > wk).length;
  if (week < 5 || week > 150) continue;
  const sol = (await rpc("getBalance", [w]))?.value / 1e9;
  out.push({ w, tokens: n, weekTx: week, sol: +sol.toFixed(2), t2022: (b?.value ?? []).length });
  console.log(out.at(-1));
}
