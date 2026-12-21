import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  getTokenBalances,
  getRewardHistory,
  claimReward,
  getClaimables,
} from "./rewards";
import type { PaginatedResponse } from "@/types/api";
import type { RewardClaim, TokenBalance } from "@/types/stellar";

vi.mock("./client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  requireApiData: vi.fn((data: unknown) => {
    if (data === null) {
      throw new Error("The API returned an empty response body.");
    }
    return data;
  }),
}));

vi.mock("./auth", () => ({
  getValidToken: vi.fn(),
}));

import { apiClient, requireApiData } from "./client";
import { getValidToken } from "./auth";

const mockGet = vi.mocked(apiClient.get);
const mockPost = vi.mocked(apiClient.post);
const mockRequireApiData = vi.mocked(requireApiData);
const mockGetValidToken = vi.mocked(getValidToken);

beforeEach(() => {
  vi.clearAllMocks();
  mockGetValidToken.mockResolvedValue("valid-jwt");
});

describe("rewards API", () => {
  describe("getTokenBalances", () => {
    it("fetches token balances using the valid token and signal", async () => {
      const balances: TokenBalance[] = [
        { tokenCode: "LEARN", balance: "100", decimals: 7 },
      ];
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: balances, success: true });

      const result = await getTokenBalances("fallback-jwt", signal);

      expect(result).toEqual(balances);
      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/balances",
        "valid-jwt",
        signal
      );
      expect(mockRequireApiData).toHaveBeenCalledWith(balances);
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockGet.mockResolvedValue({ data: [], success: true });

      await getTokenBalances("fallback-jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/balances",
        "fallback-jwt",
        undefined
      );
    });

    it("throws on empty response data", async () => {
      mockGet.mockResolvedValue({ data: null, success: true });
      await expect(getTokenBalances("jwt")).rejects.toThrow(
        "The API returned an empty response body."
      );
    });

    it("throws on API error", async () => {
      mockGet.mockRejectedValue(new Error("unauthorized"));
      await expect(getTokenBalances("bad")).rejects.toThrow("unauthorized");
    });
  });

  describe("getRewardHistory", () => {
    const paginatedHistory: PaginatedResponse<RewardClaim> = {
      items: [
        {
          id: "1",
          txHash: "abc",
          amount: "10",
          tokenCode: "LEARN",
          claimedAt: "2026-01-01T00:00:00.000Z",
          status: "confirmed",
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
      hasMore: false,
    };

    it("fetches history without query string when params are undefined", async () => {
      mockGet.mockResolvedValue({ data: paginatedHistory, success: true });

      const result = await getRewardHistory(undefined, "fallback-jwt");

      expect(result).toEqual(paginatedHistory);
      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/history",
        "valid-jwt",
        undefined
      );
    });

    it("passes pagination and filter parameters in query string", async () => {
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: paginatedHistory, success: true });

      await getRewardHistory(
        {
          page: 2,
          pageSize: 10,
          startDate: "2026-01-01T00:00:00.000Z",
          endDate: "2026-01-31T23:59:59.000Z",
          sortOrder: "asc",
        },
        "fallback-jwt",
        signal
      );

      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/history?page=2&pageSize=10&startDate=2026-01-01T00%3A00%3A00.000Z&endDate=2026-01-31T23%3A59%3A59.000Z&sortOrder=asc",
        "valid-jwt",
        signal
      );
    });

    it("omits empty query string when params object is empty", async () => {
      mockGet.mockResolvedValue({ data: paginatedHistory, success: true });

      await getRewardHistory({}, "fallback-jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/history",
        "valid-jwt",
        undefined
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockGet.mockResolvedValue({ data: paginatedHistory, success: true });

      await getRewardHistory({ page: 1 }, "fallback-jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/history?page=1",
        "fallback-jwt",
        undefined
      );
    });

    it("throws on API error", async () => {
      mockGet.mockRejectedValue(new Error("unauthorized"));
      await expect(getRewardHistory({ page: 1 }, "bad")).rejects.toThrow(
        "unauthorized"
      );
    });
  });

  describe("claimReward", () => {
    it("claims a reward and returns claim record", async () => {
      const claim: RewardClaim = {
        id: "1",
        txHash: "abc",
        amount: "10",
        tokenCode: "LEARN",
        claimedAt: "2026-01-01T00:00:00.000Z",
        status: "pending",
      };
      const signal = new AbortController().signal;
      mockPost.mockResolvedValue({ data: claim, success: true });

      const result = await claimReward("claimable-1", "fallback-jwt", signal);

      expect(result).toEqual(claim);
      expect(mockPost).toHaveBeenCalledWith(
        "/rewards/claim",
        { claimableId: "claimable-1" },
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockPost.mockResolvedValue({
        data: {
          id: "1",
          txHash: "abc",
          amount: "10",
          tokenCode: "LEARN",
          claimedAt: "2026-01-01T00:00:00.000Z",
          status: "pending",
        },
        success: true,
      });

      await claimReward("claimable-1", "fallback-jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/rewards/claim",
        { claimableId: "claimable-1" },
        "fallback-jwt",
        undefined
      );
    });

    it("throws on invalid claimable", async () => {
      mockPost.mockRejectedValue(new Error("not found"));
      await expect(claimReward("bad", "jwt")).rejects.toThrow("not found");
    });
  });

  describe("getClaimables", () => {
    it("fetches pending claimable rewards", async () => {
      const claimables = [
        { id: "1", amount: "50", source: "quiz", sourceTitle: "Intro Quiz" },
      ];
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: claimables, success: true });

      const result = await getClaimables("fallback-jwt", signal);

      expect(result).toEqual(claimables);
      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/claimables",
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockGet.mockResolvedValue({ data: [], success: true });

      await getClaimables("fallback-jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/rewards/claimables",
        "fallback-jwt",
        undefined
      );
    });

    it("throws on API error", async () => {
      mockGet.mockRejectedValue(new Error("unauthorized"));
      await expect(getClaimables("bad")).rejects.toThrow("unauthorized");
    });
  });
});
