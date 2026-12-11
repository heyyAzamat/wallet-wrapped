"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ReportToken, WrappedReport } from "@/lib/report";
import { amount as fmtAmount, dateRange, money, pct, type Fiat, type Lang } from "@/i18n/format";
import type { Dict } from "@/i18n/dict";
import { useSettings } from "./Settings";
import { Tip, TopBar } from "./Chrome";
import { ShareSheet } from "./ShareSheet";
import { Sparkle } from "./Sparkle";

const DURATION = 9000;
/** Telegram bot username (no @). The subscribe button is hidden until it is set. */
const BOT = process.env.NEXT_PUBLIC_TELEGRAM_BOT;

export type CardCtx = { r: WrappedReport; t: Dict; fiat: Fiat; lang: Lang; m: (usd: number, o?: { sign?: boolean }) => string; tok: (mint: string | null) => ReportToken | undefined };

type CardDef = { id: string; bg: string; fg: string; render: (c: CardCtx) => React.ReactNode };

export const CARDS: CardDef[] = [
  { id: "intro", bg: "surface-violet", fg: "", render: (c) => <Intro {...c} /> },
  { id: "result", bg: "", fg: "", render: (c) => <Result {...c} /> },
  { id: "own", bg: "surface-white", fg: "", render: (c) => <Own {...c} /> },
  { id: "best", bg: "surface-ink", fg: "", render: (c) => <BestWorst {...c} /> },
  { id: "why", bg: "surface-violet", fg: "", render: (c) => <Why {...c} /> },
  { id: "risk", bg: "surface-white", fg: "", render: (c) => <Risk {...c} /> },
  { id: "takeaway", bg: "surface-lime", fg: "", render: (c) => <Takeaway {...c} /> },
];

export function resultBg(r: WrappedReport) {
  return r.totals.resultUsd >= 0 ? "surface-lime" : "surface-coral";
}

export function Story({ report, startCard = 0 }: { report: WrappedReport; startCard?: number }) {
  const { t, fiat, lang } = useSettings();
  const reduce = useReducedMotion();
  const [i, setI] = useState(startCard);
  const [paused, setPaused] = useState(!!reduce);
  const [share, setShare] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const holdRef = useRef(false);
  const n = CARDS.length;

  const ctx = useMemo<CardCtx>(() => {
    const byMint = new Map(report.tokens.map((x) => [x.mint, x]));
    return { r: report, t, fiat, lang, m: (usd, o) => money(usd, fiat, lang, o), tok: (mint) => (mint ? byMint.get(mint) : undefined) };
  }, [report, t, fiat, lang]);

  const go = useCallback((d: number) => {
    setElapsed(0);
    setI((x) => Math.max(0, Math.min(n - 1, x + d)));
  }, [n]);

  // autoplay (paused on the last card, while holding, when the share sheet is open, or with reduced motion)
  useEffect(() => {
    if (paused || share || i === n - 1) return;
    let last = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      if (!holdRef.current) {
        setElapsed((e) => {
          const next = e + (now - last);
          if (next >= DURATION) {
            setI((x) => Math.min(n - 1, x + 1));
            return 0;
          }
          return next;
        });
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, share, i, n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (share) return;
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, share]);

  const card = CARDS[i];
  const bg = card.id === "result" ? resultBg(report) : card.bg;

  return (
    <div className="relative flex min-h-dvh flex-col items-center overflow-hidden">
      {/* ambient backdrop tinted by the current card (desktop) */}
      <div aria-hidden className="pointer-events-none absolute inset-0 hidden sm:block">
        <AnimatePresence>
          <motion.div key={bg} className={`absolute left-1/2 top-1/2 h-[900px] w-[900px] -translate-x-1/2 -translate-y-1/2 rounded-full ${bg} opacity-30 blur-[120px] dark:opacity-25`} initial={{ opacity: 0 }} animate={{ opacity: 0.3 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} />
        </AnimatePresence>
      </div>
      <div className="relative z-10 w-full sm:mb-4"><TopBar /></div>

      <div className="relative w-full max-w-[440px] flex-1 px-0 sm:px-4 sm:pb-6">
        <button onClick={() => go(-1)} disabled={i === 0} aria-label="Previous" className="absolute -left-14 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-bg/80 text-lg backdrop-blur transition hover:scale-105 disabled:opacity-0 sm:grid">←</button>
        <button onClick={() => go(1)} disabled={i === n - 1} aria-label="Next" className="absolute -right-14 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full border border-line bg-bg/80 text-lg backdrop-blur transition hover:scale-105 disabled:opacity-0 sm:grid">→</button>
        <section
          aria-roledescription="story"
          aria-label={`${i + 1} / ${n}`}
          className={`relative mx-auto flex h-[calc(100dvh-76px)] max-h-[800px] min-h-[560px] flex-col overflow-hidden sm:rounded-[32px] ${bg} ${card.fg} shadow-2xl transition-colors duration-500`}
        >
          {/* progress */}
          <div className="relative z-20 flex gap-1 px-4 pt-4">
            {CARDS.map((c, k) => (
              <button key={c.id} onClick={() => (setI(k), setElapsed(0))} className="h-4 flex-1 py-1.5" aria-label={`${k + 1}`}>
                <span className="block h-1 w-full overflow-hidden rounded-full bg-current/25">
                  <span className="block h-full bg-current" style={{ width: k < i ? "100%" : k === i ? `${i === n - 1 ? 100 : (elapsed / DURATION) * 100}%` : "0%" }} />
                </span>
              </button>
            ))}
          </div>
          <div className="relative z-20 flex items-center justify-between px-4 pt-2 text-xs font-medium opacity-80">
            <span className="tabular">{dateRange(report.t0, report.t1, lang)}</span>
            <button onClick={() => setPaused((p) => !p)} className="rounded-full px-2 py-1 hover:bg-black/10" aria-label={paused ? t.play : t.pause}>
              {paused ? "▶" : "❚❚"}
            </button>
          </div>

          {/* tap zones */}
          <button aria-label={t.prev} className="absolute inset-y-0 left-0 z-10 w-[30%] cursor-w-resize outline-none" onClick={() => go(-1)} onPointerDown={() => (holdRef.current = true)} onPointerUp={() => (holdRef.current = false)} onPointerLeave={() => (holdRef.current = false)} />
          <button aria-label={t.next} className="absolute inset-y-0 right-0 z-10 w-[70%] cursor-e-resize outline-none" onClick={() => go(1)} onPointerDown={() => (holdRef.current = true)} onPointerUp={() => (holdRef.current = false)} onPointerLeave={() => (holdRef.current = false)} />

          <Decor index={i} />

          <AnimatePresence mode="wait">
            <motion.div
              key={card.id}
              initial={reduce ? false : { opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: -16 }}
              transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
              className="pointer-events-none relative z-20 flex flex-1 flex-col px-6 pb-4 pt-6 [&_a]:pointer-events-auto [&_button]:pointer-events-auto"
            >
              {card.render(ctx)}
            </motion.div>
          </AnimatePresence>

          <footer className="relative z-20 flex items-center justify-between gap-2 px-6 pb-5 text-[11px] font-medium opacity-80">
            <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener" className="underline decoration-dotted underline-offset-2">{t.attribution}</a>
            <button onClick={() => setShare(true)} className="pointer-events-auto rounded-full bg-current/15 px-3 py-1.5 text-xs font-semibold hover:bg-current/25">
              {t.share}
            </button>
          </footer>
        </section>
        <p className="mt-3 hidden text-center text-xs text-muted sm:block">{t.tapHint} · ← →</p>
      </div>

      {share && <ShareSheet report={report} card={i} onClose={() => setShare(false)} />}
    </div>
  );
}

function Decor({ index }: { index: number }) {
  const spots = [
    ["right-[-30%] top-[-12%]", "right-[9%] top-[13%]"],
    ["left-[-30%] top-[20%]", "right-[10%] top-[14%]"],
    ["right-[-35%] bottom-[-15%]", "right-[12%] top-[12%]"],
    ["left-[-30%] top-[-10%]", "right-[9%] top-[13%]"],
    ["right-[-30%] top-[30%]", "right-[10%] top-[13%]"],
    ["left-[-35%] bottom-[-10%]", "right-[12%] top-[12%]"],
    ["right-[-25%] top-[-15%]", "right-[10%] top-[13%]"],
  ][index];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <motion.div key={`g${index}`} className={`absolute h-[110%] w-[110%] rounded-full bg-current opacity-[0.07] blur-3xl ${spots[0]}`} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 0.07 }} transition={{ duration: 1 }} />
      <motion.div key={`s${index}`} className={`absolute opacity-25 ${spots[1]}`} initial={{ rotate: -45, scale: 0 }} animate={{ rotate: 0, scale: 1 }} transition={{ duration: 0.9, delay: 0.2 }}>
        <Sparkle size={28} />
      </motion.div>
    </div>
  );
}

// ---------------- helpers ----------------

function useCountUp(target: number, ms = 1100) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? target : 0);
  useEffect(() => {
    if (reduce) return;
    let raf = 0;
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduce]);
  return reduce ? target : v;
}

function Big({ usd, m, sign = false }: { usd: number; m: CardCtx["m"]; sign?: boolean }) {
  const v = useCountUp(usd);
  const text = m(v, { sign });
  const len = text.length;
  return <p className={`font-display font-semibold leading-[0.95] tracking-[-0.04em] tabular ${len > 14 ? "text-[2.3rem]" : len > 10 ? "text-[2.9rem]" : "text-[3.6rem]"}`}>{text}</p>;
}

function Logo32({ tk }: { tk: Pick<ReportToken, "image" | "symbol"> }) {
  // Initials sit underneath; the logo covers them only once it has actually loaded.
  const [ok, setOk] = useState(false);
  return (
    <span className="relative grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-violet text-[11px] font-bold text-white">
      {tk.symbol.replace(/^\$/, "").slice(0, 2).toUpperCase()}
      {tk.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={tk.image} alt="" width={32} height={32} className={`absolute inset-0 h-full w-full object-cover transition-opacity ${ok ? "opacity-100" : "opacity-0"}`} onLoad={() => setOk(true)} />
      ) : null}
    </span>
  );
}

const Eyebrow = ({ children }: { children: React.ReactNode }) => <p className="text-sm font-semibold uppercase tracking-[0.12em] opacity-75">{children}</p>;

// ---------------- cards ----------------

function Intro({ r, t, m }: CardCtx) {
  const held = r.tokens.filter((x) => x.valueUsd >= 0.01).sort((a, b) => b.valueUsd - a.valueUsd);
  const count = held.length;
  return (
    <div className="flex flex-1 flex-col">
      <Eyebrow>{t.card1Title}</Eyebrow>
      <p className="mt-2 font-mono text-xs opacity-70">{r.address.slice(0, 4)}…{r.address.slice(-4)}</p>
      <div className="relative my-6 flex flex-1 items-center justify-center" aria-hidden>
        {held.slice(0, 5).map((tk, k) => {
          const pos = [[0, 0, 1.6], [-78, -50, 1], [82, -36, 1.1], [-58, 70, 0.9], [70, 76, 0.85]][k];
          return (
            <motion.div key={tk.mint} className="absolute" initial={{ opacity: 0, scale: 0.4, x: 0, y: 0 }} animate={{ opacity: 1, scale: pos[2], x: pos[0], y: [pos[1], pos[1] - 6, pos[1]] }} transition={{ delay: 0.15 + k * 0.1, duration: 0.6, y: { duration: 4 + k, repeat: Infinity, ease: "easeInOut" } }}>
              <span className="block rounded-full bg-white/90 p-1.5 shadow-[0_10px_30px_rgba(20,0,80,0.35)]">
                <Logo32 tk={tk} />
              </span>
            </motion.div>
          );
        })}
      </div>
      <div>
        <p className="text-lg font-medium opacity-90">{t.worthNow}</p>
        <Big usd={r.totals.endUsd} m={m} />
        <p className="mt-1 text-lg font-medium opacity-90">{t.now}</p>
      </div>
      <div className="mt-8 space-y-1 text-base opacity-90">
        <p>{t.trades(r.activity.swaps)}</p>
        <p className="tabular">
          {t.tokensCount(count)} <Tip tone="onColor" text={t.tip.token} label="?" />
        </p>
      </div>
    </div>
  );
}

function Row({ label, value, tip }: { label: string; value: string; tip?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-current/15 py-2.5 text-[15px]">
      <span className="font-medium">
        {label}
        {tip && <Tip tone="onColor" text={tip} />}
      </span>
      <span className="font-semibold tabular">{value}</span>
    </div>
  );
}

function Result({ r, t, m, lang }: CardCtx) {
  const x = r.totals.resultUsd;
  const same = Math.abs(x) < 0.005 * Math.max(1, r.totals.startUsd) && Math.abs(x) < 1;
  return (
    <div className="flex flex-1 flex-col">
      <div className="mt-auto">
        <p className="text-xl font-semibold">{same ? t.same : x >= 0 ? t.grew : t.shrank}</p>
        {!same && <Big usd={Math.abs(x)} m={m} />}
        <p className="mt-3 text-lg font-medium">{t.forWeek(r.totals.returnPct)}</p>
      </div>
      <div className="mt-8">
        <Row label={t.ifNothing} value={m(r.totals.holdUsd, { sign: true })} tip={t.tip.ifNothing} />
        <Row label={t.yourTrades} value={m(r.totals.tradesUsd, { sign: true })} tip={t.tip.trades} />
        {r.totals.moneyInUsd >= 0.01 && <Row label={t.youAdded} value={m(r.totals.moneyInUsd)} />}
        {r.totals.moneyOutUsd >= 0.01 && <Row label={t.youTook} value={m(r.totals.moneyOutUsd)} />}
        {(r.totals.moneyInUsd >= 0.01 || r.totals.moneyOutUsd >= 0.01) && <p className="mt-2 text-xs opacity-75">{t.notCounted}</p>}
        <p className="mt-2 text-xs opacity-70">
          {t.weekNote} <Link href="/how" className="underline">{t.howLink}</Link>
        </p>
      </div>
      <span className="sr-only">{lang}</span>
    </div>
  );
}

function Own({ r, t, m }: CardCtx) {
  const list = r.tokens.filter((x) => x.valueUsd >= 0.01).sort((a, b) => b.valueUsd - a.valueUsd);
  const top = list.slice(0, 5);
  const max = top[0]?.valueUsd ?? 1;
  const total = r.totals.endUsd || 1;
  return (
    <div className="flex flex-1 flex-col">
      <Eyebrow>{t.own}</Eyebrow>
      <ul className="mt-6 space-y-3">
        {top.map((tk, k) => (
          <li key={tk.mint}>
            <div className="flex items-center gap-3">
              <Logo32 tk={tk} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-semibold">{tk.symbol}</span>
                  <span className="font-semibold tabular">{m(tk.valueUsd)}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/[0.07]">
                  <motion.div className="h-full rounded-full bg-gradient-to-r from-violet to-violet-2" initial={{ width: 0 }} animate={{ width: `${Math.max(2, (tk.valueUsd / max) * 100)}%` }} transition={{ duration: 0.8, delay: 0.1 + k * 0.08 }} />
                </div>
              </div>
              <span className="w-10 text-right text-xs font-medium opacity-70 tabular">{Math.round((tk.valueUsd / total) * 100)}%</span>
            </div>
          </li>
        ))}
      </ul>
      {list.length > 5 && <p className="mt-3 text-sm opacity-75">{t.more(list.length - 5)}</p>}
      <div className="mt-auto space-y-1.5 pt-6 text-sm">
        {r.unpriced.length > 0 && (
          <p>
            {t.cantPrice(r.unpriced.length)} <Tip tone="onColor" text={t.tip.cantPrice} />
          </p>
        )}
        {r.hidden.spam > 0 && (
          <p>
            {t.hiddenJunk(r.hidden.spam)} <Tip tone="onColor" text={t.tip.junk} />
          </p>
        )}
      </div>
    </div>
  );
}

function TokenBlock({ tk, label, t }: { tk: ReportToken; label: string; t: Dict; lang: Lang }) {
  const reasons = tk.reasons.filter((x) => x.code !== "unclear" || tk.reasons.length === 1);
  return (
    <div className="rounded-3xl bg-white/[0.07] p-4 ring-1 ring-white/10">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] opacity-70">{label}</p>
      <div className="mt-2 flex items-center gap-3">
        <Logo32 tk={tk} />
        <p className="font-display text-3xl font-semibold leading-none tracking-tight tabular">
          {tk.symbol} <span className={`whitespace-nowrap ${(tk.priceChangePct ?? 0) >= 0 ? "text-lime" : "text-coral"}`}>{tk.priceChangePct === null ? "" : `${tk.priceChangePct >= 0 ? "+" : "−"}${Math.abs(tk.priceChangePct).toFixed(Math.abs(tk.priceChangePct) >= 10 ? 0 : 1)}%`}</span>
        </p>
      </div>
      <div className="mt-3 space-y-1 text-[15px] leading-snug">
        {reasons.map((x, k) => (
          <p key={k}>{t.reason(x, tk.symbol)}</p>
        ))}
      </div>
    </div>
  );
}

function BestWorst({ t, tok, r, lang }: CardCtx) {
  const best = tok(r.best), worst = tok(r.worst);
  if (!best) return <div className="flex flex-1 items-center"><p className="font-display text-2xl font-bold">{t.noMovers}</p></div>;
  return (
    <div className="flex flex-1 flex-col justify-center gap-3">
      <TokenBlock tk={best} label={(best.priceChangePct ?? 0) >= 0 ? t.best : t.heldUp} t={t} lang={lang} />
      {worst ? <TokenBlock tk={worst} label={(worst.priceChangePct ?? 0) < 0 ? t.worst : t.fellLeast} t={t} lang={lang} /> : <p className="text-sm opacity-80">{t.onlyOne}</p>}
    </div>
  );
}

function Why({ r, t, m, lang, tok }: CardCtx) {
  const movers = r.tokens.filter((x) => !x.stable).sort((a, b) => Math.abs(b.resultUsd) - Math.abs(a.resultUsd));
  const top = movers[0];
  return (
    <div className="flex flex-1 flex-col">
      <Eyebrow>{t.whyTitle}</Eyebrow>
      <div className="mt-6 rounded-3xl bg-white/12 p-4">
        <p className="text-sm font-medium opacity-80">{t.market}</p>
        <div className="mt-2 flex gap-6">
          <div>
            <p className="text-xs opacity-75">Solana</p>
            <p className="font-display text-3xl font-semibold tracking-tight tabular">{pct(r.market.sol7d, lang, { sign: true })}</p>
          </div>
          <div>
            <p className="text-xs opacity-75">Bitcoin</p>
            <p className="font-display text-3xl font-semibold tracking-tight tabular">{pct(r.market.btc7d, lang, { sign: true })}</p>
          </div>
        </div>
      </div>
      <div className="mt-auto space-y-3 text-lg leading-snug">
        {r.followedSolPct !== null && r.followedSolPct > 0 && <p>{t.followsSol(r.followedSolPct)}</p>}
        {top && Math.abs(top.resultUsd) >= 0.01 && <p>{t.biggest(top.symbol, m(top.resultUsd, { sign: true }))}</p>}
        {top && <p className="text-base opacity-90">{t.reason(top.reasons[0], top.symbol)}</p>}
        {!top && <p>{t.reason({ code: "unclear" }, "")}</p>}
      </div>
      <span className="hidden">{String(!!tok)}</span>
    </div>
  );
}

function Risk({ r, t, lang }: CardCtx) {
  const segs = [
    { k: "stable", label: t.riskStable, v: r.risk.stablePct, cls: "bg-lime", tip: t.tip.stable },
    { k: "sol", label: t.riskSol, v: r.risk.solPct, cls: "bg-violet" },
    { k: "big", label: t.riskBig, v: r.risk.otherPct, cls: "bg-ink/60" },
    { k: "small", label: t.riskSmall, v: r.risk.longTailPct, cls: "bg-coral", tip: t.tip.longTail },
  ];
  return (
    <div className="flex flex-1 flex-col">
      <Eyebrow>{t.riskTitle}</Eyebrow>
      <div className="mt-8 flex h-16 w-full overflow-hidden rounded-2xl bg-black/10" role="img" aria-label={segs.map((s) => `${s.label} ${Math.round(s.v)}%`).join(", ")}>
        {segs.map((s, k) =>
          s.v > 0.2 ? <motion.div key={s.k} className={`h-full ${s.cls}`} initial={{ width: 0 }} animate={{ width: `${s.v}%` }} transition={{ duration: 0.9, delay: 0.1 + k * 0.1 }} /> : null,
        )}
      </div>
      <ul className="mt-5 space-y-2">
        {segs.map((s) => (
          <li key={s.k} className="flex items-center justify-between text-[15px]">
            <span className="flex items-center gap-2 font-medium">
              <span className={`h-3.5 w-3.5 rounded-[4px] ${s.cls} ring-1 ring-black/20`} />
              {s.label}
              {s.tip && <Tip tone="onColor" text={s.tip} />}
            </span>
            <span className="font-semibold tabular">{pct(s.v, lang, { digits: 0 })}</span>
          </li>
        ))}
      </ul>
      <p className="mt-auto font-display text-2xl font-semibold leading-tight tracking-tight">{r.risk.longTailPct >= 0.5 ? t.riskLine(r.risk.longTailPct) : t.riskNone}</p>
    </div>
  );
}

function Takeaway({ r, t }: CardCtx) {
  return (
    <div className="flex flex-1 flex-col">
      <Eyebrow>{t.takeawayTitle}</Eyebrow>
      <p className="mt-6 font-display text-[1.95rem] font-semibold leading-[1.08] tracking-[-0.03em]">{t.takeaway(r.takeaway)}</p>
      <div className="mt-auto grid gap-2 pt-6">
        {BOT ? (
          <a href={`https://t.me/${BOT}?start=${r.address}`} target="_blank" rel="noopener" className="flex h-12 items-center justify-center rounded-full bg-ink px-5 font-semibold text-white">
            {t.subscribe}
          </a>
        ) : null}
        {r.dust.count > 0 && (
          <Link href={`/dust?w=${r.address}`} className="flex h-12 items-center justify-center rounded-full bg-white/80 px-5 font-semibold text-ink">
            {t.cleanDust(r.dust.count)}
          </Link>
        )}
        <Link href="/" className="flex h-11 items-center justify-center rounded-full px-5 text-sm font-semibold underline underline-offset-4">
          {t.another}
        </Link>
      </div>
    </div>
  );
}
