"use client";
import Link from "next/link";
import { useSettings } from "./Settings";
import { Sparkle } from "./Sparkle";
import type { Lang } from "@/i18n/format";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <Link href="/" className="inline-flex items-center gap-1.5 font-display font-semibold tracking-tight" aria-label="Wallet Wrapped — home">
      <span aria-hidden className={`grid ${small ? "h-6 w-6" : "h-7 w-7"} place-items-center rounded-full bg-ink text-lime dark:bg-white dark:text-violet`}>
        <Sparkle size={small ? 12 : 14} />
      </span>
      <span className={small ? "text-sm" : "hidden text-[15px] sm:inline"}>Wallet Wrapped</span>
    </Link>
  );
}

export function Controls() {
  const { lang, setLang, fiat, fiats, setFiat, theme, setTheme, t } = useSettings();
  const sel = "h-9 rounded-full bg-surface px-2.5 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-violet";
  return (
    <div className="flex items-center gap-2">
      <label className="sr-only" htmlFor="cur">{t.currency}</label>
      <select id="cur" className={`${sel} max-w-[5.6rem]`} value={fiat.code} onChange={(e) => setFiat(e.target.value)}>
        {fiats.map((f) => (
          <option key={f.code} value={f.code}>
            {f.code.toUpperCase()} {f.unit !== f.code.toUpperCase() ? f.unit : ""} — {f.name}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor="lang">{t.language}</label>
      <select id="lang" className={sel} value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
        <option value="en">EN</option>
        <option value="ru">RU</option>
        <option value="kk">KZ</option>
      </select>
      <button
        type="button"
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        className="grid h-9 w-9 place-items-center rounded-full bg-surface outline-none focus-visible:ring-2 focus-visible:ring-violet"
        aria-label={`${t.theme}: ${theme === "dark" ? "dark" : "light"}`}
      >
        {theme === "dark" ? (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
        )}
      </button>
    </div>
  );
}

/** Floating pill navigation (centered), as in the brand reference. */
export function TopBar({ cta }: { cta?: React.ReactNode }) {
  const { t } = useSettings();
  return (
    <header className="sticky top-3 z-40 mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-3xl items-center justify-between gap-2 rounded-full border border-line bg-bg/80 py-1.5 pl-3 pr-1.5 shadow-[0_8px_30px_rgba(20,10,60,0.06)] backdrop-blur-xl">
      <Logo />
      <nav className="hidden items-center gap-5 text-sm text-muted md:flex">
        <Link href="/how" className="hover:text-fg">{t.howLink}</Link>
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener" className="hover:text-fg">CoinGecko</a>
      </nav>
      <div className="flex items-center gap-1.5">
        <Controls />
        {cta}
      </div>
    </header>
  );
}

export function Attribution({ className = "" }: { className?: string }) {
  const { t } = useSettings();
  return (
    <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener" className={`underline decoration-dotted underline-offset-2 hover:opacity-80 ${className}`}>
      {t.attribution}
    </a>
  );
}

export function Footer() {
  const { t } = useSettings();
  return (
    <footer className="mx-auto w-full max-w-5xl px-5 py-8 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Attribution />
        <Link href="/how" className="underline decoration-dotted underline-offset-2">{t.howLink}</Link>
        <span>{t.disclaimer}</span>
      </div>
    </footer>
  );
}

/** A small "?" that explains one term in one sentence. Works with hover, focus and tap. */
export function Tip({ text, label = "?", tone = "auto" }: { text: string; label?: string; tone?: "auto" | "onColor" }) {
  return (
    <span className="group relative inline-flex align-middle">
      <button
        type="button"
        className={`ml-1 grid h-5 w-5 place-items-center rounded-full text-[11px] font-bold leading-none outline-none focus-visible:ring-2 ${tone === "onColor" ? "bg-black/15 text-current focus-visible:ring-black/60" : "bg-line text-fg focus-visible:ring-violet"}`}
        aria-label={text}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        {label}
      </button>
      <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-60 -translate-x-1/2 rounded-xl bg-[#0E0D12] px-3 py-2 text-left text-xs font-normal leading-snug text-white opacity-0 shadow-xl transition group-focus-within:opacity-100 group-hover:opacity-100">
        {text}
      </span>
    </span>
  );
}
