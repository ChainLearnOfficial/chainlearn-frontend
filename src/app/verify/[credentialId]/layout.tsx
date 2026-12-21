import type { Metadata } from "next";
import { verifyCredential } from "@/lib/api/credentials";

interface PageProps {
  params: { credentialId: string };
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { credentialId } = params;

  try {
    const result = await verifyCredential(credentialId);
    const courseTitle = result.credential?.metadata?.courseTitle;
    if (!courseTitle) {
      throw new Error("Credential metadata unavailable");
    }
    const title = `Verify - ${courseTitle}`;
    const description = `On-chain verification of ${courseTitle} credential on ChainLearn.`;

    return {
      title,
      description,
      openGraph: {
        title: `Verify ${courseTitle} | ChainLearn`,
        description,
        type: "article",
      },
      twitter: {
        card: "summary_large_image",
        title: `Verify ${courseTitle} | ChainLearn`,
        description,
      },
    };
  } catch {
    return {
      title: "Verify Credential",
      description: "Verify an on-chain credential on ChainLearn.",
      openGraph: {
        title: "Verify Credential | ChainLearn",
        description: "Verify an on-chain credential on ChainLearn.",
        type: "article",
      },
      twitter: {
        card: "summary_large_image",
        title: "Verify Credential | ChainLearn",
        description: "Verify an on-chain credential on ChainLearn.",
      },
    };
  }
}

export default async function VerifyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
