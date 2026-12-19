import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage your ChainLearn profile, wallet, and active sessions.",
};

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
