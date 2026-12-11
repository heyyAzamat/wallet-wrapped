"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import type { WrappedReport } from "@/lib/report";
import { useSettings } from "./Settings";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "";

export function ShareSheet({ report, card, onClose }: { report: WrappedReport; card: number; onClose: () => void }) {
  const { t, fiat, lang } = useSettings();
  const [copied, setCopied] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : SITE;
  const q = new URLSearchParams({ card: String(card), cur: fiat.code, lang });
  const pageUrl = `${origin}/w/${report.address}?${q}`;
  const imgUrl = `/api/og/${report.address}?${q}`;
  const blinkUrl = `https://dial.to/?action=${encodeURIComponent(`solana-action:${origin}/api/actions/wrapped/${report.address}?${new URLSearchParams({ cur: fiat.code, lang })}`)}`;
  const text = lang === "ru" ? "Моя неделя на Solana — Wallet Wrapped" : lang === "kk" ? "Менің Solana-дағы аптам — Wallet Wrapped" : "My week on Solana — Wallet Wrapped";

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button, a")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => (window.removeEventListener("keydown", onKey), prev?.focus());
  }, [onClose]);

  const copy = async (s: string, k: string) => {
    await navigator.clipboard.writeText(s).catch(() => {});
    setCopied(k);
    setTimeout(() => setCopied(null), 1500);
  };

  const nativeShare = async () => {
    try {
      const blob = await (await fetch(imgUrl)).blob();
      const file = new File([blob], "wallet-wrapped.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text, url: pageUrl });
      else await navigator.share({ text, url: pageUrl });
    } catch {
      /* user cancelled */
    }
  };

  const btn = "flex h-12 items-center justify-center rounded-2xl px-4 text-sm font-semibold transition active:scale-[0.98]";
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-6" onClick={onClose} role="dialog" aria-modal aria-label={t.share}>
      <motion.div
        ref={ref}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-md rounded-t-[28px] bg-surface p-5 text-fg sm:rounded-[28px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <p className="font-display text-lg font-bold">{t.share}</p>
          <button onClick={onClose} className="rounded-full px-3 py-1 text-sm text-muted hover:bg-line">{t.close}</button>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgUrl} alt="" className="mt-4 aspect-[1200/630] w-full rounded-2xl bg-line object-cover" />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a className={`${btn} col-span-2 bg-ink text-white dark:bg-white dark:text-ink`} target="_blank" rel="noopener" href={`https://x.com/intent/post?${new URLSearchParams({ text, url: pageUrl })}`}>
            {t.shareX}
          </a>
          <a className={`${btn} bg-line`} href={imgUrl} download="wallet-wrapped.png">{t.download}</a>
          <button className={`${btn} bg-line`} onClick={() => copy(pageUrl, "link")}>{copied === "link" ? t.copied : t.copyLink}</button>
          <button className={`${btn} col-span-2 bg-violet text-white`} onClick={() => copy(blinkUrl, "blink")}>
            {copied === "blink" ? t.copied : "Blink (Solana Action) ↗"}
          </button>
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button className={`${btn} col-span-2 border border-line`} onClick={nativeShare}>{t.share}…</button>
          )}
        </div>
      </motion.div>
    </div>
  );
}
