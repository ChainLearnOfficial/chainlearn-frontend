import { createOgImage, OG_SIZE } from "@/lib/utils/og-image";
import { verifyCredential } from "@/lib/api/credentials";

export const alt = "ChainLearn credential verification";
export const size = OG_SIZE;
export const contentType = "image/png";

interface ImageProps {
  params: { credentialId: string };
}

export default async function Image({ params }: ImageProps) {
  const { credentialId } = params;
  let title = "Verify Credential";
  let description =
    "Verify an on-chain credential issued through ChainLearn on Stellar.";

  try {
    const result = await verifyCredential(credentialId);
    const courseTitle = result.credential?.metadata?.courseTitle;
    if (courseTitle) {
      title = `Verify ${courseTitle}`;
      description = `On-chain verification of ${courseTitle} credential on ChainLearn.`;
    }
  } catch {
    // Fall back to generic verify copy when lookup fails.
  }

  return createOgImage({
    eyebrow: "ChainLearn · Verify",
    title,
    description,
  });
}
