import { describe, expect, it } from "vitest";
import { Transaction } from "@solana/web3.js";
import { closeAccountsTx, emptyAccounts, pickDust, quoteOk, USDC_MINT } from "@/lib/dust";
import { TOKEN_PROGRAM, WSOL_MINT } from "@/lib/solana";

const OWNER = "FMAJ1TUyreKGcvxpGyBWJiu7fAJvkSrAfJKLzZn5bGTJ";
const acc = (pubkey: string, mint: string, amount: string, decimals: number, program = "spl-token", extra: Record<string, unknown> = {}) => ({
  pubkey,
  program,
  account: { lamports: 2039280, data: { program, parsed: { type: "account", info: { mint, owner: OWNER, tokenAmount: { amount, decimals, uiAmountString: String(Number(amount) / 10 ** decimals) }, ...extra } } } },
});
const P = (priceUsd: number) => ({ symbol: "X", name: "X", image: null, priceUsd });
const K = (n: number) => `${"A".repeat(43)}${n}`.slice(0, 44).replace(/0/g, "1");

describe("dust", () => {
  it("picks priced balances under $1, skips SOL, stablecoins, empty and unpriced", () => {
    const accounts = [
      acc(K(1), "MintA", "500000", 6), // 0.5 × $1 = $0.50 → dust
      acc(K(2), "MintB", "2000000", 6), // 2 × $1 = $2 → not dust
      acc(K(3), USDC_MINT, "100", 6),
      acc(K(4), WSOL_MINT, "1000", 9),
      acc(K(5), "MintC", "0", 6),
      acc(K(6), "MintD", "1000", 6), // unpriced
    ];
    const prices = new Map([["MintA", P(1)], ["MintB", P(1)], ["MintC", P(1)], [USDC_MINT, P(1)]]);
    const d = pickDust(accounts, prices);
    expect(d.map((x) => x.mint)).toEqual(["MintA"]);
    expect(d[0].raw).toBe("500000");
    expect(d[0].valueUsd).toBeCloseTo(0.5);
  });

  it("uses the largest account when a mint has several", () => {
    const d = pickDust([acc(K(1), "M", "100", 0), acc(K(2), "M", "300", 0)], new Map([["M", P(0.001)]]));
    expect(d[0].account).toBe(K(2));
    expect(d[0].raw).toBe("300");
  });

  it("empty accounts: classic SPL only, not frozen, not controlled by another close authority", () => {
    const e = emptyAccounts([
      acc(K(1), "M1", "0", 6),
      acc(K(2), "M2", "0", 6, "spl-token-2022"),
      acc(K(3), "M3", "5", 6),
      acc(K(4), "M4", "0", 6, "spl-token", { state: "frozen" }),
      acc(K(5), "M5", "0", 6, "spl-token", { closeAuthority: "Other111111111111111111111111111111111111111" }),
    ]);
    expect(e.map((x) => x.account)).toEqual([K(1)]);
  });

  it("close tx: CloseAccount (9) per account, rent back to owner, owner signs", () => {
    const tx = Transaction.from(Buffer.from(closeAccountsTx(OWNER, [K(1), K(2)], "11111111111111111111111111111111"), "base64"));
    expect(tx.instructions).toHaveLength(2);
    for (const ix of tx.instructions) {
      expect(ix.programId.toBase58()).toBe(TOKEN_PROGRAM);
      expect([...ix.data]).toEqual([9]);
      expect(ix.keys[1].pubkey.toBase58()).toBe(OWNER);
      expect(ix.keys[2].isSigner).toBe(true);
    }
    expect(tx.feePayer!.toBase58()).toBe(OWNER);
    expect(() => closeAccountsTx(OWNER, [], "11111111111111111111111111111111")).toThrow();
  });

  it("quoteOk rejects errors and high price impact", () => {
    expect(quoteOk({ transaction: "x", priceImpact: -1.2 })).toBe(true);
    expect(quoteOk({ transaction: "x", priceImpact: -7 })).toBe(false);
    expect(quoteOk({ transaction: "", errorCode: 1 })).toBe(false);
  });
});
