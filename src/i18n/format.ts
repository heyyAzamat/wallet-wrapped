/** Money and number formatting in the user's currency and language. All report values are USD. */
export type Lang = "en" | "ru" | "kk";
export type Fiat = { code: string; name: string; unit: string; perUsd: number };

export const LOCALES: Record<Lang, string> = { en: "en-US", ru: "ru-RU", kk: "kk-KZ" };

export function money(usd: number, fiat: Fiat, lang: Lang, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const v = usd * fiat.perUsd;
  const abs = Math.abs(v);
  const digits = abs >= 100 ? 0 : abs >= 1 ? 2 : abs >= 0.01 ? 2 : 4;
  let s: string;
  try {
    s = new Intl.NumberFormat(LOCALES[lang], {
      style: "currency",
      currency: fiat.code.toUpperCase(),
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: digits,
      minimumFractionDigits: abs >= 100 ? 0 : Math.min(2, digits),
      notation: opts.compact && abs >= 1e6 ? "compact" : "standard",
      signDisplay: opts.sign ? "exceptZero" : "auto",
    }).format(v);
  } catch {
    const n = new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: digits }).format(abs);
    s = `${opts.sign ? (v > 0 ? "+" : v < 0 ? "−" : "") : v < 0 ? "−" : ""}${n} ${fiat.unit}`;
  }
  return s.replace("-", "−");
}

export function pct(x: number | null, lang: Lang, opts: { sign?: boolean; digits?: number } = {}): string {
  if (x === null || !Number.isFinite(x)) return "—";
  const digits = opts.digits ?? (Math.abs(x) >= 10 ? 0 : 1);
  return (
    new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: digits, minimumFractionDigits: 0, signDisplay: opts.sign ? "exceptZero" : "auto" }).format(x).replace("-", "−") + "%"
  );
}

export function amount(x: number, lang: Lang): string {
  const abs = Math.abs(x);
  return new Intl.NumberFormat(LOCALES[lang], { maximumFractionDigits: abs >= 1000 ? 0 : abs >= 1 ? 2 : 6, notation: abs >= 1e7 ? "compact" : "standard" }).format(x);
}

export function dateRange(t0: number, t1: number, lang: Lang): string {
  const f = new Intl.DateTimeFormat(LOCALES[lang], { day: "numeric", month: "short" });
  return `${f.format(t0)} – ${f.format(t1)}`;
}

export const USD: Fiat = { code: "usd", name: "US Dollar", unit: "$", perUsd: 1 };
