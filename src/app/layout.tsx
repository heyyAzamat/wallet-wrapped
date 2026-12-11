import type { Metadata, Viewport } from "next";
import { Inter, Inter_Tight } from "next/font/google";
import { SettingsProvider } from "@/components/Settings";
import "./globals.css";

const inter = Inter({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-inter", display: "swap" });
const tight = Inter_Tight({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-tight", display: "swap" });

const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "Wallet Wrapped — your Solana week as a story",
  description: "Paste a Solana wallet and see your week: what you own, what moved and why, in plain words and your own currency. Data provided by CoinGecko.",
  openGraph: { title: "Wallet Wrapped", description: "Your Solana wallet's week, as a short story.", images: ["/api/og/home"] },
  twitter: { card: "summary_large_image", images: ["/api/og/home"] },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#08070c" },
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${tight.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh font-sans">
        <SettingsProvider>{children}</SettingsProvider>
      </body>
    </html>
  );
}
