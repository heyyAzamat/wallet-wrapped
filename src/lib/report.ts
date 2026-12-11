/**
 * Builds the weekly Wallet Wrapped report for one address. Read-only; nothing is stored.
 */
import { cg, type CoinGecko, type Series, categoryChange7d, categoryIds, coinCategories, globalMarket, listedHistory } from "./coingecko";
import { changePct, corrBeta, pickCategory, reasonsFor, volumeChangePct, type Reason, type TokenFacts } from "./explain";
import { txDelta, type TxDelta } from "./history";
import { computePnl, type Flow } from "./pnl";
import { loadHistories, priceAtTime, resolveTokens, type TokenMeta } from "./prices";
import { WSOL_MINT, getParsedTx, getSignaturesSince, getSolBalance, getTokenAccounts, rpc, type Rpc } from "./solana";
import { parseBalances } from "./wallet";
import { DAY, limiter } from "./util";

export const LONG_TAIL_LIQUIDITY_USD = 250_000;
export const LONG_TAIL_MIN_AGE_DAYS = 30;
export const DUST_USD = 1;
const MAX_TOKEN_ACCOUNTS = 300;
const MAX_SCANNED_ACCOUNTS = 40;
const MAX_TXS = 400;

const STABLE_MINTS = new Set([
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // USDT
  "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", // PYUSD
  "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", // USDS
]);

const SPAM_NAME = /https?:|www\.|\.com|\.io|\.xyz|\.net|t\.me|claim|airdrop|reward|visit|voucher|gift|bonus|\$\d/i;
/** invisible / direction-override characters used by look-alike scam tokens */
const SNEAKY_CHARS = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/;
/** symbols that scammers copy; an unpriced token with one of these symbols is a fake */
const FAMOUS = new Set(["SOL", "USDC", "USDT", "JUP", "BONK", "WIF", "PYTH", "JTO", "RAY", "TRUMP", "FARTCOIN", "PUMP", "BTC", "ETH", "PYUSD", "USDS"]);
const latin = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7E]/g, (c) => ({ "с": "c", "о": "o", "а": "a", "е": "e", "р": "p", "х": "x", "С": "C", "О": "O", "А": "A", "Е": "E", "Р": "P", "Т": "T" })[c] ?? "?");

export type ReportToken = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  amount: number;
  valueUsd: number;
  startUsd: number;
  priceChangePct: number | null;
  resultUsd: number;
  listed: boolean;
  longTail: boolean;
  stable: boolean;
  category: string | null;
  reasons: Reason[];
  facts: TokenFacts;
  source: string;
};

export type UnpricedToken = { mint: string; symbol: string; name: string; image: string | null; amount: number; why: "low_liquidity" | "no_price" };

export type WrappedReport = {
  address: string;
  generatedAt: number;
  t0: number;
  t1: number;
  dataMode: "pro" | "public";
  totals: {
    startUsd: number;
    endUsd: number;
    resultUsd: number;
    returnPct: number | null;
    moneyInUsd: number;
    moneyOutUsd: number;
    holdUsd: number;
    tradesUsd: number;
    feesSol: number;
  };
  tokens: ReportToken[];
  unpriced: UnpricedToken[];
  hidden: { spam: number; nfts: number; emptyAccounts: number };
  flows: Flow[];
  market: { sol7d: number | null; btc7d: number | null; global24h: number | null };
  risk: { longTailPct: number; stablePct: number; solPct: number; otherPct: number; longTailCount: number };
  dust: { count: number; usd: number; mints: string[] };
  best: string | null;
  worst: string | null;
  followedSolPct: number | null;
  takeaway: Takeaway;
  activity: { txs: number; swaps: number; moneyIn: number; moneyOut: number };
  coverage: { tokenAccounts: number; checkedTokens: number; scannedAccounts: number; txs: number; truncated: boolean };
  sources: { endpoint: string; what: string }[];
};

export type Takeaway =
  | { code: "empty" }
  | { code: "mostly_long_tail"; pct: number }
  | { code: "followed_sol"; pct: number; sol: number }
  | { code: "mostly_stable"; pct: number }
  | { code: "dust"; count: number }
  | { code: "best_token"; symbol: string; change: number }
  | { code: "quiet" };

export type Progress = (step: "balances" | "tokens" | "history" | "prices" | "explain" | "done", detail?: Record<string, number>) => void;

export async function buildReport(address: string, opts: { client?: CoinGecko; rpc?: Rpc; now?: number; onProgress?: Progress } = {}): Promise<WrappedReport> {
  const client = opts.client ?? cg();
  const r = opts.rpc ?? rpc();
  const progress = opts.onProgress ?? (() => {});
  const t1 = opts.now ?? Date.now();
  const t0 = t1 - 7 * DAY;

  // 1. Balances now
  progress("balances");
  const [lamports, accounts] = await Promise.all([getSolBalance(r, address), getTokenAccounts(r, address)]);
  const bal = parseBalances(lamports, accounts);
  // big wallets: check the first MAX_TOKEN_ACCOUNTS fungible mints (SOL always included)
  const allMints = bal.holdings.map((h) => h.mint);
  const checked = allMints.slice(0, MAX_TOKEN_ACCOUNTS);
  progress("tokens", { tokens: allMints.length });

  // 2. Token metadata + current prices
  const metas = await resolveTokens(client, checked);
  const value = (mint: string, amount: number) => amount * (metas.get(mint)?.priceNow ?? 0);

  // 3. This week's transactions: owner + token accounts of the most valuable priced holdings
  progress("history");
  const valued = bal.holdings
    .filter((h) => h.mint !== WSOL_MINT && metas.get(h.mint)?.priceNow)
    .sort((a, b) => value(b.mint, b.amount) - value(a.mint, a.amount));
  const scanAccounts = [...new Set(valued.flatMap((h) => h.accounts))].slice(0, MAX_SCANNED_ACCOUNTS);
  const sigLists = await Promise.all([address, ...scanAccounts].map((a) => getSignaturesSince(r, a, Math.floor(t0 / 1000), a === address ? 1000 : 300)));
  const truncated = sigLists.some((s) => s.truncated);
  const sigs = [...new Map(sigLists.flatMap((s) => s.sigs).map((s) => [s.signature, s])).values()]
    .sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0))
    .slice(0, MAX_TXS);
  const lim = limiter(6);
  let done = 0;
  const txs = (
    await Promise.all(
      sigs.map((s) =>
        lim(async () => {
          const tx = await getParsedTx(r, s.signature).catch(() => null);
          done++;
          if (done % 10 === 0) progress("history", { txs: done, total: sigs.length });
          return tx ? txDelta(tx, address, s.signature) : null;
        }),
      ),
    )
  ).filter((x): x is TxDelta => !!x && Object.keys(x.deltas).length > 0);

  // 4. Prices for tokens that appear only in history (sold out this week), then hourly histories
  progress("prices");
  const extra = [...new Set(txs.flatMap((t) => Object.keys(t.deltas)))].filter((m) => !metas.has(m));
  if (extra.length) for (const [k, v] of await resolveTokens(client, extra.slice(0, 120))) metas.set(k, v);

  const end: Record<string, number> = Object.fromEntries(bal.holdings.map((h) => [h.mint, h.amount]));
  const spam = new Set<string>();
  const pricedSymbols = new Set([...metas.values()].filter((m) => m.priceNow !== null).map((m) => m.symbol.toUpperCase()));
  for (const h of bal.holdings) {
    const m = metas.get(h.mint);
    if (h.mint === WSOL_MINT) continue;
    if (!m) {
      spam.add(h.mint); // CoinGecko has never seen it: unsolicited / spam token
      continue;
    }
    const text = `${m.name} ${m.symbol}`;
    const sym = latin(m.symbol).toUpperCase();
    const fake = m.priceNow === null && (FAMOUS.has(sym) || pricedSymbols.has(sym));
    if (SPAM_NAME.test(text) || SNEAKY_CHARS.test(text) || fake) spam.add(h.mint);
  }
  const priced = new Set([...metas.values()].filter((m) => m.priceNow !== null && !spam.has(m.mint)).map((m) => m.mint));

  const histFrom = t0 - 7 * DAY - 2 * 3_600_000; // 2 weeks: this week + the week before (for volume comparison)
  const pricedMetas = [...priced].map((m) => metas.get(m)!);
  const [histories, solHist, btcHist, global] = await Promise.all([
    loadHistories(client, pricedMetas, histFrom, t1),
    listedHistory(client, "solana", histFrom, t1).catch(() => null),
    listedHistory(client, "bitcoin", histFrom, t1).catch(() => null),
    globalMarket(client).catch(() => ({ marketCapChange24h: null })),
  ]);

  const nowPrice = (mint: string) => metas.get(mint)?.priceNow ?? null;
  const priceAt = (mint: string, t: number) => {
    const s = histories.get(mint);
    const p = s ? priceAtTime(s.prices, t) : null;
    if (p !== null) return p;
    // stablecoins without history: assume today's price (≈ $1)
    return STABLE_MINTS.has(mint) ? nowPrice(mint) : null;
  };
  // a token with no usable start price but a balance at the start can't be valued honestly → unpriced
  for (const mint of [...priced]) {
    if (!histories.has(mint) && !STABLE_MINTS.has(mint)) priced.delete(mint);
  }

  const pnl = computePnl({ t0, t1, end, txs, priced, priceAt, priceNow: nowPrice });

  // 5. Facts and reasons
  progress("explain");
  const sol7d = solHist ? changePct(solHist.prices, t0, nowPrice(WSOL_MINT)) : null;
  const btc7d = btcHist ? changePct(btcHist.prices, t0) : null;

  const shown = pnl.tokens.filter((t) => t.endUsd >= 0.01 || t.startUsd >= 0.01);
  const catTargets = shown.filter((t) => metas.get(t.mint)?.coingeckoId && !STABLE_MINTS.has(t.mint) && t.mint !== WSOL_MINT).slice(0, 8);
  const categories = new Map<string, { name: string; change: number | null }>();
  try {
    const ids = await categoryIds(client);
    await Promise.all(
      catTargets.map(async (t) => {
        const names = await coinCategories(client, metas.get(t.mint)!.coingeckoId!).catch(() => []);
        const name = pickCategory(names);
        if (!name) return;
        const id = ids.get(name);
        const ch = id ? await categoryChange7d(client, id).catch(() => null) : null;
        categories.set(t.mint, { name, change: ch?.change7d ?? null });
      }),
    );
  } catch {
    /* categories are optional context */
  }

  const tokens: ReportToken[] = shown.map((t) => {
    const m = metas.get(t.mint)!;
    const s = histories.get(t.mint) as Series | undefined;
    const isSol = t.mint === WSOL_MINT;
    const stable = STABLE_MINTS.has(t.mint) || /stablecoin/i.test(categories.get(t.mint)?.name ?? "");
    const cb = s && solHist && !isSol ? corrBeta(s.prices, solHist.prices, t0) : null;
    const cat = categories.get(t.mint);
    const ageDays = m.topPoolCreatedAt ? (t1 - Date.parse(m.topPoolCreatedAt)) / DAY : null;
    const facts: TokenFacts = {
      change7d: t.priceChangePct,
      corrSol: cb?.corr ?? null,
      betaSol: cb?.beta ?? null,
      sol7d,
      btc7d,
      category: cat?.name ?? null,
      categoryChange7d: cat?.change ?? null,
      volumeChangePct: s ? volumeChangePct(s.volumes, t0, t1) : null,
      isSol,
      isStable: stable,
    };
    return {
      mint: t.mint,
      symbol: isSol ? "SOL" : m.symbol,
      name: isSol ? "Solana" : m.name,
      image: m.image,
      amount: t.end,
      valueUsd: t.endUsd,
      startUsd: t.startUsd,
      priceChangePct: t.priceChangePct,
      resultUsd: t.resultUsd,
      listed: m.listed,
      longTail: !stable && !isSol && (!m.listed || (m.reserveUsd ?? 0) < LONG_TAIL_LIQUIDITY_USD || (ageDays !== null && ageDays < LONG_TAIL_MIN_AGE_DAYS)),
      stable,
      category: cat?.name ?? null,
      reasons: reasonsFor(facts),
      facts,
      source: s?.source ?? "/simple/price",
    };
  });

  const unpriced: UnpricedToken[] = bal.holdings
    .filter((h) => h.mint !== WSOL_MINT && !priced.has(h.mint) && !spam.has(h.mint) && metas.has(h.mint))
    .map((h) => {
      const m = metas.get(h.mint)!;
      return { mint: h.mint, symbol: m.symbol, name: m.name, image: m.image, amount: h.amount, why: m.priceUsd !== null ? "low_liquidity" : "no_price" };
    });

  // 6. Wallet-level facts
  const endUsd = pnl.endUsd;
  const pct = (x: number) => (endUsd > 0 ? (x / endUsd) * 100 : 0);
  const longTailUsd = tokens.filter((t) => t.longTail).reduce((a, t) => a + t.valueUsd, 0);
  const stableUsd = tokens.filter((t) => t.stable).reduce((a, t) => a + t.valueUsd, 0);
  const solUsd = tokens.filter((t) => t.mint === WSOL_MINT).reduce((a, t) => a + t.valueUsd, 0);
  const risk = {
    longTailPct: pct(longTailUsd),
    stablePct: pct(stableUsd),
    solPct: pct(solUsd),
    otherPct: Math.max(0, 100 - pct(longTailUsd) - pct(stableUsd) - pct(solUsd)),
    longTailCount: tokens.filter((t) => t.longTail && t.valueUsd >= DUST_USD).length,
  };
  const dustTokens = tokens.filter((t) => t.mint !== WSOL_MINT && !t.stable && t.valueUsd > 0 && t.valueUsd < DUST_USD);
  const dust = { count: dustTokens.length, usd: dustTokens.reduce((a, t) => a + t.valueUsd, 0), mints: dustTokens.map((t) => t.mint) };

  const movers = tokens.filter((t) => t.priceChangePct !== null && !t.stable && Math.max(t.valueUsd, t.startUsd) >= Math.max(DUST_USD, endUsd * 0.01));
  const best = movers.length ? movers.reduce((a, b) => (b.priceChangePct! > a.priceChangePct! ? b : a)) : null;
  const worst = movers.length > 1 ? movers.reduce((a, b) => (b.priceChangePct! < a.priceChangePct! ? b : a)) : null;

  const nonStable = tokens.filter((t) => !t.stable);
  const nonStableUsd = nonStable.reduce((a, t) => a + t.valueUsd, 0);
  const followedUsd = nonStable.filter((t) => t.reasons.some((x) => x.code === "with_sol" || x.code === "is_sol")).reduce((a, t) => a + t.valueUsd, 0);
  const followedSolPct = nonStableUsd > 0 ? (followedUsd / nonStableUsd) * 100 : null;

  let takeaway: Takeaway;
  if (endUsd < 1 && pnl.startUsd < 1) takeaway = { code: "empty" };
  else if (risk.longTailPct >= 50) takeaway = { code: "mostly_long_tail", pct: risk.longTailPct };
  else if (risk.stablePct >= 70) takeaway = { code: "mostly_stable", pct: risk.stablePct };
  else if (followedSolPct !== null && followedSolPct >= 60 && sol7d !== null) takeaway = { code: "followed_sol", pct: followedSolPct, sol: sol7d };
  else if (dust.count >= 3) takeaway = { code: "dust", count: dust.count };
  else if (best && best.priceChangePct! > 5) takeaway = { code: "best_token", symbol: best.symbol, change: best.priceChangePct! };
  else takeaway = { code: "quiet" };

  const week = txs.filter((t) => t.time >= t0);
  progress("done");
  return {
    address,
    generatedAt: t1,
    t0,
    t1,
    dataMode: client.status.mode,
    totals: {
      startUsd: pnl.startUsd,
      endUsd: pnl.endUsd,
      resultUsd: pnl.resultUsd,
      returnPct: pnl.returnPct,
      moneyInUsd: pnl.moneyInUsd,
      moneyOutUsd: pnl.moneyOutUsd,
      holdUsd: pnl.holdUsd,
      tradesUsd: pnl.tradesUsd,
      feesSol: pnl.feesSol,
    },
    tokens,
    unpriced,
    hidden: { spam: spam.size, nfts: bal.nfts.length, emptyAccounts: bal.emptyAccounts },
    flows: pnl.flows,
    market: { sol7d, btc7d, global24h: global.marketCapChange24h },
    risk,
    dust,
    best: best?.mint ?? null,
    worst: worst && worst.mint !== best?.mint ? worst.mint : null,
    followedSolPct,
    takeaway,
    activity: {
      txs: week.length,
      swaps: week.filter((t) => t.kind === "swap").length,
      moneyIn: pnl.flows.filter((f) => f.usd > 0).length,
      moneyOut: pnl.flows.filter((f) => f.usd < 0).length,
    },
    coverage: { tokenAccounts: bal.totalAccounts, checkedTokens: checked.length, scannedAccounts: scanAccounts.length + 1, txs: sigs.length, truncated: truncated || sigs.length >= MAX_TXS },
    sources: [
      { endpoint: "Solana RPC getBalance / getTokenAccountsByOwner", what: "what the wallet holds now" },
      { endpoint: "Solana RPC getSignaturesForAddress / getTransaction", what: "this week's transactions" },
      { endpoint: "CoinGecko /onchain/networks/solana/tokens/multi", what: "token names, logos, DEX prices, liquidity" },
      { endpoint: "CoinGecko /simple/price", what: "current prices of listed coins" },
      { endpoint: "CoinGecko /coins/{id}/market_chart/range", what: "hourly prices of listed coins over two weeks" },
      { endpoint: "CoinGecko /onchain/networks/solana/tokens/{mint}/ohlcv/hour", what: "hourly prices of smaller tokens" },
      { endpoint: "CoinGecko /coins/{id} + /coins/categories/list + /coins/markets", what: "token groups and how each group did this week" },
      { endpoint: "CoinGecko /global", what: "whole-market context" },
    ],
  };
}

export type { TokenMeta };
