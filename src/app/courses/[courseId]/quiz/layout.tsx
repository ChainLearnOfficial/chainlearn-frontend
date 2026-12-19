import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quiz",
  description: "Test your knowledge and earn verifiable on-chain credentials.",
};

export default function QuizLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
