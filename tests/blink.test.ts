import { describe, expect, it } from "vitest";
import { Transaction } from "@solana/web3.js";
import { buildGet, MEMO_PROGRAM, memoText, memoTx, stampResponse, summary } from "@/lib/blink";
import type { WrappedReport } from "@/lib/report";
import { USD } from "@/i18n/format";

const A = "FMAJ1TUyreKGcvxpGyBWJiu7fAJvkSrAfJKLzZn5bGTJ";
const report = {
  address: A,
  generatedAt: 0,
  t0: Date.UTC(2026, 11, 4),
  t1: Date.UTC(2026, 11, 11),
  dataMode: "pro",
  totals: { startUsd: 1000, endUsd: 1100, resultUsd: 100, returnPct: 10, moneyInUsd: 0, moneyOutUsd: 0, holdUsd: 100, tradesUsd: 0, feesSol: 0 },
  tokens: [{ mint: "m1", symbol: "WIF", priceChangePct: 18, valueUsd: 500 }],
  unpriced: [],
  hidden: { spam: 0, nfts: 0, emptyAccounts: 0 },
  flows: [],
  market: { sol7d: 2, btc7d: 1, global24h: 0 },
  risk: { longTailPct: 0, stablePct: 0, solPct: 50, otherPct: 50, longTailCount: 0 },
  dust: { count: 0, usd: 0, mints: [] },
  best: "m1",
  worst: null,
  followedSolPct: null,
  takeaway: { code: "quiet" },
  activity: { txs: 0, swaps: 0, moneyIn: 0, moneyOut: 0 },
  coverage: { tokenAccounts: 1, checkedTokens: 1, scannedAccounts: 1, txs: 0, truncated: false },
  sources: [],
} as unknown as WrappedReport;

const BH = "11111111111111111111111111111111";

describe("blink", () => {
  it("GET payload follows the Actions spec shape", () => {
    const g = buildGet({ origin: "https://x.app", address: A, report, fiat: USD, lang: "en", cur: "usd" });
    expect(g.type).toBe("action");
    expect(g.icon).toMatch(/^https:\/\/x\.app\/api\/og\/.+shape=square/);
    expect(g.links!.actions.map((a) => a.type)).toEqual(["external-link", "external-link", "transaction"]);
    const mine = g.links!.actions[1];
    expect(mine.href).toContain("wallet={wallet}");
    expect(mine.parameters![0].name).toBe("wallet");
    expect(g.description).toContain("Data provided by CoinGecko");
  });

  it("no report → no transaction button, generic icon", () => {
    const g = buildGet({ origin: "https://x.app", address: A, report: null, fiat: USD, lang: "ru", cur: "usd" });
    expect(g.links!.actions.some((a) => a.type === "transaction")).toBe(false);
    expect(g.icon).toContain("/api/og/home");
  });

  it("summary is plain words with money and best token", () => {
    const s = summary(report, USD, "en");
    expect(s).toMatch(/grew by \$100/);
    expect(s).toContain("WIF +18%");
  });

  it("memo tx: one Memo instruction, user is fee payer and signer, unsigned", () => {
    const b64 = memoTx(A, memoText(report), BH);
    const tx = Transaction.from(Buffer.from(b64, "base64"));
    expect(tx.feePayer!.toBase58()).toBe(A);
    expect(tx.instructions).toHaveLength(1);
    expect(tx.instructions[0].programId.toBase58()).toBe(MEMO_PROGRAM);
    expect(tx.instructions[0].data.toString("utf8")).toBe("Wallet Wrapped v1 | FMAJ…bGTJ | 2026-12-04..2026-12-11 | +10.0%");
    expect(tx.signatures.every((s) => s.signature === null)).toBe(true);
  });

  it("stamp response chains to a completed action", () => {
    const r = stampResponse(A, report, BH, "kk", "https://x.app", "kzt");
    expect(r.type).toBe("transaction");
    expect(r.links?.next.type).toBe("inline");
  });
});
