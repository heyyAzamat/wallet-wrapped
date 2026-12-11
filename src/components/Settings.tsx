"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getDict, type Dict } from "@/i18n/dict";
import { USD, type Fiat, type Lang } from "@/i18n/format";

type Theme = "dark" | "light";
type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  fiat: Fiat;
  fiats: Fiat[];
  setFiat: (code: string) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  t: Dict;
};

const SettingsCtx = createContext<Ctx | null>(null);

function guessLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  const l = navigator.language.toLowerCase();
  return l.startsWith("kk") ? "kk" : l.startsWith("ru") ? "ru" : "en";
}

export function SettingsProvider({ children, initial }: { children: React.ReactNode; initial?: { lang?: Lang; cur?: string } }) {
  const [lang, setLangState] = useState<Lang>(initial?.lang ?? "en");
  const [fiats, setFiats] = useState<Fiat[]>([USD]);
  const [fiatCode, setFiatCode] = useState<string>(initial?.cur ?? "usd");
  const [theme, setThemeState] = useState<Theme>("light");

  useEffect(() => {
    const s = JSON.parse(localStorage.getItem("ww:settings") ?? "{}") as { lang?: Lang; cur?: string; theme?: Theme };
    // one-time hydration from localStorage (not available during SSR)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!initial?.lang) setLangState(s.lang ?? guessLang());
    if (!initial?.cur) setFiatCode(s.cur ?? (guessLang() === "kk" ? "kzt" : guessLang() === "ru" ? "rub" : "usd"));
    setThemeState(s.theme ?? "light");
    fetch("/api/fx")
      .then((r) => r.json())
      .then((d: { currencies: Fiat[] }) => d.currencies?.length && setFiats(d.currencies))
      .catch(() => {});
  }, [initial?.lang, initial?.cur]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.lang = lang;
  }, [theme, lang]);

  const save = useCallback((patch: Record<string, string>) => {
    const s = JSON.parse(localStorage.getItem("ww:settings") ?? "{}");
    localStorage.setItem("ww:settings", JSON.stringify({ ...s, ...patch }));
  }, []);

  const value = useMemo<Ctx>(() => {
    const fiat = fiats.find((f) => f.code === fiatCode) ?? (fiatCode === "usd" ? USD : { ...USD, code: fiatCode, perUsd: NaN });
    return {
      lang,
      setLang: (l) => (setLangState(l), save({ lang: l })),
      fiat: Number.isFinite(fiat.perUsd) ? fiat : USD,
      fiats,
      setFiat: (c) => (setFiatCode(c), save({ cur: c })),
      theme,
      setTheme: (t) => (setThemeState(t), save({ theme: t })),
      t: getDict(lang),
    };
  }, [lang, fiats, fiatCode, theme, save]);

  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings() {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("useSettings outside SettingsProvider");
  return c;
}
