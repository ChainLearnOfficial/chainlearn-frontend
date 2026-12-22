"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Gift, Loader2, CheckCircle, XCircle, Clock } from "lucide-react";

/**
 * Outcome of a claim attempt as reported by the API (#685).
 *
 * - "confirmed": tokens are on their way, the button may lock.
 * - "pending": transaction accepted but not yet confirmed on-chain.
 * - "failed": the claim did not go through and can be retried.
 */
export type ClaimOutcome = "confirmed" | "pending" | "failed";

interface RewardClaimDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  amount: string;
  sourceTitle: string;
  /**
   * Performs the claim. Resolves with the claim's outcome, or with
   * null/undefined when the caller already handled the result (kept for
   * backwards compatibility and treated as confirmed). Transport failures
   * reject, as before.
   */
  onConfirm: () => Promise<ClaimOutcome | null | undefined>;
}

type ClaimStatus = "idle" | "submitting" | "success" | "pending" | "error";

export function RewardClaimDialog({
  open,
  onOpenChange,
  amount,
  sourceTitle,
  onConfirm,
}: RewardClaimDialogProps) {
  const [status, setStatus] = useState<ClaimStatus>("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const handleConfirm = async () => {
    setStatus("submitting");
    setErrorMessage("");
    try {
      const outcome = await onConfirm();
      if (outcome === "pending") {
        setStatus("pending");
      } else if (outcome === "failed") {
        // The API accepted the request but the claim itself failed; offer a
        // retry from this same dialog (#685).
        setErrorMessage(
          "The claim failed on-chain. No tokens were sent. You can retry the claim."
        );
        setStatus("error");
      } else {
        setStatus("success");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Claim failed. Please try again."
      );
      setStatus("error");
    }
  };

  const handleClose = () => {
    setStatus("idle");
    setErrorMessage("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Claim Reward</DialogTitle>
          <DialogDescription>
            Confirm you want to claim this reward. This will initiate an
            on-chain transaction.
          </DialogDescription>
        </DialogHeader>

        {status === "idle" && (
          <div className="space-y-4 py-2">
            <div className="rounded-lg bg-gray-50 p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Reward</span>
                <span className="font-medium text-gray-900">
                  {amount} LEARN
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Source</span>
                <span className="text-gray-700">{sourceTitle}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500">Network fee</span>
                <span className="text-gray-700">~0.00001 XLM</span>
              </div>
            </div>
            <p className="text-xs text-gray-500">
              This transaction is irreversible. Please verify the details above
              before confirming.
            </p>
          </div>
        )}

        {status === "submitting" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
            <p className="text-sm text-gray-600">Submitting transaction...</p>
          </div>
        )}

        {status === "success" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <CheckCircle className="h-10 w-10 text-green-500" />
            <p className="text-sm font-medium text-green-700">
              Reward claimed successfully!
            </p>
            <p className="text-xs text-gray-500">
              +{amount} LEARN tokens have been sent to your wallet.
            </p>
          </div>
        )}

        {status === "pending" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <Clock className="h-10 w-10 text-secondary-500" />
            <p className="text-sm font-medium text-gray-900">
              Claim submitted and pending confirmation.
            </p>
            <p className="text-xs text-gray-500">
              The {amount} LEARN reward will appear in your balance once the
              transaction confirms on-chain. You can close this dialog.
            </p>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-3 py-6">
            <XCircle className="h-10 w-10 text-red-500" />
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
          </div>
        )}

        <DialogFooter>
          {status === "idle" && (
            <>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <Button onClick={handleConfirm}>
                <Gift className="h-4 w-4 mr-1" />
                Confirm Claim
              </Button>
            </>
          )}
          {status === "submitting" && (
            <DialogClose asChild>
              <Button variant="outline" disabled>
                Cancel
              </Button>
            </DialogClose>
          )}
          {status === "pending" && (
            <DialogClose asChild>
              <Button onClick={handleClose}>Done</Button>
            </DialogClose>
          )}
          {status === "success" && (
            <DialogClose asChild>
              <Button onClick={handleClose}>Done</Button>
            </DialogClose>
          )}
          {status === "error" && (
            <>
              <DialogClose asChild>
                <Button variant="outline" onClick={handleClose}>
                  Close
                </Button>
              </DialogClose>
              {/* Retry the claim from the same dialog (#685). */}
              <Button onClick={() => void handleConfirm()}>
                <Gift className="h-4 w-4 mr-1" />
                Retry Claim
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
