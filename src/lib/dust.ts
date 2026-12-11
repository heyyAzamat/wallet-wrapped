/* "Clean up leftovers": find tiny balances, quote them to USDC via Jupiter, and close empty token accounts.
   Nothing here signs or sends — the user's wallet signs every transaction. */
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import { TOKEN_PROGRAM, WSOL_MINT, type ParsedTokenAccount } from "./solana";

export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
export const DUST_MAX_USD = 1;
export const MAX_IMPACT_PCT = 5;
export const CLOSE_PER_TX = 20;
const STABLES = new Set([USDC_MINT, "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA"]);

export type DustItem = { mint: string; account: string; program: string; symbol: string; name: string; image: string | null; raw: string; decimals: number; amount: number; valueUsd: number };
export type PriceInfo = { symbol: string; name: string; image: string | null; priceUsd: number };

type Acc = ParsedTokenAccount & { program: string };

/** Tiny priced balances (not SOL, not stablecoins, worth more than 0 and less than $1). One account per mint — the largest. */
export function pickDust(accounts: Acc[], prices: Map<string, PriceInfo>, maxUsd = DUST_MAX_USD): DustItem[] {
  const best = new Map<string, Acc>();
  for (const a of accounts) {
    const info = a.account.data.parsed.info;
    if (info.mint === WSOL_MINT || STABLES.has(info.mint) || info.tokenAmount.amount === "0") continue;
    const prev = best.get(info.mint);
    if (!prev || BigInt(info.tokenAmount.amount) > BigInt(prev.account.data.parsed.info.tokenAmount.amount)) best.set(info.mint, a);
  }
  const out: DustItem[] = [];
  for (const [mint, a] of best) {
    const p = prices.get(mint);
    if (!p || !(p.priceUsd > 0)) continue;
    const ta = a.account.data.parsed.info.tokenAmount;
    const amount = Number(ta.uiAmountString);
    const valueUsd = amount * p.priceUsd;
    if (valueUsd <= 0 || valueUsd >= maxUsd) continue;
    out.push({ mint, account: a.pubkey, program: a.program, symbol: p.symbol, name: p.name, image: p.image, raw: ta.amount, decimals: ta.decimals, amount, valueUsd });
  }
  return out.sort((x, y) => y.valueUsd - x.valueUsd);
}

/** Empty classic SPL token accounts: closing one returns its rent (~0.002 SOL) to the owner. Token-2022 is skipped (extensions can block closing). */
export function emptyAccounts(accounts: Acc[]): { account: string; mint: string; lamports: number }[] {
  return accounts
    .filter((a) => {
      const info = a.account.data.parsed.info as typeof a.account.data.parsed.info & { state?: string; closeAuthority?: string };
      // frozen accounts, or ones another key controls closing of, can't be closed by the owner
      return a.program === "spl-token" && info.tokenAmount.amount === "0" && info.state !== "frozen" && (!info.closeAuthority || info.closeAuthority === info.owner);
    })
    .map((a) => ({ account: a.pubkey, mint: a.account.data.parsed.info.mint, lamports: a.account.lamports }));
}

/** Unsigned tx closing up to CLOSE_PER_TX empty accounts; rent goes back to the owner, who pays the fee and signs. */
export function closeAccountsTx(owner: string, accounts: string[], blockhash: string): string {
  if (!accounts.length || accounts.length > CLOSE_PER_TX) throw new Error("bad account count");
  const o = new PublicKey(owner);
  const program = new PublicKey(TOKEN_PROGRAM);
  const tx = new Transaction({ feePayer: o, recentBlockhash: blockhash });
  for (const a of accounts) {
    // SPL Token instruction 9 = CloseAccount: [account (w), destination (w), owner (signer)]
    tx.add(new TransactionInstruction({ programId: program, keys: [{ pubkey: new PublicKey(a), isSigner: false, isWritable: true }, { pubkey: o, isSigner: false, isWritable: true }, { pubkey: o, isSigner: true, isWritable: false }], data: Buffer.from([9]) }));
  }
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}

/** Whether a Jupiter quote is safe to suggest. */
export function quoteOk(q: { errorCode?: number; transaction?: string; priceImpact?: number }): boolean {
  return !q.errorCode && !!q.transaction && Math.abs(q.priceImpact ?? 0) <= MAX_IMPACT_PCT;
}
