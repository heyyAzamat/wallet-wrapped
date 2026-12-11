import { describe, expect, it } from "vitest";
import { computePnl, startBalances } from "../src/lib/pnl";
import type { TxDelta } from "../src/lib/history";

const SOL = "So11111111111111111111111111111111111111112";
const BONK = "BONK";
const XYZ = "XYZ_UNPRICED";
const D = 86_400_000;
const t0 = 0, t1 = 7 * D;

/** price table: mint → [price at t0, price at mid-week, price now] (piecewise: before 3.5d = start, after = mid) */
function prices(table: Record<string, [number, number, number]>) {
  return {
    priceAt: (m: string, t: number) => (table[m] ? (t < 3.5 * D ? table[m][0] : table[m][1]) : null),
    priceNow: (m: string) => table[m]?.[2] ?? null,
  };
}
const tx = (time: number, deltas: Record<string, number>, kind: TxDelta["kind"], feeSol = 0): TxDelta => ({ signature: `s${time}`, time, deltas, feeSol, kind });

describe("startBalances", () => {
  it("reverses this week's changes", () => {
    expect(startBalances({ [SOL]: 5, [BONK]: 100 }, [tx(D, { [SOL]: -1, [BONK]: 100 }, "swap")], t0)).toEqual({ [SOL]: 6, [BONK]: 0 });
  });
  it("ignores transactions before the week", () => {
    expect(startBalances({ [SOL]: 5 }, [tx(-D, { [SOL]: 2 }, "in")], t0)).toEqual({ [SOL]: 5 });
  });
});

describe("computePnl", () => {
  it("buy and hold: result equals price change", () => {
    const p = prices({ [SOL]: [100, 105, 110] });
    const r = computePnl({ t0, t1, end: { [SOL]: 10 }, txs: [], priced: new Set([SOL]), ...p });
    expect(r.startUsd).toBe(1000);
    expect(r.endUsd).toBe(1100);
    expect(r.resultUsd).toBe(100);
    expect(r.returnPct).toBeCloseTo(10);
    expect(r.holdUsd).toBe(100);
    expect(r.tradesUsd).toBeCloseTo(0);
  });

  it("a deposit is not profit", () => {
    // 10 SOL at start, +5 SOL deposited at day 5 (price 100 all week)
    const p = prices({ [SOL]: [100, 100, 100] });
    const r = computePnl({ t0, t1, end: { [SOL]: 15 }, txs: [tx(5 * D, { [SOL]: 5 }, "in")], priced: new Set([SOL]), ...p });
    expect(r.startUsd).toBe(1000);
    expect(r.endUsd).toBe(1500);
    expect(r.moneyInUsd).toBe(500);
    expect(r.resultUsd).toBeCloseTo(0);
  });

  it("a withdrawal is not a loss; Modified Dietz weights the flow", () => {
    // 10 SOL at 100; price → 120 mid-week; withdraw 5 SOL at day 4 (price 120); now 120
    const p = prices({ [SOL]: [100, 120, 120] });
    const r = computePnl({ t0, t1, end: { [SOL]: 5 }, txs: [tx(4 * D, { [SOL]: -5 }, "out")], priced: new Set([SOL]), ...p });
    expect(r.moneyOutUsd).toBe(600);
    expect(r.resultUsd).toBeCloseTo(600 - 1000 + 600); // 200 gain
    // base = 1000 + (-600 * 3/7)
    expect(r.returnPct).toBeCloseTo((200 / (1000 - 600 * (3 / 7))) * 100);
  });

  it("swap inside the wallet: split into 'if you had done nothing' and 'your trades'", () => {
    // start: 10 SOL @100. Day 4: swap 2 SOL (+0.001 fee) for 400k BONK @0.0005. Now SOL 110, BONK 0.0006
    const p = prices({ [SOL]: [100, 100, 110], [BONK]: [0.0005, 0.0005, 0.0006] });
    const end = { [SOL]: 7.999, [BONK]: 400_000 };
    const r = computePnl({ t0, t1, end, txs: [tx(4 * D, { [SOL]: -2.001, [BONK]: 400_000 }, "swap", 0.001)], priced: new Set([SOL, BONK]), ...p });
    expect(r.flows).toHaveLength(0);
    expect(r.startUsd).toBeCloseTo(1000);
    expect(r.endUsd).toBeCloseTo(7.999 * 110 + 240);
    expect(r.resultUsd).toBeCloseTo(r.endUsd - 1000);
    expect(r.holdUsd).toBeCloseTo(100); // 10 SOL × (110 − 100)
    // trades: BONK gained $40, the 2.001 SOL sold missed a $20.01 rise, fee $0.10 → +$19.89
    expect(r.tradesUsd).toBeCloseTo(r.resultUsd - 100);
    expect(r.tradesUsd).toBeCloseTo(40 - 2.001 * 10 - 0.001 * 100); // BONK gain − SOL that missed the rise − the fee
    const bonk = r.tokens.find((t) => t.mint === BONK)!;
    expect(bonk.resultUsd).toBeCloseTo(40); // 400k × (0.0006 − 0.0005)
    expect(bonk.priceChangePct).toBeCloseTo(20);
  });

  it("buying an unpriced token moves money out of the priced part, not a loss", () => {
    const p = prices({ [SOL]: [100, 100, 100] });
    const r = computePnl({ t0, t1, end: { [SOL]: 9, [XYZ]: 1e6 }, txs: [tx(D, { [SOL]: -1, [XYZ]: 1e6 }, "swap")], priced: new Set([SOL]), ...p });
    expect(r.flows[0].kind).toBe("into-unpriced");
    expect(r.resultUsd).toBeCloseTo(0);
  });

  it("new token bought this week has start balance 0", () => {
    const p = prices({ [SOL]: [100, 100, 100], [BONK]: [0.001, 0.001, 0.002] });
    const r = computePnl({ t0, t1, end: { [SOL]: 0, [BONK]: 100_000 }, txs: [tx(D, { [SOL]: -1, [BONK]: 100_000 }, "swap")], priced: new Set([SOL, BONK]), ...p });
    expect(r.tokens.find((t) => t.mint === BONK)!.start).toBe(0);
    expect(r.resultUsd).toBeCloseTo(100); // 100k × 0.002 − 100
  });

  it("empty wallet", () => {
    const r = computePnl({ t0, t1, end: {}, txs: [], priced: new Set(), priceAt: () => null, priceNow: () => null });
    expect(r.resultUsd).toBe(0);
    expect(r.returnPct).toBeNull();
  });
});
