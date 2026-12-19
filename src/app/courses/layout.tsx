import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Course Catalog",
  description: "Browse Stellar and Soroban smart contract courses on ChainLearn.",
};

export default function CoursesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
