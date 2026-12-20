import { StrictMode } from "react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import {
  WalletProvider,
  useWalletContext,
} from "@/components/wallet/wallet-provider";

const mocks = vi.hoisted(() => ({
  getWalletAddress: vi.fn(),
  disconnect: vi.fn(),
  hasHydrated: vi.fn(),
  unsubscribe: vi.fn(),
  onFinishHydration: vi.fn(),
  state: {
    isAuthenticated: false,
    walletAddress: "test-address",
    jwt: "test-token",
    walletProviderId: "freighter" as "freighter" | "lobstr" | "rabet",
    network: "testnet" as "testnet" | "public",
  },
}));

vi.mock("@/lib/stellar/wallet", () => ({
  getWalletAddress: mocks.getWalletAddress,
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: {
    getState: () => ({ ...mocks.state, disconnect: mocks.disconnect }),
    persist: {
      hasHydrated: mocks.hasHydrated,
      onFinishHydration: mocks.onFinishHydration,
    },
  },
}));

// Helper to read context value inside the provider
function ContextProbe() {
  const { isReady } = useWalletContext();
  return <span data-testid="ready">{String(isReady)}</span>;
}

describe("WalletProvider", () => {
  beforeEach(() => {
    mocks.state.isAuthenticated = false;
    mocks.state.walletProviderId = "freighter";
    mocks.state.network = "testnet";
    mocks.getWalletAddress.mockReset().mockResolvedValue(null);
    mocks.disconnect.mockReset();
    mocks.state.walletAddress = "test-address";
    mocks.state.jwt = "test-token";
    mocks.hasHydrated.mockReset().mockReturnValue(true);
    mocks.unsubscribe.mockReset();
    mocks.onFinishHydration.mockReset().mockReturnValue(mocks.unsubscribe);
  });

  it("renders children", () => {
    render(
      <WalletProvider>
        <p>child content</p>
      </WalletProvider>
    );
    expect(screen.getByText("child content")).toBeInTheDocument();
  });

  it("exposes isReady=true via context", () => {
    render(
      <WalletProvider>
        <ContextProbe />
      </WalletProvider>
    );
    expect(screen.getByTestId("ready").textContent).toBe("true");
  });

  it("disconnects when the selected provider no longer has the stored address", async () => {
    mocks.state.isAuthenticated = true;
    mocks.state.walletProviderId = "lobstr";

    render(
      <WalletProvider>
        <span>child</span>
      </WalletProvider>
    );

    await waitFor(() => {
      expect(mocks.disconnect).toHaveBeenCalledOnce();
    });
    expect(mocks.getWalletAddress).toHaveBeenCalledWith("lobstr", "testnet");
  });

  it("validates only once despite rerenders and later hydration events", async () => {
    mocks.state.isAuthenticated = true;
    mocks.getWalletAddress.mockResolvedValue("test-address");
    const { rerender, unmount } = render(
      <WalletProvider>first</WalletProvider>
    );
    await waitFor(() => expect(mocks.getWalletAddress).toHaveBeenCalledOnce());
    mocks.state.network = "public";
    rerender(<WalletProvider>second</WalletProvider>);
    await act(async () => mocks.onFinishHydration.mock.calls[0][0]());
    expect(mocks.getWalletAddress).toHaveBeenCalledOnce();
    unmount();
    expect(mocks.unsubscribe).toHaveBeenCalledOnce();
  });

  it("does not duplicate initialization in Strict Mode", async () => {
    mocks.state.isAuthenticated = true;
    mocks.getWalletAddress.mockResolvedValue("test-address");
    render(
      <StrictMode>
        <WalletProvider>content</WalletProvider>
      </StrictMode>
    );
    await waitFor(() => expect(mocks.getWalletAddress).toHaveBeenCalledOnce());
  });

  it("validates a restored session on initial hydration", async () => {
    mocks.hasHydrated.mockReturnValue(false);
    render(<WalletProvider>content</WalletProvider>);
    expect(mocks.getWalletAddress).not.toHaveBeenCalled();
    mocks.state.isAuthenticated = true;
    await act(async () => mocks.onFinishHydration.mock.calls[0][0]());
    expect(mocks.getWalletAddress).toHaveBeenCalledOnce();
    expect(mocks.disconnect).toHaveBeenCalledOnce();
  });

  it("does not disconnect when a new session replaces the one being checked", async () => {
    mocks.state.isAuthenticated = true;
    let finish = (_address: string | null) => {};
    mocks.getWalletAddress.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    render(<WalletProvider>content</WalletProvider>);
    await waitFor(() => expect(mocks.getWalletAddress).toHaveBeenCalledOnce());
    mocks.state.jwt = "new-test-token";
    await act(async () => finish(null));
    expect(mocks.disconnect).not.toHaveBeenCalled();
  });
});
