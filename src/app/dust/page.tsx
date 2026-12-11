import { Suspense } from "react";
import type { Metadata } from "next";
import { WalletKit } from "@/components/WalletKit";
import { DustPage } from "@/components/DustPage";

export const metadata: Metadata = { title: "Clean up leftovers · Wallet Wrapped" };

export default function Page() {
  return (
    <WalletKit>
      <Suspense>
        <DustPage />
      </Suspense>
    </WalletKit>
  );
}
