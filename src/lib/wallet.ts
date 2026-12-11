/**
 * Current balances of a wallet: native SOL + every SPL Token / Token-2022 account, merged per mint.
 * Wrapped SOL is merged into SOL. NFTs (decimals 0 and amount 1) are separated.
 */
import { WSOL_MINT, type ParsedTokenAccount } from "./solana";

export type Holding = {
  mint: string;
  /** human units (amount / 10^decimals) */
  amount: number;
  raw: bigint;
  decimals: number;
  accounts: string[];
  program: "native" | "spl-token" | "spl-token-2022";
};

export type Balances = {
  holdings: Holding[];
  nfts: { mint: string; account: string }[];
  emptyAccounts: number;
  totalAccounts: number;
};

export const SOL_MINT = WSOL_MINT;

export function parseBalances(lamports: number, accounts: (ParsedTokenAccount & { program: "spl-token" | "spl-token-2022" })[]): Balances {
  const byMint = new Map<string, Holding>();
  const nfts: Balances["nfts"] = [];
  let empty = 0;
  byMint.set(SOL_MINT, { mint: SOL_MINT, amount: lamports / 1e9, raw: BigInt(lamports), decimals: 9, accounts: [], program: "native" });

  for (const acc of accounts) {
    const info = acc.account.data.parsed?.info;
    if (!info?.tokenAmount) continue;
    const raw = BigInt(info.tokenAmount.amount);
    const decimals = info.tokenAmount.decimals;
    if (raw === BigInt(0)) {
      empty++;
      continue;
    }
    if (decimals === 0 && raw === BigInt(1)) {
      nfts.push({ mint: info.mint, account: acc.pubkey });
      continue;
    }
    const prev = byMint.get(info.mint);
    if (prev) {
      prev.raw += raw;
      prev.amount = toUi(prev.raw, prev.decimals);
      prev.accounts.push(acc.pubkey);
    } else {
      byMint.set(info.mint, { mint: info.mint, raw, decimals, amount: toUi(raw, decimals), accounts: [acc.pubkey], program: acc.program });
    }
  }
  return { holdings: [...byMint.values()], nfts, emptyAccounts: empty, totalAccounts: accounts.length };
}

export function toUi(raw: bigint, decimals: number): number {
  if (decimals === 0) return Number(raw);
  const s = raw.toString().padStart(decimals + 1, "0");
  return Number(`${s.slice(0, -decimals)}.${s.slice(-decimals)}`);
}
