import { renderHook, waitFor, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { useRewards } from "./use-rewards";
import { useAuthStore } from "@/store/auth-store";
import * as api from "@/lib/api/rewards";
import type { PaginatedResponse } from "@/types/api";
import type { RewardClaim } from "@/types/stellar";

vi.mock("@/lib/api/rewards", () => ({
  getTokenBalances: vi.fn(),
  getRewardHistory: vi.fn(),
  claimReward: vi.fn(),
  getClaimables: vi.fn(),
}));

vi.mock("@/lib/api/client", () => ({
  isAbortError: (err: Error) => err?.name === "AbortError",
}));

const claim: RewardClaim = {
  id: "reward-1",
  amount: "10",
  tokenCode: "LEARN",
  txHash: "mock-tx",
  claimedAt: "2026-12-20T19:00:00Z",
  status: "confirmed",
};

function history(...data: RewardClaim[]): PaginatedResponse<RewardClaim> {
  return { data, total: data.length, page: 1, pageSize: 20, hasMore: false };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

describe("useRewards", () => {
  let session = 0;
  const authenticate = () =>
    useAuthStore.setState({ jwt: "test-" + ++session });

  beforeEach(() => {
    vi.resetAllMocks();
    useAuthStore.setState({ jwt: null });
    vi.mocked(api.getTokenBalances).mockResolvedValue([]);
    vi.mocked(api.getRewardHistory).mockResolvedValue(history());
    vi.mocked(api.getClaimables).mockResolvedValue([
      { id: "claim-1", amount: "10", source: "course", sourceTitle: "Lesson" },
    ]);
    vi.mocked(api.claimReward).mockResolvedValue(claim);
  });

  it("initializes with empty data when not authenticated", () => {
    const { result } = renderHook(() => useRewards());
    expect(result.current.balances).toEqual([]);
    expect(result.current.history.data).toEqual([]);
    expect(result.current.claimables).toEqual([]);
    expect(result.current.loading).toBe(false);
  });

  it("fetches rewards when authenticated", async () => {
    authenticate();
    const { result } = renderHook(() => useRewards());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.claimables[0]?.id).toBe("claim-1");
  });

  it("shows the claim before a stale in-flight response or slow refresh resolves", async () => {
    authenticate();
    const { result } = renderHook(() => useRewards());
    await waitFor(() => expect(result.current.loading).toBe(false));

    const old = deferred<PaginatedResponse<RewardClaim>>();
    const refreshed = deferred<PaginatedResponse<RewardClaim>>();
    vi.mocked(api.getRewardHistory)
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(refreshed.promise);
    let oldRequest!: Promise<void>;
    let claimRequest!: Promise<RewardClaim>;
    act(() => {
      oldRequest = result.current.refetch({ page: 1 });
      claimRequest = result.current.claim("claim-1");
    });
    await waitFor(() => expect(result.current.history.data).toEqual([claim]));
    expect(result.current.claimables).toEqual([]);
    await act(async () => {
      old.resolve(history());
      await oldRequest;
    });
    expect(result.current.history.data).toEqual([claim]);
    await act(async () => {
      refreshed.resolve(history());
      await claimRequest;
    });
    expect(result.current.history.data).toEqual([claim]);
    expect(result.current.claimables).toEqual([]);

    await act(async () => result.current.refetch());
    expect(result.current.history.data).toEqual([claim]);
    expect(result.current.history.total).toBe(1);

    vi.mocked(api.getRewardHistory).mockResolvedValue(history(claim));
    await act(async () => result.current.refetch({ page: 1 }));
    expect(result.current.history.data).toEqual([claim]);
    expect(result.current.history.total).toBe(1);
  });

  it("does not report a confirmed claim as failed when its refresh fails", async () => {
    authenticate();
    const { result } = renderHook(() => useRewards());
    await waitFor(() => expect(result.current.loading).toBe(false));
    vi.mocked(api.getRewardHistory).mockRejectedValueOnce(
      new Error("Refresh failed")
    );

    await act(async () => {
      await expect(result.current.claim("claim-1")).resolves.toEqual(claim);
    });
    expect(result.current.history.data).toEqual([claim]);
    expect(result.current.error).toBe("Refresh failed");
  });

  it("handles claim reward errors", async () => {
    authenticate();
    vi.mocked(api.claimReward).mockRejectedValue(new Error("Claim failed"));
    const { result } = renderHook(() => useRewards());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await expect(result.current.claim("claim-1")).rejects.toThrow(
        "Claim failed"
      );
    });
    expect(result.current.history.data).toEqual([]);
    expect(result.current.error).toBe("Claim failed");
  });

  it("sets claiming state while the claim is pending", async () => {
    authenticate();
    const pending = deferred<RewardClaim>();
    vi.mocked(api.claimReward).mockReturnValue(pending.promise);
    const { result } = renderHook(() => useRewards());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let request!: Promise<RewardClaim>;
    act(() => {
      request = result.current.claim("claim-1");
    });
    expect(result.current.claiming).toBe(true);

    await act(async () => {
      pending.resolve(claim);
      await request;
    });
    expect(result.current.claiming).toBe(false);
  });
});
