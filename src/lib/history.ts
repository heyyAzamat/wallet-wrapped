/**
 * Turns this week's parsed transactions into per-mint balance changes for the wallet owner, and classifies each
 * transaction as a swap (stays inside the wallet), money in, money out, or fees only.
 */
import { WSOL_MINT, type ParsedTx, type TokenBalance } from "./solana";

export type TxKind = "swap" | "in" | "out" | "fee" | "failed";

export type TxDelta = {
  signature: string;
  time: number; // ms
  /** full balance change per mint in human units, including network fee and rent (used to rebuild week-start balances) */
  deltas: Record<string, number>;
  /** network fee paid by the owner, in SOL */
  feeSol: number;
  kind: TxKind;
};

/** SOL movements up to this size next to token movements are account rent, not a transfer. */
export const RENT_NOISE_SOL = 0.0025;

export function txDelta(tx: ParsedTx, owner: string, signature?: string): TxDelta | null {
  if (!tx.meta || tx.blockTime === null) return null;
  const keys = tx.transaction.message.accountKeys.map((k) => (typeof k === "string" ? k : k.pubkey));
  const sig = signature ?? tx.transaction.signatures[0];
  const deltas: Record<string, number> = {};
  const add = (mint: string, v: number) => {
    if (v === 0) return;
    deltas[mint] = (deltas[mint] ?? 0) + v;
  };

  const idx = keys.indexOf(owner);
  const feePayer = keys[0] === owner;
  const feeSol = feePayer ? tx.meta.fee / 1e9 : 0;
  if (idx >= 0) add(WSOL_MINT, (tx.meta.postBalances[idx] - tx.meta.preBalances[idx]) / 1e9);

  const sumByMint = (list: TokenBalance[] | undefined) => {
    const m = new Map<string, { raw: bigint; decimals: number }>();
    for (const b of list ?? []) {
      if (b.owner !== owner) continue;
      const cur = m.get(b.mint) ?? { raw: BigInt(0), decimals: b.uiTokenAmount.decimals };
      cur.raw += BigInt(b.uiTokenAmount.amount);
      m.set(b.mint, cur);
    }
    return m;
  };
  const pre = sumByMint(tx.meta.preTokenBalances);
  const post = sumByMint(tx.meta.postTokenBalances);
  for (const mint of new Set([...pre.keys(), ...post.keys()])) {
    const a = pre.get(mint), b = post.get(mint);
    const decimals = (b ?? a)!.decimals;
    const diff = (b?.raw ?? BigInt(0)) - (a?.raw ?? BigInt(0));
    if (diff !== BigInt(0)) add(mint, Number(diff) / 10 ** decimals);
  }

  // round away float dust
  for (const k of Object.keys(deltas)) if (Math.abs(deltas[k]) < 1e-12) delete deltas[k];

  return { signature: sig, time: tx.blockTime * 1000, deltas, feeSol, kind: classify(deltas, feeSol, !!tx.meta.err) };
}

export function classify(deltas: Record<string, number>, feeSol: number, failed: boolean): TxKind {
  if (failed) return "failed";
  const moves: [string, number][] = [];
  for (const [mint, v] of Object.entries(deltas)) {
    let x = v;
    if (mint === WSOL_MINT) x = v + feeSol; // ignore the fee when deciding what kind of tx it was
    moves.push([mint, x]);
  }
  const tokenMoves = moves.filter(([m, x]) => m !== WSOL_MINT && x !== 0);
  const sol = moves.find(([m]) => m === WSOL_MINT)?.[1] ?? 0;
  const solCounts = Math.abs(sol) > (tokenMoves.length ? RENT_NOISE_SOL : 1e-9);
  const all = solCounts ? [...tokenMoves, [WSOL_MINT, sol] as [string, number]] : tokenMoves;
  const ups = all.filter(([, x]) => x > 0).length;
  const downs = all.filter(([, x]) => x < 0).length;
  if (ups && downs) return "swap";
  if (ups) return "in";
  if (downs) return "out";
  return "fee";
}
