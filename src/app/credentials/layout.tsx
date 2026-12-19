import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "My Credentials",
  description: "View and share your verifiable on-chain ChainLearn credentials.",
};

export default function CredentialsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
