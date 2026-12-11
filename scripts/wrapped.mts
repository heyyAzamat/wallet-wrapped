// CLI: npm run wrapped -- <address>   → prints the report summary
import { buildReport } from "../src/lib/report";
const addr = process.argv[2] ?? "vjsGns9QASCjAMSkKgEf5RiaJVKjqaJ8rkVuebp5qZc";
const t = Date.now();
const r = await buildReport(addr, { onProgress: (s, d) => console.error(`[${((Date.now() - t) / 1000).toFixed(1)}s] ${s}`, d ? JSON.stringify(d) : "") });
const f = (n: number | null) => (n === null ? "—" : n.toFixed(2));
console.log(JSON.stringify({ totals: r.totals, market: r.market, risk: r.risk, dust: r.dust, hidden: r.hidden, activity: r.activity, coverage: r.coverage, takeaway: r.takeaway, followedSolPct: r.followedSolPct, mode: r.dataMode }, null, 1));
for (const tk of r.tokens) console.log(`${tk.symbol.padEnd(10)} $${f(tk.valueUsd).padStart(10)} start $${f(tk.startUsd).padStart(10)} Δ${f(tk.priceChangePct).padStart(8)}% res $${f(tk.resultUsd).padStart(9)} ${tk.longTail ? "LT" : "  "} ${tk.category ?? ""} → ${tk.reasons.map((x) => x.code).join(",")}`);
console.log("unpriced:", r.unpriced.map((u) => `${u.symbol}(${u.why})`).join(" "));
console.log("flows:", r.flows.map((x) => `${x.kind} $${x.usd.toFixed(2)}`).join(" | "));
console.log("best", r.tokens.find((x) => x.mint === r.best)?.symbol, "worst", r.tokens.find((x) => x.mint === r.worst)?.symbol, `time ${((Date.now() - t) / 1000).toFixed(1)}s`);
