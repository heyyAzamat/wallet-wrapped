"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Transaction, VersionedTransaction } from "@solana/web3.js";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Footer, TopBar } from "./Chrome";
import { Sparkle } from "./Sparkle";
import { useSettings } from "./Settings";
import { dustCopy } from "@/i18n/dust";
import { money } from "@/i18n/format";
import type { DustItem } from "@/lib/dust";

const MAX_IMPACT = 5;
type Quote = { transaction?: string; requestId?: string; outAmount?: string; priceImpact?: number; errorCode?: number; errorMessage?: string };
type Row = DustItem & { quote?: Quote; state?: "idle" | "signing" | "sending" | "done" | "failed" | "rejected"; sig?: string; selected?: boolean };
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const b64 = (u8: Uint8Array) => btoa(String.fromCharCode(...u8));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const usable = (q?: Quote) => !!q && !q.errorCode && !!q.transaction && Math.abs(q.priceImpact ?? 0) <= MAX_IMPACT;

export function DustPage() {
  const { lang, fiat } = useSettings();
  const c = dustCopy(lang);
  const m = (usd: number) => money(usd, fiat, lang);
  const params = useSearchParams();
  const linked = params.get("w");
  const { publicKey, signTransaction, connected } = useWallet();
  const { setVisible } = useWalletModal();
  const owner = publicKey?.toBase58() ?? null;

  const [rows, setRows] = useState<Row[] | null>(null);
  const [empty, setEmpty] = useState<{ count: number; lamports: number } | null>(null);
  const [sol, setSol] = useState(0);
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [closeState, setCloseState] = useState<{ state: Row["state"]; sig?: string }>({ state: "idle" });

  const patch = (mint: string, p: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.mint === mint ? { ...r, ...p } : r)) ?? rs);

  const load = useCallback(async (addr: string) => {
    setErr(false);
    setRows(null);
    setEmpty(null);
    try {
      const res = await fetch(`/api/dust/${addr}`);
      if (!res.ok) throw new Error();
      const d = (await res.json()) as { dust: DustItem[]; empty: { lamports: number }[]; solLamports: number };
      setSol(d.solLamports / 1e9);
      setEmpty({ count: d.empty.length, lamports: d.empty.reduce((a, e) => a + e.lamports, 0) });
      setRows(d.dust.map((x) => ({ ...x, state: "idle" })));
      // quotes one by one (Jupiter rate limit)
      for (const x of d.dust) {
        const q = (await fetch(`/api/dust/order?${new URLSearchParams({ inputMint: x.mint, amount: x.raw, taker: addr })}`).then((r) => r.json()).catch(() => ({ errorMessage: "network" }))) as Quote;
        setRows((rs) => rs?.map((r) => (r.mint === x.mint ? { ...r, quote: q, selected: usable(q) } : r)) ?? rs);
        await sleep(1100);
      }
    } catch {
      setErr(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (owner) load(owner);
  }, [owner, load]);

  const signB64 = async (tx64: string): Promise<string> => {
    if (!signTransaction) throw new Error("no signer");
    const bytes = fromB64(tx64);
    let signed: Uint8Array;
    try {
      signed = (await signTransaction(VersionedTransaction.deserialize(bytes))).serialize();
    } catch (e) {
      if (e instanceof Error && /deserialize|version/i.test(e.message)) signed = (await signTransaction(Transaction.from(bytes))).serialize({ requireAllSignatures: false });
      else throw e;
    }
    return b64(signed);
  };
  const isReject = (e: unknown) => e instanceof Error && /reject|cancel|denied|declined/i.test(e.message + e.name);

  async function swapAll() {
    if (!owner || !rows) return;
    setBusy(true);
    for (const r of rows.filter((x) => x.selected)) {
      try {
        // fresh order right before signing (quotes expire quickly)
        const q = (await fetch(`/api/dust/order?${new URLSearchParams({ inputMint: r.mint, amount: r.raw, taker: owner })}`).then((x) => x.json())) as Quote;
        if (!usable(q)) {
          patch(r.mint, { quote: q, state: "failed", selected: false });
          continue;
        }
        patch(r.mint, { quote: q, state: "signing" });
        const signedTransaction = await signB64(q.transaction!);
        patch(r.mint, { state: "sending" });
        const ex = (await fetch("/api/dust/execute", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction, requestId: q.requestId }) }).then((x) => x.json())) as { status?: string; signature?: string };
        patch(r.mint, { state: ex.status === "Success" ? "done" : "failed", sig: ex.signature, selected: false });
      } catch (e) {
        patch(r.mint, { state: isReject(e) ? "rejected" : "failed" });
      }
      await sleep(1100);
    }
    setBusy(false);
  }

  async function closeEmpty() {
    if (!owner) return;
    setBusy(true);
    try {
      const prep = (await fetch("/api/dust/close", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner }) }).then((x) => x.json())) as { transaction?: string; count?: number; lamports?: number };
      if (!prep.transaction) throw new Error("prep");
      setCloseState({ state: "signing" });
      const signedTransaction = await signB64(prep.transaction);
      setCloseState({ state: "sending" });
      const sent = (await fetch("/api/dust/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction }) }).then((x) => x.json())) as { signature?: string };
      if (!sent.signature) throw new Error("send");
      setCloseState({ state: "done", sig: sent.signature });
      setEmpty((e) => (e ? { count: Math.max(0, e.count - (prep.count ?? 0)), lamports: Math.max(0, e.lamports - (prep.lamports ?? 0)) } : e));
    } catch (e) {
      setCloseState({ state: isReject(e) ? "rejected" : "failed" });
    }
    setBusy(false);
  }

  const selected = rows?.filter((r) => r.selected) ?? [];
  const totalUsdc = selected.reduce((a, r) => a + Number(r.quote?.outAmount ?? 0) / 1e6, 0);
  const lowSol = sol < 0.003 || rows?.some((r) => r.quote?.errorCode === 2);
  const stateLabel = (s?: Row["state"]) => (s === "signing" ? c.signing : s === "sending" ? c.sending : s === "done" ? c.done : s === "failed" ? c.failed : s === "rejected" ? c.rejected : null);
  const solscan = (sig: string) => `https://solscan.io/tx/${sig}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-10 pt-10 sm:pt-14">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 text-xs font-medium text-muted"><Sparkle size={10} className="text-violet" /> Jupiter · USDC</p>
        <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] sm:text-5xl">{c.title}</h1>
        <p className="mt-4 text-[15px] leading-relaxed text-muted">{c.sub}</p>
        <div className="mt-5 flex gap-3 rounded-3xl border border-line bg-surface p-4 text-sm leading-relaxed">
          <span aria-hidden className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-lime dark:bg-white dark:text-violet"><Sparkle size={12} /></span>
          <p>{c.safety} <span className="text-muted">{c.test}</span></p>
        </div>

        {!connected || !owner ? (
          <div className="mt-8 rounded-[28px] surface-violet p-6 sm:p-8">
            <p className="max-w-md text-white/85">{c.connectWhy}</p>
            <button onClick={() => setVisible(true)} className="mt-5 h-12 rounded-full bg-white px-6 font-semibold text-ink transition hover:bg-lime">{c.connect}</button>
          </div>
        ) : (
          <>
            {linked && linked !== owner ? <p className="mt-6 rounded-2xl bg-surface p-3 text-sm text-muted">{c.otherWallet(short(linked))}</p> : null}
            <p className="mt-6 font-mono text-xs text-muted">{short(owner)} · {sol.toFixed(4)} SOL</p>

            {err ? (
              <div role="alert" className="mt-4 rounded-3xl border border-line p-5">
                <p>{c.readFail}</p>
                <button onClick={() => load(owner)} className="mt-3 h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white dark:bg-white dark:text-ink">↻</button>
              </div>
            ) : !rows ? (
              <p className="mt-6 animate-pulse text-muted" aria-live="polite">{c.loading}</p>
            ) : (
              <>
                {/* tiny balances */}
                <section className="mt-6" aria-labelledby="dust-h">
                  <h2 id="dust-h" className="font-display text-xl font-semibold tracking-tight">{c.dustTitle}</h2>
                  {rows.length === 0 ? (
                    <p className="mt-3 text-muted">{c.dustNone}</p>
                  ) : (
                    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-3xl border border-line">
                      {rows.map((r) => {
                        const ok = usable(r.quote);
                        const status = stateLabel(r.state);
                        return (
                          <li key={r.mint} className="flex items-center gap-3 p-4">
                            <input type="checkbox" aria-label={r.symbol} disabled={!ok || busy || r.state === "done"} checked={!!r.selected} onChange={(e) => patch(r.mint, { selected: e.target.checked })} className="h-5 w-5 accent-[#5b3df5]" />
                            <span className="relative grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-violet text-[11px] font-bold text-white">
                              {r.symbol.replace(/^\$/, "").slice(0, 2).toUpperCase()}
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              {r.image ? <img src={r.image} alt="" className="absolute inset-0 h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} /> : null}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-semibold">{r.symbol} <span className="font-normal text-muted">· {m(r.valueUsd)}</span></p>
                              <p className="text-sm text-muted">
                                {status ? (
                                  <span className={r.state === "done" ? "text-violet" : r.state === "failed" || r.state === "rejected" ? "text-coral" : ""}>
                                    {status}
                                    {r.sig ? <> · <a className="underline" href={solscan(r.sig)} target="_blank" rel="noopener">{c.view}</a></> : null}
                                  </span>
                                ) : !r.quote ? (
                                  <span className="animate-pulse">{c.quoting}</span>
                                ) : ok ? (
                                  <>{c.get} {m(Number(r.quote.outAmount) / 1e6)} USDC</>
                                ) : r.quote.transaction && Math.abs(r.quote.priceImpact ?? 0) > MAX_IMPACT ? (
                                  c.impact(`${Math.abs(r.quote.priceImpact ?? 0).toFixed(1)}%`)
                                ) : (
                                  c.noRoute
                                )}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {rows.length > 0 ? (
                    <div className="mt-4">
                      {lowSol ? <p role="alert" className="mb-3 text-sm text-coral">{c.lowSol}</p> : null}
                      {selected.length ? <p className="text-sm">{c.total} <b>{m(totalUsdc)}</b> USDC</p> : null}
                      <button onClick={swapAll} disabled={!selected.length || busy} className="mt-3 h-12 w-full rounded-full bg-ink px-6 font-semibold text-white transition enabled:hover:bg-violet disabled:opacity-40 sm:w-auto dark:bg-white dark:text-ink">
                        {c.swapBtn(selected.length)}
                      </button>
                      <p className="mt-2 text-xs text-muted">{c.feeNote}</p>
                    </div>
                  ) : null}
                </section>

                {/* empty accounts */}
                <section className="mt-10 rounded-[28px] surface-lime p-6" aria-labelledby="empty-h">
                  <h2 id="empty-h" className="font-display text-xl font-semibold tracking-tight">{c.emptyTitle}</h2>
                  {empty && empty.count > 0 ? (
                    <>
                      <p className="mt-2 text-sm leading-relaxed text-ink/75">{c.emptyText(empty.count, (empty.lamports / 1e9).toFixed(4))}</p>
                      <button onClick={closeEmpty} disabled={busy} className="mt-4 h-12 rounded-full bg-ink px-6 font-semibold text-white transition hover:bg-violet disabled:opacity-40">
                        {c.closeBtn(((empty.lamports / empty.count) * Math.min(empty.count, 20) / 1e9).toFixed(4))}
                      </button>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-ink/75">{c.emptyNone}</p>
                  )}
                  {stateLabel(closeState.state) ? (
                    <p className="mt-3 text-sm font-medium">
                      {stateLabel(closeState.state)}
                      {closeState.sig ? <> · <a className="underline" href={solscan(closeState.sig)} target="_blank" rel="noopener">{c.view}</a></> : null}
                    </p>
                  ) : null}
                </section>
              </>
            )}
          </>
        )}
        <Link href={owner ? `/w/${owner}` : linked ? `/w/${linked}` : "/"} className="mt-10 inline-block text-sm text-muted underline decoration-dotted underline-offset-2">← {c.back}</Link>
      </main>
      <Footer />
    </div>
  );
}
