"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { WrappedReport } from "@/lib/report";
import { useSettings } from "./Settings";
import { TopBar } from "./Chrome";
import { Sparkle } from "./Sparkle";
import { Story } from "./Story";

type Step = "balances" | "tokens" | "history" | "prices" | "explain" | "done";
const STEPS: Step[] = ["balances", "tokens", "history", "prices", "explain"];

export function StoryLoader({ address, startCard = 0 }: { address: string; startCard?: number }) {
  const { t } = useSettings();
  const [step, setStep] = useState<Step>("balances");
  const [detail, setDetail] = useState<Record<string, number>>({});
  const [report, setReport] = useState<WrappedReport | null>(null);
  const [error, setError] = useState(false);
  const started = useRef(false);

  const load = useCallback(async () => {
    setError(false);
    setReport(null);
    setStep("balances");
    try {
      const res = await fetch(`/api/wrapped/${address}`);
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i);
          buf = buf.slice(i + 1);
          if (!line.trim()) continue;
          const msg = JSON.parse(line);
          if (msg.type === "progress") {
            setStep(msg.step);
            if (msg.detail) setDetail(msg.detail);
          } else if (msg.type === "report") setReport(msg.report);
          else if (msg.type === "error") throw new Error("failed");
        }
      }
    } catch {
      setError(true);
    }
  }, [address]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    load();
  }, [load]);

  if (report) return <Story report={report} startCard={startCard} />;

  const idx = Math.max(0, STEPS.indexOf(step === "done" ? "explain" : step));
  return (
    <div className="dark flex min-h-dvh flex-col bg-[#050408] text-white">
      <TopBar />
      <main className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center overflow-hidden px-6 pb-16 text-center">
        <motion.div aria-hidden className="glow absolute h-[460px] w-[460px] rounded-full blur-2xl" animate={{ scale: [0.9, 1.08, 0.9], opacity: [0.75, 1, 0.75] }} transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }} />
        {error ? (
          <div role="alert" className="relative">
            <p className="font-display text-2xl font-semibold">{t.error}</p>
            <button onClick={load} className="mt-6 h-12 rounded-full bg-white px-6 font-semibold text-ink">{t.retry}</button>
          </div>
        ) : (
          <div className="relative flex flex-col items-center">
            <motion.div aria-hidden animate={{ rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: "linear" }} className="text-[#0b0614]">
              <Sparkle size={64} />
            </motion.div>
            <div className="mt-12 h-16" aria-live="polite">
              <AnimatePresence mode="wait">
                <motion.p key={step} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="font-display text-xl font-semibold tracking-tight sm:text-2xl">
                  {t.loading[step]}
                </motion.p>
              </AnimatePresence>
              {step === "history" && detail.total ? <p className="mt-1 text-sm text-white/60 tabular">{detail.txs} / {detail.total}</p> : null}
            </div>
            <div className="mt-4 flex w-48 gap-1.5" role="progressbar" aria-valuemin={0} aria-valuemax={STEPS.length} aria-valuenow={idx + 1}>
              {STEPS.map((s, i) => (
                <span key={s} className={`h-1 flex-1 rounded-full transition-colors duration-500 ${i <= idx ? "bg-white" : "bg-white/20"}`} />
              ))}
            </div>
            <p className="mt-6 text-xs text-white/60">{t.loadingNote}</p>
          </div>
        )}
      </main>
    </div>
  );
}
