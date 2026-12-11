/**
 * Pure PnL math. Everything in USD; conversion to local currency happens at display time.
 *
 * Result  = V_end − V_start − (money in − money out)
 * Return% = Result / (V_start + Σ w_i · F_i)        (Modified Dietz, w_i = share of the week left after flow i)
 * Split:    "if you had done nothing" = Σ start balance × (price now − price at start); "your trades" = the rest.
 *
 * Only "priced" mints take part. A swap between a priced and an unpriced token moves value out of (or into) the
 * priced part of the wallet, so its priced leg is treated as a flow — otherwise buying an unpriced token would
 * look like a loss.
 */
import type { TxDelta } from "./history";

/** Transfers worth less than this are ignored as flows (still counted in balances). */
export const MIN_FLOW_USD = 0.01;

export type PriceFn = (mint: string, timeMs: number) => number | null;

export type PnlInput = {
  t0: number;
  t1: number;
  /** end balances (human units) */
  end: Record<string, number>;
  txs: TxDelta[];
  priced: Set<string>;
  priceAt: PriceFn;
  priceNow: (mint: string) => number | null;
};

export type TokenPnl = {
  mint: string;
  start: number;
  end: number;
  startUsd: number;
  endUsd: number;
  priceStart: number | null;
  priceEnd: number | null;
  priceChangePct: number | null;
  /** money from this token this week, after its own buys/sells: end − start − Σ(changes × price then) */
  resultUsd: number;
};

export type Flow = { signature: string; time: number; usd: number; kind: "in" | "out" | "into-unpriced" | "from-unpriced" };

export type PnlResult = {
  startUsd: number;
  endUsd: number;
  moneyInUsd: number;
  moneyOutUsd: number;
  netFlowUsd: number;
  resultUsd: number;
  returnPct: number | null;
  /** "if you had done nothing": week-start balances × (price now − price at start) */
  holdUsd: number;
  /** what your own trades, fees and new buys added or cost: resultUsd − holdUsd */
  tradesUsd: number;
  feesSol: number;
  tokens: TokenPnl[];
  flows: Flow[];
};

export function startBalances(end: Record<string, number>, txs: TxDelta[], t0: number): Record<string, number> {
  const start: Record<string, number> = { ...end };
  for (const tx of txs) {
    if (tx.time < t0) continue;
    for (const [mint, d] of Object.entries(tx.deltas)) start[mint] = (start[mint] ?? 0) - d;
  }
  for (const k of Object.keys(start)) {
    // tiny negatives come from float rounding or from history we could not see; clamp them
    if (Math.abs(start[k]) < 1e-9 || start[k] < 0) start[k] = Math.max(0, start[k]);
  }
  return start;
}

export function computePnl(input: PnlInput): PnlResult {
  const { t0, t1, end, txs, priced, priceAt, priceNow } = input;
  const week = txs.filter((t) => t.time >= t0 && t.time <= t1).sort((a, b) => a.time - b.time);
  const start = startBalances(end, week, t0);

  const mints = [...new Set([...Object.keys(start), ...Object.keys(end), ...week.flatMap((t) => Object.keys(t.deltas))])].filter((m) => priced.has(m));

  // per-token results
  const tokens: TokenPnl[] = [];
  for (const mint of mints) {
    const p0 = priceAt(mint, t0);
    const p1 = priceNow(mint);
    const s = start[mint] ?? 0;
    const e = end[mint] ?? 0;
    let tradedUsd = 0;
    for (const tx of week) {
      const d = tx.deltas[mint];
      if (!d) continue;
      tradedUsd += d * (priceAt(mint, tx.time) ?? p1 ?? 0);
    }
    const startUsd = s * (p0 ?? 0);
    const endUsd = e * (p1 ?? 0);
    tokens.push({
      mint,
      start: s,
      end: e,
      startUsd,
      endUsd,
      priceStart: p0,
      priceEnd: p1,
      priceChangePct: p0 && p1 ? (p1 / p0 - 1) * 100 : null,
      resultUsd: endUsd - startUsd - tradedUsd,
    });
  }

  // external flows (priced part of the wallet)
  const flows: Flow[] = [];
  for (const tx of week) {
    if (tx.kind === "fee" || tx.kind === "failed") continue;
    let pricedUsd = 0;
    let unpricedLegs = 0;
    for (const [mint, d] of Object.entries(tx.deltas)) {
      if (priced.has(mint)) {
        let x = d;
        if (mint === "So11111111111111111111111111111111111111112") x = d + tx.feeSol; // fee is a cost, not a flow
        pricedUsd += x * (priceAt(mint, tx.time) ?? priceNow(mint) ?? 0);
      } else unpricedLegs++;
    }
    if (Math.abs(pricedUsd) < MIN_FLOW_USD) continue; // spam airdrops worth nothing are not "money in"
    if (tx.kind === "in" || tx.kind === "out") {
      if (Math.abs(pricedUsd) > 0) flows.push({ signature: tx.signature, time: tx.time, usd: pricedUsd, kind: pricedUsd > 0 ? "in" : "out" });
    } else if (tx.kind === "swap" && unpricedLegs > 0 && Math.abs(pricedUsd) > 0) {
      flows.push({ signature: tx.signature, time: tx.time, usd: pricedUsd, kind: pricedUsd > 0 ? "from-unpriced" : "into-unpriced" });
    }
  }

  const startUsd = tokens.reduce((a, t) => a + t.startUsd, 0);
  const endUsd = tokens.reduce((a, t) => a + t.endUsd, 0);
  const moneyInUsd = flows.filter((f) => f.usd > 0).reduce((a, f) => a + f.usd, 0);
  const moneyOutUsd = -flows.filter((f) => f.usd < 0).reduce((a, f) => a + f.usd, 0);
  const netFlowUsd = moneyInUsd - moneyOutUsd;
  const resultUsd = endUsd - startUsd - netFlowUsd;
  const span = t1 - t0;
  const weighted = flows.reduce((a, f) => a + f.usd * ((t1 - f.time) / span), 0);
  const base = startUsd + weighted;
  const holdUsd = tokens.reduce((a, t) => a + (t.priceStart !== null && t.priceEnd !== null ? t.start * (t.priceEnd - t.priceStart) : 0), 0);

  return {
    startUsd,
    endUsd,
    moneyInUsd,
    moneyOutUsd,
    netFlowUsd,
    resultUsd,
    returnPct: base > 1e-6 ? (resultUsd / base) * 100 : null,
    holdUsd,
    tradesUsd: resultUsd - holdUsd,
    feesSol: week.reduce((a, t) => a + t.feeSol, 0),
    tokens: tokens.sort((a, b) => b.endUsd - a.endUsd),
    flows,
  };
}
