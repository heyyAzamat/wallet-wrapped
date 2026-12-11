/**
 * "Why did it move?" — rules over computed facts only. Each reason is a code + numbers; the UI turns it into a
 * sentence in the chosen language. When no rule fires, the reason is "unclear" ("No clear reason in the data").
 */
import type { Point } from "./coingecko";
import { HOUR } from "./util";

export type Reason =
  | { code: "flat"; change: number }
  | { code: "stable" }
  | { code: "is_sol"; sol: number; btc: number | null; withBtc: boolean }
  | { code: "with_sol"; sol: number; corr: number; share: number }
  | { code: "category"; category: string; categoryChange: number }
  | { code: "more_trading"; volumeChange: number }
  | { code: "less_trading"; volumeChange: number }
  | { code: "against_sol"; sol: number }
  | { code: "unclear" };

export type TokenFacts = {
  change7d: number | null;
  corrSol: number | null;
  betaSol: number | null;
  sol7d: number | null;
  btc7d: number | null;
  category: string | null;
  categoryChange7d: number | null;
  volumeChangePct: number | null;
  isSol: boolean;
  isStable: boolean;
};

export const THRESHOLDS = {
  flatPct: 2,
  corrMin: 0.5,
  marketShareMin: 0.5,
  categoryMinPct: 5,
  volumeUpPct: 100,
  volumeDownPct: -50,
  againstSolMinPct: 3,
} as const;

/** Hourly log returns keyed by hour bucket, from `fromMs` on. */
function hourlyReturns(points: Point[], fromMs: number): Map<number, number> {
  const byHour = new Map<number, number>();
  for (const [t, p] of points) if (t >= fromMs - HOUR && p > 0) byHour.set(Math.floor(t / HOUR), p);
  const hours = [...byHour.keys()].sort((a, b) => a - b);
  const out = new Map<number, number>();
  for (let i = 1; i < hours.length; i++) {
    if (hours[i] - hours[i - 1] !== 1) continue;
    out.set(hours[i], Math.log(byHour.get(hours[i])! / byHour.get(hours[i - 1])!));
  }
  return out;
}

/** Pearson correlation and beta of token vs benchmark hourly returns over the window. Needs ≥ 24 shared hours. */
export function corrBeta(token: Point[], bench: Point[], fromMs: number): { corr: number; beta: number; n: number } | null {
  const a = hourlyReturns(token, fromMs), b = hourlyReturns(bench, fromMs);
  const xs: number[] = [], ys: number[] = [];
  for (const [h, r] of a) {
    const s = b.get(h);
    if (s !== undefined) {
      xs.push(s);
      ys.push(r);
    }
  }
  const n = xs.length;
  if (n < 24) return null;
  const mx = xs.reduce((p, c) => p + c, 0) / n, my = ys.reduce((p, c) => p + c, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  if (sxx === 0 || syy === 0) return null;
  return { corr: sxy / Math.sqrt(sxx * syy), beta: sxy / sxx, n };
}

/** % change between the price at `fromMs` and the last point. */
export function changePct(points: Point[], fromMs: number, nowPrice?: number | null): number | null {
  const first = points.find(([t]) => t >= fromMs - HOUR);
  const last = nowPrice ?? points.at(-1)?.[1];
  if (!first || !last || first[1] <= 0) return null;
  return (last / first[1] - 1) * 100;
}

/** Sum of volume in [t0, t1] vs the same-length window before it. */
export function volumeChangePct(volumes: Point[], t0: number, t1: number): number | null {
  const span = t1 - t0;
  let cur = 0, prev = 0, nPrev = 0;
  for (const [t, v] of volumes) {
    if (t >= t0 && t < t1) cur += v;
    else if (t >= t0 - span && t < t0) {
      prev += v;
      nPrev++;
    }
  }
  if (prev <= 0 || nPrev < 12) return null;
  return (cur / prev - 1) * 100;
}

export function reasonsFor(f: TokenFacts): Reason[] {
  const T = THRESHOLDS;
  if (f.isStable) return [{ code: "stable" }];
  const ch = f.change7d;
  if (ch === null) return [{ code: "unclear" }];
  if (Math.abs(ch) < T.flatPct) return [{ code: "flat", change: ch }];

  if (f.isSol) {
    if (f.sol7d === null) return [{ code: "unclear" }];
    const withBtc = f.btc7d !== null && Math.sign(f.btc7d) === Math.sign(f.sol7d) && Math.abs(f.btc7d) >= T.flatPct;
    return [{ code: "is_sol", sol: f.sol7d, btc: f.btc7d, withBtc }];
  }

  const out: Reason[] = [];
  if (f.corrSol !== null && f.betaSol !== null && f.sol7d !== null && f.corrSol >= T.corrMin) {
    const expected = f.betaSol * f.sol7d;
    const share = expected / ch;
    if (Math.sign(expected) === Math.sign(ch) && share >= T.marketShareMin) out.push({ code: "with_sol", sol: f.sol7d, corr: f.corrSol, share: Math.min(1, share) });
  }
  if (f.category && f.categoryChange7d !== null && Math.abs(f.categoryChange7d) >= T.categoryMinPct && Math.sign(f.categoryChange7d) === Math.sign(ch)) {
    out.push({ code: "category", category: f.category, categoryChange: f.categoryChange7d });
  }
  if (f.volumeChangePct !== null) {
    if (ch > 0 && f.volumeChangePct >= T.volumeUpPct) out.push({ code: "more_trading", volumeChange: f.volumeChangePct });
    if (ch < 0 && f.volumeChangePct <= T.volumeDownPct) out.push({ code: "less_trading", volumeChange: f.volumeChangePct });
  }
  if (!out.length && f.sol7d !== null && Math.abs(f.sol7d) >= T.againstSolMinPct && Math.sign(f.sol7d) !== Math.sign(ch)) {
    out.push({ code: "against_sol", sol: f.sol7d });
  }
  return out.length ? out.slice(0, 2) : [{ code: "unclear" }];
}

const GENERIC = /Wrapped|Bridged|Wormhole|Crypto-Backed|Exchange-based|Tokenized BTC|Portal|Governance|Ecosystem|Index|Portfolio|Holdings|Made in|Alleged|Binance|Coinbase|GMCI|Launchpad|Proof of|Smart Contract|Animal Racing|Bitcoin Fork|^Solana$/i;
const PRIORITY = [/Stablecoin/i, /Tokenized Stock|xStock|Tokenized Equit/i, /Liquid Staking/i, /Solana Meme/i, /Meme/i, /Artificial Intelligence|AI Agent|^AI/i, /DePIN/i, /Real World Assets|RWA/i, /Decentralized Exchange|DEX/i, /DeFi/i, /Gaming|GameFi/i, /Layer 1/i];

/** Picks the most telling category name from CoinGecko's list for a coin. */
export function pickCategory(names: string[]): string | null {
  for (const re of PRIORITY) {
    const hit = names.find((n) => re.test(n) && !GENERIC.test(n));
    if (hit) return hit;
  }
  return names.find((n) => !GENERIC.test(n)) ?? null;
}
