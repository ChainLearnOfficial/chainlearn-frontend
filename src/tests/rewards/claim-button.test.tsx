import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ClaimButton } from "@/components/rewards/claim-button";
import type { RewardClaim } from "@/types/stellar";

function claimWithStatus(status: RewardClaim["status"]): RewardClaim {
  return {
    id: "claim-1",
    txHash: "tx-1",
    amount: "50",
    tokenCode: "LEARN",
    claimedAt: "2026-01-01T00:00:00Z",
    status,
  };
}

/** Click "Claim … LEARN", then confirm inside the dialog. */
async function confirmClaim(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Claim 50 LEARN/i }));
  await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
}

describe("ClaimButton", () => {
  const defaultProps = {
    claimableId: "claim-1",
    amount: "50",
    sourceTitle: "Intro to Stellar",
    onClaim: vi.fn().mockResolvedValue(claimWithStatus("confirmed")),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders claim button with amount", () => {
    render(<ClaimButton {...defaultProps} />);
    expect(
      screen.getByRole("button", { name: /Claim 50 LEARN/i })
    ).toBeInTheDocument();
  });

  it("shows loading state while claiming", async () => {
    const user = userEvent.setup();
    const slowClaim = vi.fn(
      () =>
        new Promise<RewardClaim>(() => {
          /* never resolves */
        })
    );
    render(<ClaimButton {...defaultProps} onClaim={slowClaim} />);
    await confirmClaim(user);
    expect(screen.getByText(/Claiming/i)).toBeInTheDocument();
    expect(screen.getByText("Submitting transaction...")).toBeInTheDocument();
  });

  it("shows Claimed! and disables after a confirmed claim", async () => {
    const user = userEvent.setup();
    render(<ClaimButton {...defaultProps} />);
    await confirmClaim(user);
    await waitFor(() =>
      expect(screen.getByText("Claimed!")).toBeInTheDocument()
    );
    await waitFor(() => expect(screen.getByRole("button")).toBeDisabled());
  });

  it("calls onClaim with the correct claimableId", async () => {
    const user = userEvent.setup();
    const onClaim = vi
      .fn()
      .mockResolvedValue(claimWithStatus("confirmed"));
    render(<ClaimButton {...defaultProps} onClaim={onClaim} />);
    await confirmClaim(user);
    await waitFor(() => expect(onClaim).toHaveBeenCalledWith("claim-1"));
  });

  it("locks to a Pending button when the claim resolves pending", async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockResolvedValue(claimWithStatus("pending"));
    render(<ClaimButton {...defaultProps} onClaim={onClaim} />);
    await confirmClaim(user);
    await waitFor(() =>
      expect(
        screen.getByText("Claim submitted and pending confirmation.")
      ).toBeInTheDocument()
    );
    await user.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.getByText("Pending")).toBeInTheDocument());
    expect(screen.getByRole("button")).toBeDisabled();
  });

  it("stays claimable after a failed claim so it can be retried", async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockResolvedValue(claimWithStatus("failed"));
    render(<ClaimButton {...defaultProps} onClaim={onClaim} />);
    await confirmClaim(user);
    await waitFor(() =>
      expect(
        screen.getByText("The claim failed on-chain. No tokens were sent.")
      ).toBeInTheDocument()
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.getByRole("button", { name: /Claim 50 LEARN/i })
    ).toBeInTheDocument();
  });

  it("stays claimable when onClaim rejects (transport error)", async () => {
    const user = userEvent.setup();
    const onClaim = vi.fn().mockRejectedValue(new Error("tx failed"));
    render(<ClaimButton {...defaultProps} onClaim={onClaim} />);
    await confirmClaim(user);
    await waitFor(() =>
      expect(screen.getByText("tx failed")).toBeInTheDocument()
    );
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(
      screen.getByRole("button", { name: /Claim 50 LEARN/i })
    ).toBeInTheDocument();
  });
});
