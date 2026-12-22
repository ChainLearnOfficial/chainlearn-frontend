import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getChallenge,
  getProfile,
  getSessions,
  getValidToken,
  refreshToken,
  revokeSession,
  updateProfile,
  verifySignature,
} from "./auth";
import { apiClient } from "./client";
import { useAuthStore } from "@/store/auth-store";
import { getTokenExpiry, isTokenExpired } from "@/lib/utils/jwt";

vi.mock("./client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  requireApiData: <T>(data: T | null | undefined): T => {
    if (data == null) {
      throw new Error("The API returned an empty response body.");
    }
    return data;
  },
}));

const mockStoreState = {
  jwt: null as string | null,
  refreshToken: null as string | null,
  tokenExpiresAt: null as number | null,
  applyRefreshedTokens: vi.fn(),
  disconnect: vi.fn(),
  setError: vi.fn(),
};

vi.mock("@/store/auth-store", () => ({
  useAuthStore: {
    getState: vi.fn(() => mockStoreState),
  },
}));

vi.mock("@/lib/utils/jwt", () => ({
  getTokenExpiry: vi.fn(),
  isTokenExpired: vi.fn(),
}));

describe("API auth module", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreState.jwt = null;
    mockStoreState.refreshToken = null;
    mockStoreState.tokenExpiresAt = null;
    vi.mocked(useAuthStore.getState).mockReturnValue(mockStoreState as never);
    vi.mocked(getTokenExpiry).mockReturnValue(null);
    vi.mocked(isTokenExpired).mockReturnValue(false);
  });

  describe("getChallenge and verifySignature", () => {
    it("requests a challenge with URL-encoded wallet address", async () => {
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: { challenge: "sign-this-nonce" },
      } as never);

      const signal = new AbortController().signal;
      const challenge = await getChallenge("GABC+123/XYZ", signal);

      expect(challenge).toBe("sign-this-nonce");
      expect(apiClient.get).toHaveBeenCalledWith(
        "/auth/challenge?address=GABC%2B123%2FXYZ",
        undefined,
        signal,
        { bypassCache: true }
      );
    });

    it("submits signed challenge to verifySignature", async () => {
      const tokens = {
        accessToken: "access-123",
        refreshToken: "refresh-456",
        expiresIn: 3600,
      };
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: tokens,
      } as never);

      const signal = new AbortController().signal;
      const result = await verifySignature("GABC", "signed-msg", signal);

      expect(result).toEqual(tokens);
      expect(apiClient.post).toHaveBeenCalledWith(
        "/auth/verify",
        { walletAddress: "GABC", signedChallenge: "signed-msg" },
        undefined,
        signal
      );
    });
  });

  describe("getProfile and updateProfile", () => {
    it("fetches profile using valid token from store", async () => {
      mockStoreState.jwt = "fresh-jwt";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
      const profile = { id: "u1", username: "alice" };
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: profile,
      } as never);

      const result = await getProfile("fallback-jwt");
      expect(result).toEqual(profile);
      expect(apiClient.get).toHaveBeenCalledWith(
        "/auth/profile",
        "fresh-jwt",
        undefined
      );
    });

    it("updates profile falling back to explicit jwt when store has no token", async () => {
      const updated = { id: "u1", username: "bob" };
      vi.mocked(apiClient.put).mockResolvedValueOnce({
        data: updated,
      } as never);

      const result = await updateProfile("explicit-jwt", {
        username: "bob",
      } as never);
      expect(result).toEqual(updated);
      expect(apiClient.put).toHaveBeenCalledWith(
        "/auth/profile",
        { username: "bob" },
        "explicit-jwt",
        undefined
      );
    });
  });

  describe("refreshToken", () => {
    it("refreshes using /auth/refresh", async () => {
      const tokens = {
        accessToken: "new-access",
        refreshToken: "new-refresh",
        expiresIn: 3600,
      };
      vi.mocked(apiClient.post).mockResolvedValueOnce({
        data: tokens,
      } as never);

      const result = await refreshToken("old-refresh");
      expect(result).toEqual(tokens);
      expect(apiClient.post).toHaveBeenCalledTimes(1);
      expect(apiClient.post).toHaveBeenCalledWith(
        "/auth/refresh",
        { refreshToken: "old-refresh" },
        undefined,
        undefined
      );
    });

    it("falls back to /v1/auth/refresh when /auth/refresh fails", async () => {
      const tokens = {
        accessToken: "fallback-access",
        refreshToken: "r2",
        expiresIn: 3600,
      };
      vi.mocked(apiClient.post)
        .mockRejectedValueOnce(new Error("404"))
        .mockResolvedValueOnce({ data: tokens } as never);

      const result = await refreshToken("old-refresh");
      expect(result).toEqual(tokens);
      expect(apiClient.post).toHaveBeenNthCalledWith(
        2,
        "/v1/auth/refresh",
        { refreshToken: "old-refresh" },
        undefined,
        undefined
      );
    });

    it("surfaces both endpoint failures when every refresh attempt fails", async () => {
      vi.mocked(apiClient.post)
        .mockRejectedValueOnce(new Error("primary failed"))
        .mockRejectedValueOnce(new Error("fallback failed"));

      await expect(refreshToken("old-refresh")).rejects.toThrow(
        /primary failed.*fallback failed/
      );
    });
  });

  describe("getValidToken and refresh deduplication", () => {
    it("returns null when no jwt is stored", async () => {
      expect(await getValidToken()).toBeNull();
    });

    it("returns current jwt without refreshing when expiry is beyond 1h threshold", async () => {
      mockStoreState.jwt = "valid-jwt";
      mockStoreState.refreshToken = "r1";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;

      const token = await getValidToken();
      expect(token).toBe("valid-jwt");
      expect(apiClient.post).not.toHaveBeenCalled();
    });

    it("disconnects and sets error when token is expired and no refresh token exists", async () => {
      mockStoreState.jwt = "expired-jwt";
      mockStoreState.tokenExpiresAt = Date.now() - 1000;

      const token = await getValidToken();
      expect(token).toBeNull();
      expect(mockStoreState.disconnect).toHaveBeenCalledTimes(1);
      expect(mockStoreState.setError).toHaveBeenCalledWith(
        "Session expired. Please reconnect your wallet."
      );
    });

    it("deduplicates concurrent refresh calls within the 1h threshold", async () => {
      mockStoreState.jwt = "expiring-soon-jwt";
      mockStoreState.refreshToken = "refresh-1";
      mockStoreState.tokenExpiresAt = Date.now() + 10 * 60 * 1000;

      let resolveRefresh!: (value: unknown) => void;
      const pending = new Promise((res) => {
        resolveRefresh = res;
      });
      vi.mocked(apiClient.post).mockReturnValueOnce(pending as never);

      const p1 = getValidToken();
      const p2 = getValidToken();

      expect(apiClient.post).toHaveBeenCalledTimes(1);

      resolveRefresh({
        data: {
          accessToken: "refreshed-jwt",
          refreshToken: "refresh-2",
          expiresIn: 3600,
        },
      });

      const [t1, t2] = await Promise.all([p1, p2]);
      expect(t1).toBe("refreshed-jwt");
      expect(t2).toBe("refreshed-jwt");
      expect(mockStoreState.applyRefreshedTokens).toHaveBeenCalledWith(
        "refreshed-jwt",
        3600,
        "refresh-2"
      );
    });

    it("disconnects on refresh failure when stored jwt is already expired", async () => {
      mockStoreState.jwt = "expired-jwt";
      mockStoreState.refreshToken = "refresh-1";
      vi.mocked(getTokenExpiry).mockReturnValue(Date.now() - 5000);
      vi.mocked(isTokenExpired).mockReturnValue(true);
      vi.mocked(apiClient.post).mockRejectedValue(
        new Error("refresh rejected")
      );

      const token = await getValidToken();
      expect(token).toBeNull();
      expect(mockStoreState.disconnect).toHaveBeenCalledTimes(1);
      expect(mockStoreState.setError).toHaveBeenCalledWith(
        "Session expired. Please reconnect your wallet."
      );
    });
  });

  describe("session CRUD operations", () => {
    it("fetches active sessions via getSessions", async () => {
      mockStoreState.jwt = "session-jwt";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
      const sessions = [{ id: "s1", current: true }];
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: sessions,
      } as never);

      const result = await getSessions("fallback");
      expect(result).toEqual(sessions);
      expect(apiClient.get).toHaveBeenCalledWith(
        "/auth/sessions",
        "session-jwt",
        undefined
      );
    });

    it("revokes a session with encoded sessionId", async () => {
      mockStoreState.jwt = "session-jwt";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
      vi.mocked(apiClient.delete).mockResolvedValueOnce({
        data: { success: true },
      } as never);

      const result = await revokeSession("fallback", "sess/123");
      expect(result).toEqual({ success: true });
      expect(apiClient.delete).toHaveBeenCalledWith(
        "/auth/sessions/sess%2F123",
        "session-jwt",
        undefined
      );
    });

    it("resolves revokeSession on a 204 No Content response", async () => {
      mockStoreState.jwt = "session-jwt";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
      vi.mocked(apiClient.delete).mockResolvedValueOnce({
        data: null,
        success: true,
      } as never);

      await expect(revokeSession("fallback", "sess/123")).resolves.toEqual({
        success: true,
      });
    });

    it("still rejects getSessions on an empty response body", async () => {
      mockStoreState.jwt = "session-jwt";
      mockStoreState.tokenExpiresAt = Date.now() + 2 * 60 * 60 * 1000;
      vi.mocked(apiClient.get).mockResolvedValueOnce({
        data: null,
        success: true,
      } as never);

      await expect(getSessions("fallback")).rejects.toThrow(
        "The API returned an empty response body."
      );
    });
  });
});
