import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuth } from "./use-auth";
import { useAuthStore } from "@/store/auth-store";
import { connectWallet } from "@/lib/stellar/wallet";

vi.mock("@/lib/stellar/wallet", () => ({
  connectWallet: vi.fn(),
  signChallenge: vi.fn(),
  getNetworkPassphrase: vi.fn(),
}));
vi.mock("@/lib/api/auth", () => ({
  getChallenge: vi.fn(),
  verifySignature: vi.fn(),
}));

describe("wallet login errors", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({ error: null, isConnecting: false });
  });

  it("classifies a denied request and reports it to the store", async () => {
    vi.mocked(connectWallet).mockRejectedValue(new Error("User rejected request"));
    const { result } = renderHook(() => useAuth());
    await act(async () => {
      await expect(result.current.connectWallet()).rejects.toThrow("User rejected request");
    });
    expect(result.current.walletError?.type).toBe("user_denied");
    expect(useAuthStore.getState().error).toBe("Connection request was denied");
    expect(useAuthStore.getState().isConnecting).toBe(false);
  });
});
