"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { useSettings } from "./Settings";
import { Footer, TopBar } from "./Chrome";
import { Sparkle } from "./Sparkle";
import { DEMO_TRADER, DEMO_WALLET } from "@/app/demo";
import { landingCopy } from "@/i18n/landing";

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const ease = [0.22, 1, 0.36, 1] as const;

export function Landing() {
  const { t, lang } = useSettings();
  const L = landingCopy(lang);
  const router = useRouter();
  const { publicKey } = useWallet();
  const { setVisible } = useWalletModal();
  const [wantConnect, setWantConnect] = useState(false);

  useEffect(() => {
    if (wantConnect && publicKey) router.push(`/w/${publicKey.toBase58()}`);
  }, [wantConnect, publicKey, router]);

  const connect = () => {
    setWantConnect(true);
    if (publicKey) router.push(`/w/${publicKey.toBase58()}`);
    else setVisible(true);
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      <TopBar
        cta={
          <button onClick={() => router.push(`/w/${DEMO_WALLET}`)} className="hidden h-9 rounded-full bg-ink px-4 text-[13px] font-semibold text-white transition hover:bg-violet sm:block dark:bg-white dark:text-ink dark:hover:bg-lime">
            {t.demo}
          </button>
        }
      />

      <main className="flex-1">
        {/* ---------- hero ---------- */}
        <section className="relative">
          <div aria-hidden className="pointer-events-none absolute inset-x-0 -top-24 h-[640px] bg-[radial-gradient(50%_50%_at_50%_50%,rgba(91,61,245,0.10),transparent)] dark:bg-[radial-gradient(50%_50%_at_50%_50%,rgba(91,61,245,0.28),transparent)]" />
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease }} className="relative z-10 mx-auto mt-12 max-w-3xl px-5 text-center sm:mt-16">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-bg/70 px-3 py-1 text-xs font-medium text-muted backdrop-blur">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-violet opacity-60" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-violet" />
              </span>
              {L.eyebrow}
            </p>
            <h1 className="mt-5 font-display text-[2.5rem] font-semibold leading-[0.98] tracking-[-0.045em] sm:text-[4.6rem]">
              {L.titleA}
              <br />
              <span className="bg-gradient-to-r from-violet via-violet-2 to-violet bg-clip-text text-transparent">{L.titleB}</span>
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-muted sm:text-[17px]">{t.sub}</p>
          </motion.div>

          <div className="relative -mt-2 h-[400px] sm:-mt-4 sm:h-[540px]">
            <Marquee />
            <Carousel />
          </div>

          <AddressForm onConnect={connect} />
        </section>

        {/* ---------- how it works ---------- */}
        <Section title={L.howTitle}>
          <div className="grid gap-3 sm:grid-cols-3">
            {L.steps.map(([h, p], i) => (
              <Reveal key={h} delay={i * 0.08}>
                <div className="group relative h-full overflow-hidden rounded-[28px] border border-line bg-surface p-6 transition hover:-translate-y-1 hover:shadow-[0_20px_50px_rgba(40,20,140,0.10)]">
                  <span className="font-display text-6xl font-semibold tracking-[-0.06em] text-line transition group-hover:text-violet/25">0{i + 1}</span>
                  <h3 className="mt-6 font-display text-xl font-semibold tracking-tight">{h}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{p}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </Section>

        {/* ---------- bento ---------- */}
        <Section title={L.bentoTitle}>
          <Bento />
        </Section>

        {/* ---------- final CTA ---------- */}
        <section className="mx-auto max-w-6xl px-3 pb-6 pt-10 sm:px-5 sm:pt-16">
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-[36px] bg-[#07060b] px-6 py-16 text-center text-white sm:rounded-[48px] sm:py-24">
              <motion.div aria-hidden className="glow absolute left-1/2 top-1/2 -z-10 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl" animate={{ scale: [0.92, 1.06, 0.92] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }} />
              <motion.div aria-hidden className="mx-auto w-fit text-[#07060b]" animate={{ rotate: 360 }} transition={{ duration: 14, repeat: Infinity, ease: "linear" }}>
                <Sparkle size={56} />
              </motion.div>
              <h2 className="mx-auto mt-8 max-w-xl font-display text-3xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">{L.ctaTitle}</h2>
              <p className="mt-3 text-white/60">{L.ctaSub}</p>
              <div className="mt-8 flex flex-wrap justify-center gap-2">
                <button onClick={() => router.push(`/w/${DEMO_WALLET}`)} className="h-12 rounded-full bg-white px-6 text-sm font-semibold text-ink transition hover:bg-lime active:scale-[0.98]">
                  {t.demo} →
                </button>
                <button onClick={connect} className="h-12 rounded-full bg-white/10 px-6 text-sm font-semibold ring-1 ring-white/15 backdrop-blur transition hover:bg-white/20">
                  {t.connect}
                </button>
              </div>
            </div>
          </Reveal>
        </section>
      </main>
      <Footer />
    </div>
  );
}

function AddressForm({ onConnect }: { onConnect: () => void }) {
  const { t } = useSettings();
  const router = useRouter();
  const [addr, setAddr] = useState("");
  const [err, setErr] = useState(false);
  const go = () => {
    const v = addr.trim();
    if (!B58.test(v)) return setErr(true);
    router.push(`/w/${v}`);
  };
  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.25, ease }} className="relative z-10 mx-auto -mt-6 w-full max-w-xl px-5 sm:-mt-10">
      <form onSubmit={(e) => (e.preventDefault(), go())}>
        <label htmlFor="addr" className="sr-only">{t.inputPh}</label>
        <div className="flex items-center gap-1.5 rounded-full border border-line bg-bg/90 p-1.5 shadow-[0_18px_50px_rgba(40,20,120,0.14)] backdrop-blur-xl transition focus-within:border-violet focus-within:shadow-[0_18px_60px_rgba(91,61,245,0.25)]">
          <input
            id="addr"
            value={addr}
            onChange={(e) => (setAddr(e.target.value), setErr(false))}
            placeholder={t.inputPh}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={err}
            aria-describedby={err ? "addr-err" : "addr-note"}
            className="h-12 min-w-0 flex-1 bg-transparent px-4 font-mono text-sm outline-none placeholder:font-sans placeholder:text-muted"
          />
          <button type="submit" className="group flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-white transition hover:bg-violet active:scale-[0.98] dark:bg-white dark:text-ink dark:hover:bg-lime">
            {t.go}
            <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
          </button>
        </div>
        {err ? (
          <p id="addr-err" role="alert" className="mt-2.5 text-center text-sm text-coral">{t.badAddress}</p>
        ) : (
          <p id="addr-note" className="mt-2.5 flex items-center justify-center gap-1.5 text-xs text-muted">
            <LockIcon /> {t.readOnly}
          </p>
        )}
      </form>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button onClick={() => router.push(`/w/${DEMO_WALLET}`)} className="h-10 rounded-full bg-lime px-5 text-sm font-semibold text-ink shadow-[0_8px_24px_rgba(190,230,30,0.35)] transition hover:brightness-95 active:scale-[0.98]">
          {t.demo} →
        </button>
        <button onClick={() => router.push(`/w/${DEMO_TRADER}`)} className="h-10 rounded-full border border-line bg-bg px-5 text-sm font-semibold transition hover:border-fg/30">
          {t.demo2}
        </button>
        <button onClick={onConnect} className="h-10 rounded-full border border-line bg-bg px-5 text-sm font-semibold transition hover:border-fg/30">
          {t.connect}
        </button>
      </div>
    </motion.div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-6xl px-5 pt-24 sm:pt-32">
      <Reveal>
        <h2 className="mx-auto mb-10 max-w-2xl text-center font-display text-3xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">{title}</h2>
      </Reveal>
      {children}
    </section>
  );
}

function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.7, delay, ease }} className="h-full">
      {children}
    </motion.div>
  );
}

function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <rect x="4" y="11" width="16" height="10" rx="2.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function Marquee() {
  const { lang } = useSettings();
  const words =
    lang === "ru" ? ["Ваша неделя", "простыми словами", "в вашей валюте", "каждый понедельник"] : lang === "kk" ? ["Сіздің аптаңыз", "қарапайым тілмен", "өз валютаңызда", "әр дүйсенбі"] : ["Your week", "in plain words", "in your own money", "every Monday"];
  const row = (
    <span className="flex shrink-0 items-center gap-12 pr-12">
      {words.map((w) => (
        <span key={w} className="flex items-center gap-12">
          {w}
          <Sparkle size={40} className="opacity-70" />
        </span>
      ))}
    </span>
  );
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none overflow-hidden [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
      <div className="flex w-max animate-marquee whitespace-nowrap font-display text-[5rem] font-light tracking-[-0.05em] text-[var(--marquee)] sm:text-[10rem]">
        {row}
        {row}
      </div>
    </div>
  );
}

// ---------- 3D ring of sample cards (sample numbers, not anyone's wallet) ----------

const Bars = ({ n = 7, i }: { n?: number; i: number }) => (
  <div className="mb-3 flex gap-1">
    {Array.from({ length: n }).map((_, k) => (
      <span key={k} className={`h-[3px] flex-1 rounded-full ${k <= i ? "bg-current" : "bg-current/25"}`} />
    ))}
  </div>
);

const Coin = ({ c, l }: { c: string; l: string }) => <span className={`grid h-6 w-6 place-items-center rounded-full text-[9px] font-bold ring-2 ring-white/70 ${c}`}>{l}</span>;

function Carousel() {
  const reduce = useReducedMotion();
  const { lang } = useSettings();
  const S = landingCopy(lang).sample;
  const cards: { cls: string; body: React.ReactNode }[] = [
    {
      cls: "surface-violet",
      body: (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-75">{S.week}</p>
          <div className="mt-4 flex -space-x-2">
            <Coin c="bg-lime text-ink" l="SO" />
            <Coin c="bg-white text-violet" l="JU" />
            <Coin c="bg-ink text-white" l="BO" />
          </div>
          <p className="mt-auto text-[11px] opacity-80">{S.worth}</p>
          <p className="font-display text-[1.7rem] font-semibold leading-none tracking-tight">412 300 ₸</p>
        </>
      ),
    },
    {
      cls: "surface-lime",
      body: (
        <>
          <p className="text-[11px] font-medium opacity-70">{S.grew}</p>
          <svg viewBox="0 0 100 40" className="mt-4 w-full" aria-hidden>
            <path d="M0 32 L14 28 L26 30 L40 20 L54 23 L68 12 L82 15 L100 4" fill="none" stroke="#0b0a10" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <p className="mt-auto font-display text-[2rem] font-semibold leading-none tracking-tight">+3 200 ₸</p>
          <p className="mt-1 text-[11px] opacity-70">{S.grewSub}</p>
        </>
      ),
    },
    {
      cls: "surface-ink",
      body: (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">{S.best}</p>
          <div className="mt-4 rounded-2xl bg-white/[0.08] p-2.5 ring-1 ring-white/10">
            <p className="font-display text-xl font-semibold">WIF <span className="text-lime">+18%</span></p>
            <p className="mt-1 text-[10px] leading-snug opacity-60">{S.bestWhy}</p>
          </div>
          <div className="mt-2 rounded-2xl bg-white/[0.08] p-2.5 ring-1 ring-white/10">
            <p className="font-display text-xl font-semibold">JTO <span className="text-coral">−9%</span></p>
          </div>
        </>
      ),
    },
    {
      cls: "surface-white",
      body: (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">{S.own}</p>
          <div className="mt-4 space-y-2.5">
            {[["SOL", 88], ["JUP", 58], ["USDC", 36], ["BONK", 18]].map(([s, w]) => (
              <div key={s}>
                <p className="text-[11px] font-semibold">{s}</p>
                <div className="mt-1 h-1.5 rounded-full bg-black/[0.07]"><div className="h-full rounded-full bg-gradient-to-r from-violet to-violet-2" style={{ width: `${w}%` }} /></div>
              </div>
            ))}
          </div>
        </>
      ),
    },
    {
      cls: "surface-violet",
      body: (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-75">{S.why}</p>
          <div className="mt-4 rounded-2xl bg-white/[0.12] p-2.5 text-[12px] leading-snug ring-1 ring-white/15">{landingCopy(lang).whyBubble}</div>
          <p className="mt-auto font-display text-[1.7rem] font-semibold leading-none">SOL −6%</p>
        </>
      ),
    },
    {
      cls: "surface-white",
      body: (
        <>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] opacity-60">{S.risky}</p>
          <div className="mt-4 flex h-7 overflow-hidden rounded-xl">
            <span className="w-[30%] bg-lime" />
            <span className="w-[40%] bg-violet" />
            <span className="w-[20%] bg-ink/70" />
            <span className="w-[10%] bg-coral" />
          </div>
          <p className="mt-auto font-display text-lg font-semibold leading-tight tracking-tight">{S.riskyLine}</p>
        </>
      ),
    },
    {
      cls: "surface-ink",
      body: (
        <>
          <Sparkle size={22} className="text-lime" />
          <p className="mt-4 font-display text-lg font-semibold leading-tight tracking-tight">{S.line}</p>
          <span className="mt-auto rounded-full bg-white py-2 text-center text-[11px] font-semibold text-ink">{S.monday}</span>
        </>
      ),
    },
  ];
  const n = cards.length;
  const ring = useRef<HTMLDivElement>(null);
  return (
    <div aria-hidden className="absolute inset-0 flex items-center justify-center [perspective:1300px]">
      <div className="glow absolute h-[320px] w-[320px] rounded-full opacity-50 blur-3xl sm:h-[480px] sm:w-[480px]" />
      <div className="absolute bottom-6 h-10 w-[60%] max-w-[520px] rounded-[50%] bg-violet/20 blur-2xl sm:bottom-10" />
      <div ref={ring} className={`relative h-[250px] w-[150px] [transform-style:preserve-3d] sm:h-[340px] sm:w-[200px] ${reduce ? "" : "animate-spin3d"}`}>
        {cards.map((c, i) => (
          <div
            key={i}
            className={`absolute inset-0 flex flex-col rounded-[24px] p-4 shadow-[0_30px_60px_rgba(30,15,110,0.28)] ring-1 ring-black/5 [backface-visibility:hidden] sm:rounded-[28px] sm:p-5 ${c.cls} [--r:215px] sm:[--r:300px]`}
            style={{ transform: `rotateY(${(360 / n) * i}deg) translateZ(var(--r))` }}
          >
            <Bars i={i} />
            {c.body}
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------- bento ----------

function Bento() {
  const { lang } = useSettings();
  const L = landingCopy(lang);
  const B = L.bento;
  const tile = "relative h-full overflow-hidden rounded-[28px] p-6 sm:p-7";
  const head = (k: keyof typeof B, dark = false) => (
    <div className="relative z-10">
      <h3 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{B[k][0]}</h3>
      <p className={`mt-2 max-w-sm text-sm leading-relaxed ${dark ? "opacity-70" : "text-muted"}`}>{B[k][1]}</p>
    </div>
  );
  return (
    <div className="grid auto-rows-[minmax(250px,auto)] gap-3 sm:grid-cols-6">
      {/* money */}
      <div className="sm:col-span-4">
        <Reveal>
          <div className={`${tile} surface-violet`}>
            {head("money", true)}
            <div className="relative z-10 mt-8 flex flex-wrap gap-2">
              {["₸ KZT", "$ USD", "€ EUR", "₽ RUB", "₹ INR", "₺ TRY", "¥ JPY", "£ GBP"].map((c, i) => (
                <motion.span key={c} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: 0.15 + i * 0.05 }} className={`rounded-full px-3.5 py-2 text-sm font-semibold ${i === 0 ? "bg-lime text-ink" : "bg-white/12 ring-1 ring-white/20"}`}>
                  {c}
                </motion.span>
              ))}
            </div>
            <Sparkle size={140} className="absolute -bottom-8 -right-6 text-white/10" />
          </div>
        </Reveal>
      </div>
      {/* privacy */}
      <div className="sm:col-span-2">
        <Reveal delay={0.05}>
          <div className={`${tile} border border-line bg-surface`}>
            <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl bg-ink text-lime dark:bg-white dark:text-violet">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="4" y="11" width="16" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>
            </div>
            {head("privacy")}
          </div>
        </Reveal>
      </div>
      {/* why */}
      <div className="sm:col-span-3">
        <Reveal>
          <div className={`${tile} surface-ink`}>
            {head("why", true)}
            <div className="relative z-10 mt-6 flex items-end gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet"><Sparkle size={14} /></span>
              <div className="rounded-[20px] rounded-bl-md bg-white/10 px-4 py-3 text-sm ring-1 ring-white/10">{L.whyBubble}</div>
            </div>
          </div>
        </Reveal>
      </div>
      {/* share */}
      <div className="sm:col-span-3">
        <Reveal delay={0.05}>
          <div className={`${tile} surface-lime`}>
            {head("share", true)}
            <div className="relative z-10 mt-6 flex items-center gap-3">
              <div className="h-20 w-36 -rotate-3 rounded-2xl surface-violet p-3 shadow-xl">
                <p className="text-[9px] opacity-75">Wallet Wrapped</p>
                <p className="mt-2 font-display text-lg font-semibold leading-none">+3 200 ₸</p>
              </div>
              <span className="grid h-11 w-11 place-items-center rounded-full bg-ink font-bold text-white">𝕏</span>
              <span className="rounded-full bg-ink px-3 py-2 text-xs font-semibold text-white">Blink</span>
            </div>
          </div>
        </Reveal>
      </div>
      {/* weekly */}
      <div className="sm:col-span-3">
        <Reveal>
          <div className={`${tile} border border-line bg-surface`}>
            {head("weekly")}
            <div className="relative z-10 mt-6 max-w-xs rounded-[20px] rounded-tl-md bg-bg p-3.5 text-sm shadow-[0_10px_30px_rgba(40,20,120,0.08)] ring-1 ring-line">
              <p className="text-xs font-semibold text-violet">Wallet Wrapped · Mon 9:00</p>
              <p className="mt-1">{L.sample.ready} <b>+1.2%</b></p>
            </div>
          </div>
        </Reveal>
      </div>
      {/* dust */}
      <div className="sm:col-span-3">
        <Reveal delay={0.05}>
          <div className={`${tile} border border-line bg-surface`}>
            {head("dust")}
            <div className="relative z-10 mt-6 flex items-center gap-3">
              <div className="flex -space-x-2">
                {["bg-coral", "bg-violet", "bg-ink", "bg-lime"].map((c, i) => (
                  <span key={i} className={`h-8 w-8 rounded-full ring-2 ring-surface ${c}`} />
                ))}
              </div>
              <span className="text-muted">→</span>
              <span className="rounded-full bg-[#2775ca] px-3 py-1.5 text-xs font-bold text-white">USDC</span>
            </div>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
