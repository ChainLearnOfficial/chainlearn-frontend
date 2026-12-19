import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Set Up Your Profile",
  description: "Complete your ChainLearn learner profile.",
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
