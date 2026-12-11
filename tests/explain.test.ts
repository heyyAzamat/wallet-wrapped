import { describe, expect, it } from "vitest";
import { changePct, corrBeta, pickCategory, reasonsFor, volumeChangePct, type TokenFacts } from "../src/lib/explain";
import type { Point } from "../src/lib/coingecko";

const H = 3_600_000;
const base: TokenFacts = { change7d: 10, corrSol: null, betaSol: null, sol7d: 5, btc7d: 3, category: null, categoryChange7d: null, volumeChangePct: null, isSol: false, isStable: false };

describe("reasonsFor", () => {
  it("small moves are 'flat'", () => expect(reasonsFor({ ...base, change7d: 1.2 })[0].code).toBe("flat"));
  it("stablecoins", () => expect(reasonsFor({ ...base, isStable: true })[0].code).toBe("stable"));
  it("follows SOL when correlated and SOL explains most of it", () => {
    const r = reasonsFor({ ...base, change7d: 12, corrSol: 0.8, betaSol: 1.5, sol7d: 6 });
    expect(r[0]).toMatchObject({ code: "with_sol", sol: 6 });
  });
  it("does not blame SOL when SOL explains too little", () => {
    const r = reasonsFor({ ...base, change7d: 40, corrSol: 0.8, betaSol: 1, sol7d: 6 });
    expect(r.some((x) => x.code === "with_sol")).toBe(false);
  });
  it("category move in the same direction", () => {
    expect(reasonsFor({ ...base, category: "Solana Meme", categoryChange7d: 9 })[0]).toMatchObject({ code: "category", category: "Solana Meme" });
  });
  it("category exactly at the threshold counts; just below doesn't", () => {
    expect(reasonsFor({ ...base, category: "Meme", categoryChange7d: 5 })[0].code).toBe("category");
    expect(reasonsFor({ ...base, category: "Meme", categoryChange7d: 4.99 })[0].code).not.toBe("category");
  });
  it("falling with much less trading", () => {
    expect(reasonsFor({ ...base, change7d: -9, sol7d: -1, volumeChangePct: -60 })[0].code).toBe("less_trading");
  });
  it("says unclear when nothing in the data explains it", () => {
    expect(reasonsFor({ ...base, change7d: 25, sol7d: 1 })[0].code).toBe("unclear");
  });
  it("moved against Solana", () => {
    expect(reasonsFor({ ...base, change7d: 15, sol7d: -6 })[0].code).toBe("against_sol");
  });
  it("SOL itself, with Bitcoin", () => {
    expect(reasonsFor({ ...base, isSol: true, change7d: -6, sol7d: -6, btc7d: -4 })[0]).toMatchObject({ code: "is_sol", withBtc: true });
  });
});

describe("math", () => {
  const series = (n: number, f: (i: number) => number): Point[] => Array.from({ length: n }, (_, i) => [i * H, f(i)]);
  it("corrBeta: a token that is 2× SOL has beta 2, corr 1", () => {
    const sol = series(100, (i) => 100 * Math.exp(0.01 * Math.sin(i)));
    const tok = series(100, (i) => 5 * Math.exp(0.02 * Math.sin(i)));
    const r = corrBeta(tok, sol, 0)!;
    expect(r.corr).toBeCloseTo(1, 5);
    expect(r.beta).toBeCloseTo(2, 5);
  });
  it("corrBeta needs enough data", () => expect(corrBeta(series(10, () => 1), series(10, () => 1), 0)).toBeNull());
  it("changePct uses the first point of the window", () => expect(changePct(series(10, (i) => 100 + i), 2 * H)).toBeCloseTo((109 / 101 - 1) * 100));
  it("volumeChangePct compares with the previous window", () => {
    const vols = series(48, (i) => (i < 24 ? 10 : 20));
    expect(volumeChangePct(vols, 24 * H, 48 * H)).toBeCloseTo(100);
  });
  it("pickCategory prefers specific groups over ecosystems", () => {
    expect(pickCategory(["Solana Ecosystem", "Meme", "Dog-Themed", "Solana Meme"])).toBe("Solana Meme");
    expect(pickCategory(["Solana Ecosystem", "Coinbase 50 Index"])).toBeNull();
  });
});
