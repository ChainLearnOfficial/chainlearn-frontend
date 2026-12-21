"use client";

import { Button } from "@/components/ui/button";
import { Clock, Gift, Loader2 } from "lucide-react";
import { useState } from "react";
import type { RewardClaim } from "@/types/stellar";
import { RewardClaimDialog, type ClaimOutcome } from "./reward-claim-dialog";

interface ClaimButtonProps {
  claimableId: string;
  amount: string;
  sourceTitle: string;
  /** Claims the reward and resolves with the API's RewardClaim result. */
  onClaim: (claimableId: string) => Promise<RewardClaim | null | undefined>;
  className?: string;
}

export function ClaimButton({
  claimableId,
  amount,
  sourceTitle,
  onClaim,
  className,
}: ClaimButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [claiming, setClaiming] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [pending, setPending] = useState(false);

  const handleConfirm = async (): Promise<ClaimOutcome | null> => {
    setClaiming(true);
    try {
      const claim = await onClaim(claimableId);
      // A missing result means the caller reported success some other way
      // (e.g. a toast); keep treating it as confirmed.
      if (!claim || claim.status === "confirmed") {
        setClaimed(true);
        return "confirmed";
      }
      if (claim.status === "pending") {
        // Accepted but not confirmed: don't lock the reward away, but don't
        // allow a second claim either.
        setPending(true);
        return "pending";
      }
      // failed — the claim button stays available for a retry.
      return "failed";
    } finally {
      setClaiming(false);
    }
  };

  if (claimed) {
    return (
      <Button variant="ghost" disabled className={className}>
        Claimed!
      </Button>
    );
  }

  if (pending) {
    return (
      <Button variant="ghost" disabled className={className}>
        <Clock className="h-4 w-4 mr-1" />
        Pending
      </Button>
    );
  }

  return (
    <>
      <Button
        onClick={() => setDialogOpen(true)}
        className={className}
        size="sm"
        disabled={claiming}
      >
        {claiming ? (
          <>
            <Loader2 className="h-4 w-4 mr-1 animate-spin" aria-hidden="true" />
            Claiming...
          </>
        ) : (
          <>
            <Gift className="h-4 w-4 mr-1" />
            Claim {amount} LEARN
          </>
        )}
      </Button>

      <RewardClaimDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        amount={amount}
        sourceTitle={sourceTitle}
        onConfirm={handleConfirm}
      />
    </>
  )
}
