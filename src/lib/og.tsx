/* Share-card images (1200×630) rendered with next/og (Satori: flexbox only). */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { WrappedReport } from "./report";
import { getDict } from "@/i18n/dict";
import { dateRange, money, pct, type Fiat, type Lang } from "@/i18n/format";

let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 600; style: "normal" }[]> | null = null;
export function ogFonts() {
  return (fonts ??= Promise.all([400, 600].map(async (w) => ({ name: "Inter Tight", data: await readFile(join(process.cwd(), `assets/fonts/InterTight-${w}.ttf`)), weight: w as 400 | 600, style: "normal" as const }))));
}

const C = { violet: "#5b3df5", lime: "#d7ff3a", coral: "#ff6a55", ink: "#0b0a10" };
const G = {
  violet: "radial-gradient(circle at 75% 10%, #9a88ff 0%, #5b3df5 45%, #2a1690 100%)",
  ink: "radial-gradient(circle at 85% 0%, #2b2540 0%, #0b0a10 60%)",
  lime: "radial-gradient(circle at 20% 0%, #f0ff9e 0%, #d7ff3a 55%, #b8e61c 100%)",
  white: "linear-gradient(180deg, #ffffff 0%, #f1effa 100%)",
  coral: "radial-gradient(circle at 20% 0%, #ffb2a6 0%, #ff6a55 55%, #e2432f 100%)",
};

export const CARD_COLORS = (r: WrappedReport) => [
  [G.violet, "#fff"],
  [r.totals.resultUsd >= 0 ? G.lime : G.coral, C.ink],
  [G.white, C.ink],
  [G.ink, "#fff"],
  [G.violet, "#fff"],
  [G.white, C.ink],
  [G.lime, C.ink],
];

function Frame({ bg, fg, eyebrow, children, footer }: { bg: string; fg: string; eyebrow: string; children: React.ReactNode; footer: string }) {
  return (
    <div style={{ width: 1200, height: 630, display: "flex", flexDirection: "column", backgroundImage: bg, color: fg, padding: "56px 64px", fontFamily: "Inter Tight", position: "relative", overflow: "hidden" }}>
      <svg width="70" height="70" viewBox="0 0 24 24" style={{ position: "absolute", right: 70, top: 120, opacity: 0.25 }}>
        <path fill={fg} d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" />
      </svg>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 24, opacity: 0.85 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 36, height: 36, borderRadius: 999, background: fg === "#fff" ? "#fff" : C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <svg width="18" height="18" viewBox="0 0 24 24"><path fill={fg === "#fff" ? C.violet : C.lime} d="M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z" /></svg>
          </div>
          <span style={{ fontWeight: 600 }}>Wallet Wrapped</span>
        </div>
        <span>{eyebrow}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 20, opacity: 0.8 }}>
        <span>{footer}</span>
        <span>Data provided by CoinGecko</span>
      </div>
    </div>
  );
}

export function renderCard(r: WrappedReport, card: number, fiat: Fiat, lang: Lang) {
  const t = getDict(lang);
  const m = (usd: number, o?: { sign?: boolean }) => money(usd, fiat, lang, o);
  const [bg, fg] = CARD_COLORS(r)[card] ?? CARD_COLORS(r)[1];
  const range = dateRange(r.t0, r.t1, lang);
  const short = `${r.address.slice(0, 4)}…${r.address.slice(-4)}`;
  const footer = `${short} · ${range}`;
  const big = (s: string) => <div style={{ fontSize: s.length > 13 ? 96 : 120, fontWeight: 600, lineHeight: 1, letterSpacing: -5, display: "flex" }}>{s}</div>;
  const tok = (mint: string | null) => r.tokens.find((x) => x.mint === mint);

  switch (card) {
    case 0:
      return (
        <Frame bg={bg} fg={fg} eyebrow={t.card1Title} footer={footer}>
          <div style={{ fontSize: 36, display: "flex" }}>{t.worthNow}</div>
          {big(m(r.totals.endUsd))}
          <div style={{ fontSize: 30, marginTop: 18, display: "flex" }}>{t.trades(r.activity.swaps)}</div>
        </Frame>
      );
    case 2: {
      const top = r.tokens.filter((x) => x.valueUsd >= 0.01).sort((a, b) => b.valueUsd - a.valueUsd).slice(0, 4);
      const max = top[0]?.valueUsd || 1;
      return (
        <Frame bg={bg} fg={fg} eyebrow={t.own} footer={footer}>
          <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
            {top.map((x) => (
              <div key={x.mint} style={{ display: "flex", alignItems: "center", gap: 24, fontSize: 34 }}>
                <span style={{ width: 200, fontWeight: 600, display: "flex" }}>{x.symbol.slice(0, 9)}</span>
                <div style={{ flex: 1, height: 26, borderRadius: 13, background: "rgba(0,0,0,0.1)", display: "flex" }}>
                  <div style={{ width: `${Math.max(3, (x.valueUsd / max) * 100)}%`, height: 26, borderRadius: 13, backgroundImage: "linear-gradient(90deg, #5b3df5, #8e7bff)", display: "flex" }} />
                </div>
                <span style={{ width: 260, textAlign: "right", justifyContent: "flex-end", display: "flex" }}>{m(x.valueUsd)}</span>
              </div>
            ))}
          </div>
        </Frame>
      );
    }
    case 3: {
      const best = tok(r.best), worst = tok(r.worst);
      const line = (x: NonNullable<typeof best>, label: string) => (
        <div style={{ display: "flex", flexDirection: "column", flex: 1, background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 36, padding: 32 }}>
          <span style={{ fontSize: 24, opacity: 0.75, display: "flex" }}>{label}</span>
          <span style={{ fontSize: 64, fontWeight: 600, marginTop: 8, display: "flex" }}>{`${x.symbol.slice(0, 8)} ${pct(x.priceChangePct, lang, { sign: true })}`}</span>
          <span style={{ fontSize: 24, marginTop: 14, lineHeight: 1.3, display: "flex" }}>{t.reason(x.reasons[0], x.symbol)}</span>
        </div>
      );
      return (
        <Frame bg={bg} fg={fg} eyebrow={`${t.best} / ${t.worst}`} footer={footer}>
          {best ? (
            <div style={{ display: "flex", gap: 24 }}>
              {line(best, (best.priceChangePct ?? 0) >= 0 ? t.best : t.heldUp)}
              {worst ? line(worst, (worst.priceChangePct ?? 0) < 0 ? t.worst : t.fellLeast) : null}
            </div>
          ) : (
            <div style={{ fontSize: 48, display: "flex" }}>{t.noMovers}</div>
          )}
        </Frame>
      );
    }
    case 4:
      return (
        <Frame bg={bg} fg={fg} eyebrow={t.whyTitle} footer={footer}>
          <div style={{ display: "flex", gap: 80 }}>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 28, opacity: 0.8 }}>Solana</span>
              <span style={{ fontSize: 110, fontWeight: 600 }}>{pct(r.market.sol7d, lang, { sign: true })}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: 28, opacity: 0.8 }}>Bitcoin</span>
              <span style={{ fontSize: 110, fontWeight: 600 }}>{pct(r.market.btc7d, lang, { sign: true })}</span>
            </div>
          </div>
          {r.followedSolPct !== null && <div style={{ fontSize: 32, marginTop: 24, display: "flex" }}>{t.followsSol(r.followedSolPct)}</div>}
        </Frame>
      );
    case 5: {
      const segs = [
        [t.riskStable, r.risk.stablePct, C.lime],
        [t.riskSol, r.risk.solPct, C.violet],
        [t.riskBig, r.risk.otherPct, "rgba(18,16,22,0.6)"],
        [t.riskSmall, r.risk.longTailPct, C.coral],
      ] as const;
      return (
        <Frame bg={bg} fg={fg} eyebrow={t.riskTitle} footer={footer}>
          <div style={{ display: "flex", height: 90, borderRadius: 26, overflow: "hidden", background: "rgba(0,0,0,0.1)" }}>
            {segs.map(([l, v, c]) => (v > 0.3 ? <div key={l} style={{ width: `${v}%`, background: c, display: "flex" }} /> : null))}
          </div>
          <div style={{ display: "flex", gap: 36, marginTop: 28, fontSize: 26, flexWrap: "wrap" }}>
            {segs.map(([l, v, c]) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div style={{ width: 22, height: 22, borderRadius: 6, background: c, border: "2px solid rgba(0,0,0,0.2)", display: "flex" }} />
                <span>{`${l} ${pct(v, lang, { digits: 0 })}`}</span>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 40, fontWeight: 600, marginTop: 40, display: "flex" }}>{r.risk.longTailPct >= 0.5 ? t.riskLine(r.risk.longTailPct) : t.riskNone}</div>
        </Frame>
      );
    }
    case 6:
      return (
        <Frame bg={bg} fg={fg} eyebrow={t.takeawayTitle} footer={footer}>
          <div style={{ fontSize: 62, fontWeight: 600, lineHeight: 1.12, display: "flex" }}>{t.takeaway(r.takeaway)}</div>
        </Frame>
      );
    case 1:
    default: {
      const x = r.totals.resultUsd;
      return (
        <Frame bg={bg} fg={fg} eyebrow={range} footer={short}>
          <div style={{ fontSize: 40, display: "flex" }}>{x >= 0 ? t.grew : t.shrank}</div>
          {big(m(Math.abs(x)))}
          <div style={{ fontSize: 32, marginTop: 18, display: "flex" }}>{t.forWeek(r.totals.returnPct)}</div>
        </Frame>
      );
    }
  }
}

export function homeCard() {
  return (
    <Frame bg={G.violet} fg="#fff" eyebrow="Solana" footer="Paste a wallet → get your week">
      <div style={{ fontSize: 84, fontWeight: 600, lineHeight: 1.05, letterSpacing: -2, display: "flex" }}>Your wallet’s week, as a story.</div>
      <div style={{ fontSize: 30, marginTop: 24, display: "flex" }}>What you own · what moved and why · in your own currency</div>
    </Frame>
  );
}

const SPARK = "M12 0c.6 6.2 5.8 11.4 12 12-6.2.6-11.4 5.8-12 12-.6-6.2-5.8-11.4-12-12C6.2 11.4 11.4 6.2 12 0z";

/** Square (1080×1080) summary used as the Blink icon. */
export function renderSquare(r: WrappedReport | null, fiat: Fiat, lang: Lang) {
  const t = getDict(lang);
  const shell = (bg: string, fg: string, children: React.ReactNode, footer: string) => (
    <div style={{ width: 1080, height: 1080, display: "flex", flexDirection: "column", backgroundImage: bg, color: fg, padding: 72, fontFamily: "Inter Tight", position: "relative", overflow: "hidden" }}>
      <svg width="120" height="120" viewBox="0 0 24 24" style={{ position: "absolute", right: 80, top: 170, opacity: 0.22 }}><path fill={fg} d={SPARK} /></svg>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 600 }}>
        <div style={{ width: 52, height: 52, borderRadius: 999, background: fg === "#fff" ? "#fff" : C.ink, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <svg width="26" height="26" viewBox="0 0 24 24"><path fill={fg === "#fff" ? C.violet : C.lime} d={SPARK} /></svg>
        </div>
        Wallet Wrapped
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>{children}</div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, opacity: 0.8 }}>
        <span>{footer}</span>
        <span>Data provided by CoinGecko</span>
      </div>
    </div>
  );
  if (!r) {
    return shell(
      G.violet,
      "#fff",
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ fontSize: 104, fontWeight: 600, lineHeight: 1.0, letterSpacing: -5, display: "flex", flexWrap: "wrap" }}>{t.tagline}</div>
      </div>,
      "wallet-wrapped",
    );
  }
  const x = r.totals.resultUsd;
  const up = x >= 0;
  const amount = money(Math.abs(x), fiat, lang);
  const best = r.tokens.find((k) => k.mint === r.best);
  const worst = r.tokens.find((k) => k.mint === r.worst);
  const row = (label: string, tk: typeof best) =>
    tk ? (
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 28px", borderRadius: 28, background: "rgba(11,10,16,0.08)", fontSize: 34 }}>
        <span style={{ opacity: 0.75 }}>{label}</span>
        <span style={{ fontWeight: 600 }}>{`${tk.symbol} ${pct(tk.priceChangePct, lang, { sign: true })}`}</span>
      </div>
    ) : null;
  return shell(
    up ? G.lime : G.coral,
    C.ink,
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ fontSize: 46, display: "flex" }}>{up ? t.grew : t.shrank}</div>
      <div style={{ fontSize: amount.length > 11 ? 150 : 190, fontWeight: 600, lineHeight: 1, letterSpacing: -8, display: "flex", marginTop: 8 }}>{amount}</div>
      <div style={{ fontSize: 38, marginTop: 20, display: "flex" }}>{t.forWeek(r.totals.returnPct)}</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 56 }}>
        {row(best && (best.priceChangePct ?? 0) < 0 ? t.heldUp : t.best, best)}
        {best && worst && best.mint !== worst.mint ? row((worst.priceChangePct ?? 0) < 0 ? t.worst : t.fellLeast, worst) : null}
      </div>
    </div>,
    `${r.address.slice(0, 4)}…${r.address.slice(-4)} · ${dateRange(r.t0, r.t1, lang)}`,
  );
}
