import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { StoryLoader } from "@/components/StoryLoader";

/** Each wallet page is personal and dynamic; render on request. */
export const instant = false;

const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

type Props = { params: Promise<{ address: string }>; searchParams: Promise<{ card?: string; cur?: string; lang?: string }> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { address } = await params;
  const sp = await searchParams;
  const q = new URLSearchParams({ card: sp.card ?? "1", cur: sp.cur ?? "usd", lang: sp.lang ?? "en" });
  const img = `/api/og/${address}?${q}`;
  const short = `${address.slice(0, 4)}…${address.slice(-4)}`;
  return {
    title: `Wallet Wrapped · ${short}`,
    description: "This wallet's week on Solana, in plain words. Data provided by CoinGecko.",
    openGraph: { title: `Wallet Wrapped · ${short}`, images: [{ url: img, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [img] },
    robots: { index: false },
  };
}

export default async function WalletPage({ params, searchParams }: Props) {
  const { address } = await params;
  if (!B58.test(address)) notFound();
  const sp = await searchParams;
  return <StoryLoader address={address} startCard={Math.max(0, Math.min(6, Number(sp.card ?? 0) || 0))} />;
}
