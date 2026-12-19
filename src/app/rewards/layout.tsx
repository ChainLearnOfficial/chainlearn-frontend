import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rewards",
  description: "Track your LEARN token balances and claim pending rewards.",
};

export default function RewardsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
