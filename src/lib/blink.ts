/* Solana Actions (Blink) payload builders — pure functions, unit-tested. Spec: @solana/actions-spec v2.x */
import type { ActionGetResponse, ActionPostResponse, LinkedAction } from "@solana/actions";
import { PublicKey, Transaction, TransactionInstruction } from "@solana/web3.js";
import type { WrappedReport } from "./report";
import { getDict } from "@/i18n/dict";
import { dateRange, money, pct, type Fiat, type Lang } from "@/i18n/format";

export const MEMO_PROGRAM = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const B58_PATTERN = "^[1-9A-HJ-NP-Za-km-z]{32,44}$";

const COPY = {
  en: { open: "Open the full story", mine: "See my week", mineLabel: "Your Solana wallet address", minePattern: "A Solana address: 32–44 letters and numbers", stamp: "Save this week onchain", stamped: "Saved onchain", stampedDesc: "A small note with this week’s result is now in your wallet history. Only the network fee was paid.", empty: "Paste any Solana wallet to see its week as a short story — in plain words and your own money.", title: "Wallet Wrapped" },
  ru: { open: "Открыть историю", mine: "Моя неделя", mineLabel: "Адрес вашего Solana-кошелька", minePattern: "Адрес Solana: 32–44 буквы и цифры", stamp: "Сохранить неделю в блокчейне", stamped: "Сохранено в блокчейне", stampedDesc: "Короткая запись с итогом недели теперь в истории вашего кошелька. Оплачена только комиссия сети.", empty: "Вставьте любой Solana-кошелёк и увидите его неделю короткой историей — простыми словами и в вашей валюте.", title: "Wallet Wrapped" },
  kk: { open: "Толық әңгімені ашу", mine: "Менің аптам", mineLabel: "Solana әмиян мекенжайыңыз", minePattern: "Solana мекенжайы: 32–44 әріп пен сан", stamp: "Аптаны блокчейнде сақтау", stamped: "Блокчейнде сақталды", stampedDesc: "Апта қорытындысы бар қысқа жазба енді әмиян тарихында. Тек желі комиссиясы төленді.", empty: "Кез келген Solana әмиянын қойыңыз — оның аптасын қысқа әңгіме түрінде көресіз.", title: "Wallet Wrapped" },
} as const;

export const blinkCopy = (lang: Lang) => COPY[lang];
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

/** One plain sentence describing the week, used as the Blink description. */
export function summary(r: WrappedReport, fiat: Fiat, lang: Lang): string {
  const t = getDict(lang);
  const x = r.totals.resultUsd;
  const head = `${x >= 0 ? t.grew : t.shrank} ${money(Math.abs(x), fiat, lang)} (${pct(r.totals.returnPct, lang, { sign: true })}).`;
  const best = r.tokens.find((k) => k.mint === r.best);
  const parts = [head];
  if (best) parts.push(`${(best.priceChangePct ?? 0) >= 0 ? t.best : t.heldUp}: ${best.symbol} ${pct(best.priceChangePct, lang, { sign: true })}.`);
  parts.push(t.takeaway(r.takeaway));
  return parts.join(" ");
}

export function buildGet(opts: { origin: string; address: string; report: WrappedReport | null; fiat: Fiat; lang: Lang; cur: string }): ActionGetResponse {
  const { origin, address, report, fiat, lang, cur } = opts;
  const c = blinkCopy(lang);
  const q = `cur=${encodeURIComponent(cur)}&lang=${lang}`;
  const api = `${origin}/api/actions/wrapped/${address}`;
  const actions: LinkedAction[] = [
    { type: "external-link", label: c.open, href: `${api}?do=open&${q}` },
    {
      type: "external-link",
      label: c.mine,
      href: `${api}?do=mine&wallet={wallet}&${q}`,
      parameters: [{ type: "text", name: "wallet", label: c.mineLabel, required: true, pattern: B58_PATTERN, patternDescription: c.minePattern }],
    },
  ];
  if (report) actions.push({ type: "transaction", label: c.stamp, href: `${api}?do=stamp&${q}` });
  return {
    type: "action",
    icon: `${origin}/api/og/${report ? address : "home"}?shape=square&${q}`,
    title: report ? `${c.title} · ${short(address)} · ${dateRange(report.t0, report.t1, lang)}` : c.title,
    description: report ? `${summary(report, fiat, lang)} Data provided by CoinGecko.` : c.empty,
    label: c.open,
    links: { actions },
  };
}

export function memoText(r: WrappedReport): string {
  const p = r.totals.returnPct;
  const sign = p === null ? "n/a" : `${p >= 0 ? "+" : ""}${p.toFixed(1)}%`;
  const d = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return `Wallet Wrapped v1 | ${short(r.address)} | ${d(r.t0)}..${d(r.t1)} | ${sign}`;
}

/** Unsigned legacy tx with one Memo instruction, fee paid and signed by `account`. */
export function memoTx(account: string, text: string, blockhash: string): string {
  const payer = new PublicKey(account);
  const tx = new Transaction({ feePayer: payer, recentBlockhash: blockhash }).add(
    new TransactionInstruction({ programId: new PublicKey(MEMO_PROGRAM), keys: [{ pubkey: payer, isSigner: true, isWritable: false }], data: Buffer.from(text, "utf8") }),
  );
  return tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString("base64");
}

export function stampResponse(account: string, r: WrappedReport, blockhash: string, lang: Lang, origin: string, cur: string): ActionPostResponse {
  const c = blinkCopy(lang);
  return {
    type: "transaction",
    transaction: memoTx(account, memoText(r), blockhash),
    message: memoText(r),
    links: {
      next: {
        type: "inline",
        action: { type: "completed", icon: `${origin}/api/og/${r.address}?shape=square&cur=${encodeURIComponent(cur)}&lang=${lang}`, title: c.stamped, description: c.stampedDesc, label: c.stamped },
      },
    },
  };
}
