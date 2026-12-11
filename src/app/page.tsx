import { Landing } from "@/components/Landing";
import { WalletKit } from "@/components/WalletKit";

export default function Home() {
  return (
    <WalletKit>
      <Landing />
    </WalletKit>
  );
}
