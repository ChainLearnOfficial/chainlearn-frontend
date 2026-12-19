import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Connect Wallet",
  description: "Connect your Stellar wallet to sign in to ChainLearn.",
};

export default function ConnectLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
