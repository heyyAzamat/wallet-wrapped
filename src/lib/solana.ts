/**
 * Minimal Solana JSON-RPC client (works with any RPC; SOLANA_RPC_URL). Paces requests, retries 429/5xx.
 * Methods used: getBalance, getTokenAccountsByOwner (SPL Token + Token-2022, jsonParsed), getSignaturesForAddress,
 * getTransaction (jsonParsed, maxSupportedTransactionVersion 0).
 */
import { backoffMs, limiter, pacer, sleep } from "./util";

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";
export const PUBLIC_RPC = "https://api.mainnet-beta.solana.com";

export class RpcError extends Error {
  constructor(public code: number | string, message: string) {
    super(message);
  }
}

export function createRpc(opts: { url?: string; fetchImpl?: typeof fetch; rps?: number; concurrency?: number; maxRetries?: number } = {}) {
  const url = opts.url ?? process.env.SOLANA_RPC_URL ?? PUBLIC_RPC;
  const f = opts.fetchImpl ?? fetch;
  const wait = pacer(opts.rps ?? (url.includes("helius") ? 8 : 4));
  const limit = limiter(opts.concurrency ?? 6);
  const maxRetries = opts.maxRetries ?? 5;
  let id = 0;

  async function call<T>(method: string, params: unknown[]): Promise<T> {
    return limit(async () => {
      for (let attempt = 0; ; attempt++) {
        await wait();
        let res: Response;
        try {
          res = await f(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }) });
        } catch (e) {
          if (attempt >= maxRetries) throw e;
          await sleep(backoffMs(attempt));
          continue;
        }
        if (res.status === 429 || res.status >= 500) {
          if (attempt >= maxRetries) throw new RpcError(res.status, `RPC ${res.status} on ${method}`);
          const ra = Number(res.headers.get("retry-after"));
          await sleep(backoffMs(attempt, Number.isFinite(ra) ? ra * 1000 : undefined));
          continue;
        }
        const body = (await res.json()) as { result?: T; error?: { code: number; message: string } };
        if (body.error) {
          // -32429 / rate-limit style errors from some providers
          if ((body.error.code === -32429 || /rate|too many/i.test(body.error.message)) && attempt < maxRetries) {
            await sleep(backoffMs(attempt));
            continue;
          }
          throw new RpcError(body.error.code, `RPC ${method}: ${body.error.message}`);
        }
        return body.result as T;
      }
    });
  }
  return { call, url };
}

export type Rpc = ReturnType<typeof createRpc>;
let shared: Rpc | undefined;
export const rpc = () => (shared ??= createRpc());

// ---------------- Typed calls ----------------

export type ParsedTokenAccount = {
  pubkey: string;
  account: {
    data: { parsed: { info: { mint: string; owner: string; tokenAmount: { amount: string; decimals: number; uiAmountString: string } }; type: string }; program: string };
    lamports: number;
  };
};

export async function getSolBalance(r: Rpc, owner: string): Promise<number> {
  const res = await r.call<{ value: number }>("getBalance", [owner, { commitment: "confirmed" }]);
  return res.value;
}

export async function getTokenAccounts(r: Rpc, owner: string): Promise<(ParsedTokenAccount & { program: "spl-token" | "spl-token-2022" })[]> {
  const [a, b] = await Promise.all(
    [TOKEN_PROGRAM, TOKEN_2022_PROGRAM].map((programId) =>
      r.call<{ value: ParsedTokenAccount[] }>("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }]),
    ),
  );
  return [
    ...a.value.map((x) => ({ ...x, program: "spl-token" as const })),
    ...b.value.map((x) => ({ ...x, program: "spl-token-2022" as const })),
  ];
}

export type SigInfo = { signature: string; blockTime: number | null; err: unknown; slot: number };

/** All signatures touching `address` since `sinceSec` (pages with `before`, capped at `max`). */
export async function getSignaturesSince(r: Rpc, address: string, sinceSec: number, max = 1000): Promise<{ sigs: SigInfo[]; truncated: boolean }> {
  const sigs: SigInfo[] = [];
  let before: string | undefined;
  while (sigs.length < max) {
    const page = await r.call<SigInfo[]>("getSignaturesForAddress", [address, { limit: Math.min(1000, max - sigs.length), before, commitment: "confirmed" }]);
    if (!page.length) return { sigs, truncated: false };
    for (const s of page) {
      if (s.blockTime !== null && s.blockTime < sinceSec) return { sigs, truncated: false };
      sigs.push(s);
    }
    before = page[page.length - 1].signature;
    if (page.length < 1000) return { sigs, truncated: false };
  }
  return { sigs, truncated: true };
}

export type TokenBalance = { accountIndex: number; mint: string; owner?: string; uiTokenAmount: { amount: string; decimals: number } };
export type ParsedTx = {
  blockTime: number | null;
  meta: { err: unknown; fee: number; preBalances: number[]; postBalances: number[]; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] } | null;
  transaction: { signatures: string[]; message: { accountKeys: { pubkey: string; signer: boolean; writable: boolean }[] } };
};

export async function getParsedTx(r: Rpc, signature: string): Promise<ParsedTx | null> {
  return r.call<ParsedTx | null>("getTransaction", [signature, { encoding: "jsonParsed", maxSupportedTransactionVersion: 0, commitment: "confirmed" }]);
}

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export const isAddress = (s: string) => B58.test(s.trim());
