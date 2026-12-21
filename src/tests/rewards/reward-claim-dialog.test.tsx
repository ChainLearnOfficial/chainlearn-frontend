import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RewardClaimDialog } from "@/components/rewards/reward-claim-dialog";

describe("RewardClaimDialog", () => {
  const baseProps = {
    open: true,
    onOpenChange: vi.fn(),
    amount: "100",
    sourceTitle: "Soroban Fundamentals",
    onConfirm: vi.fn().mockResolvedValue(undefined),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders idle state with reward details and Confirm/Cancel actions", () => {
    render(<RewardClaimDialog {...baseProps} />);
    expect(screen.getByText("Claim Reward")).toBeInTheDocument();
    expect(screen.getByText("100 LEARN")).toBeInTheDocument();
    expect(screen.getByText("Soroban Fundamentals")).toBeInTheDocument();
    expect(screen.getByText("~0.00001 XLM")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Confirm Claim/i })).toBeInTheDocument();
  });

  it("shows submitting state with disabled Cancel while onConfirm is pending", async () => {
    const user = userEvent.setup();
    let resolveClaim!: () => void;
    const onConfirm = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveClaim = resolve;
        })
    );
    render(<RewardClaimDialog {...baseProps} onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    expect(screen.getByText("Submitting transaction...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    resolveClaim();
    await waitFor(() => {
      expect(screen.getByText("Reward claimed successfully!")).toBeInTheDocument();
    });
  });

  it("shows success state and closes dialog when Done is clicked", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<RewardClaimDialog {...baseProps} onOpenChange={onOpenChange} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    await waitFor(() => {
      expect(screen.getByText("Reward claimed successfully!")).toBeInTheDocument();
    });
    expect(
      screen.getByText("+100 LEARN tokens have been sent to your wallet.")
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Done" }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows the pending state when onConfirm resolves pending", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockResolvedValue("pending");
    render(<RewardClaimDialog {...baseProps} onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    await waitFor(() => {
      expect(
        screen.getByText("Claim submitted and pending confirmation.")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByText(/appear in your balance once the transaction confirms/i)
    ).toBeInTheDocument();
    // A pending claim must not be reported as a success.
    expect(
      screen.queryByText("Reward claimed successfully!")
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
  });

  it("shows an error state with a retry action when onConfirm resolves failed", async () => {
    const user = userEvent.setup();
    const onConfirm = vi
      .fn()
      .mockResolvedValueOnce("failed")
      .mockResolvedValueOnce("confirmed");
    render(<RewardClaimDialog {...baseProps} onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    await waitFor(() => {
      expect(
        screen.getByText("The claim failed on-chain. No tokens were sent.")
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole("button", { name: /Retry Claim/i })
    ).toBeInTheDocument();
    // Retrying from the dialog performs the claim again and can succeed.
    await user.click(screen.getByRole("button", { name: /Retry Claim/i }));
    await waitFor(() => {
      expect(screen.getByText("Reward claimed successfully!")).toBeInTheDocument();
    });
    expect(onConfirm).toHaveBeenCalledTimes(2);
  });

  it("shows error message when onConfirm rejects with an Error", async () => {
    const user = userEvent.setup();
    const onConfirm = vi
      .fn()
      .mockRejectedValueOnce(new Error("Insufficient XLM for fee"));
    render(<RewardClaimDialog {...baseProps} onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    await waitFor(() => {
      expect(screen.getByText("Insufficient XLM for fee")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Retry Claim/i })
    ).toBeInTheDocument();
    // Closing resets the dialog state.
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(baseProps.onOpenChange).toHaveBeenCalledWith(false);
  });

  it("shows fallback error message when onConfirm rejects with a non-Error value", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn().mockRejectedValueOnce("unknown failure");
    render(<RewardClaimDialog {...baseProps} onConfirm={onConfirm} />);
    await user.click(screen.getByRole("button", { name: /Confirm Claim/i }));
    await waitFor(() => {
      expect(screen.getByText("Claim failed. Please try again.")).toBeInTheDocument();
    });
  });
});
