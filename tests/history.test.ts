import { describe, expect, it } from "vitest";
import { classify, txDelta } from "../src/lib/history";
import type { ParsedTx } from "../src/lib/solana";

const OWNER = "Owner1111111111111111111111111111111111111";
const OTHER = "Other1111111111111111111111111111111111111";
const SOL = "So11111111111111111111111111111111111111112";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

function mk(p: { keys: string[]; pre: number[]; post: number[]; fee?: number; preT?: [string, string, string, number][]; postT?: [string, string, string, number][]; err?: unknown }): ParsedTx {
  const tb = (l: [string, string, string, number][] = []) => l.map(([owner, mint, amount, decimals], i) => ({ accountIndex: i + 10, owner, mint, uiTokenAmount: { amount, decimals } }));
  return {
    blockTime: 1_800_000_000,
    meta: { err: p.err ?? null, fee: p.fee ?? 5000, preBalances: p.pre, postBalances: p.post, preTokenBalances: tb(p.preT), postTokenBalances: tb(p.postT) },
    transaction: { signatures: ["sig"], message: { accountKeys: p.keys.map((k, i) => ({ pubkey: k, signer: i === 0, writable: true })) } },
  };
}

describe("txDelta", () => {
  it("swap SOL → USDC", () => {
    const d = txDelta(mk({ keys: [OWNER, OTHER], pre: [2e9, 0], post: [1e9 - 5000, 0], preT: [[OWNER, USDC, "0", 6]], postT: [[OWNER, USDC, "150000000", 6]] }), OWNER)!;
    expect(d.deltas[SOL]).toBeCloseTo(-1.000005);
    expect(d.deltas[USDC]).toBe(150);
    expect(d.feeSol).toBeCloseTo(0.000005);
    expect(d.kind).toBe("swap");
  });

  it("incoming token transfer (owner not a signer, sender paid rent) is money in", () => {
    const d = txDelta(mk({ keys: [OTHER, OWNER], pre: [1e9, 0], post: [1e9 - 2_044_280, 0], preT: [], postT: [[OWNER, USDC, "5000000", 6]] }), OWNER)!;
    expect(d.deltas[USDC]).toBe(5);
    expect(d.deltas[SOL]).toBeUndefined();
    expect(d.kind).toBe("in");
  });

  it("sending SOL away is money out (fee not counted as a transfer)", () => {
    const d = txDelta(mk({ keys: [OWNER, OTHER], pre: [3e9, 0], post: [2e9 - 5000, 1e9] }), OWNER)!;
    expect(d.kind).toBe("out");
  });

  it("failed transaction only costs the fee", () => {
    const d = txDelta(mk({ keys: [OWNER], pre: [1e9], post: [1e9 - 5000], err: { InstructionError: [0, "x"] } }), OWNER)!;
    expect(d.kind).toBe("failed");
    expect(d.deltas[SOL]).toBeCloseTo(-0.000005);
  });

  it("wrapped SOL counts as SOL", () => {
    // wrap 1 SOL: lamports −1.00204 (incl. rent) and wSOL +1 → nearly zero net in SOL terms
    const d = txDelta(mk({ keys: [OWNER], pre: [3e9], post: [3e9 - 1_002_044_280 - 5000], postT: [[OWNER, SOL, "1000000000", 9]] }), OWNER)!;
    expect(d.deltas[SOL]).toBeCloseTo(-0.00204928, 6);
  });

  it("ignores token balances of other owners", () => {
    const d = txDelta(mk({ keys: [OWNER, OTHER], pre: [1e9, 0], post: [1e9, 0], preT: [[OTHER, USDC, "100", 6]], postT: [[OTHER, USDC, "0", 6]] }), OWNER)!;
    expect(d.deltas[USDC]).toBeUndefined();
  });
});

describe("classify", () => {
  it("rent-sized SOL next to a token change is ignored", () => {
    expect(classify({ [SOL]: -0.00204, [USDC]: 10 }, 0, false)).toBe("in");
  });
  it("only fee", () => {
    expect(classify({ [SOL]: -0.000005 }, 0.000005, false)).toBe("fee");
  });
});
