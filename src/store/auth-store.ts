import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { WalletProviderId } from "@/lib/stellar/wallet";

function setSessionCookie(token: string | null) {
  if (typeof document === "undefined") return;
  const isSecure =
    typeof window !== "undefined" && window.location.protocol === "https:";
  if (token) {
    document.cookie = `chainlearn-session=${token}; path=/; max-age=86400; SameSite=Lax; Secure`;
    const secureFlag = isSecure ? "; Secure" : "";
    document.cookie = `chainlearn-session=${token}; path=/; max-age=86400; SameSite=Lax${secureFlag}`;
  } else {
    document.cookie = "chainlearn-session=; path=/; max-age=0";
  }
}

interface AuthState {
  walletAddress: string | null;
  walletProviderId: WalletProviderId | null;
  jwt: string | null;
  /**
   * Long-lived token used to mint a new access token. Persisted because a
   * refresh has to survive a page reload — that is the whole point of it.
   */
  refreshToken: string | null;
  isAuthenticated: boolean;
  isConnecting: boolean;
  hasHydrated: boolean;
  network: "testnet" | "public";
  tokenExpiresAt: number | null;
  error: string | null;
  connect: (
    address: string,
    token: string,
    expiresIn?: number,
    refreshToken?: string,
    walletProviderId?: WalletProviderId
  ) => void;
  disconnect: () => void;
  setJwt: (token: string, expiresIn?: number) => void;
  /** Apply a refreshed token pair without disturbing the rest of the session. */
  applyRefreshedTokens: (
    token: string,
    expiresIn?: number,
    refreshToken?: string
  ) => void;
  setIsConnecting: (value: boolean) => void;
  setNetwork: (network: "testnet" | "public") => void;
  isTokenExpired: () => boolean;
  setHasHydrated: (value: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export type PersistedAuthState = Pick<
  AuthState,
  | "walletAddress"
  | "walletProviderId"
  | "jwt"
  | "refreshToken"
  | "isAuthenticated"
  | "network"
  | "tokenExpiresAt"
>;

export const AUTH_STORE_VERSION = 1;

const DEFAULT_PERSISTED_AUTH_STATE: PersistedAuthState = {
  walletAddress: null,
  walletProviderId: null,
  jwt: null,
  refreshToken: null,
  isAuthenticated: false,
  network: "testnet",
  tokenExpiresAt: null,
};

export function migrateAuthState(
  persistedState: unknown,
  _version: number
): PersistedAuthState {
  if (
    !persistedState ||
    typeof persistedState !== "object" ||
    Array.isArray(persistedState)
  ) {
    return { ...DEFAULT_PERSISTED_AUTH_STATE };
  }

  const raw = persistedState as Record<string, unknown>;
  const walletAddress =
    typeof raw.walletAddress === "string" ? raw.walletAddress : null;
  const walletProviderId =
    typeof raw.walletProviderId === "string"
      ? (raw.walletProviderId as WalletProviderId)
      : null;
  const jwt = typeof raw.jwt === "string" ? raw.jwt : null;
  const refreshToken =
    typeof raw.refreshToken === "string" ? raw.refreshToken : null;
  const network =
    raw.network === "public" || raw.network === "testnet"
      ? raw.network
      : "testnet";
  const tokenExpiresAt =
    typeof raw.tokenExpiresAt === "number" &&
    Number.isFinite(raw.tokenExpiresAt)
      ? raw.tokenExpiresAt
      : null;

  return {
    walletAddress,
    walletProviderId,
    jwt,
    refreshToken,
    isAuthenticated: Boolean(raw.isAuthenticated && walletAddress && jwt),
    network,
    tokenExpiresAt,
  };
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      walletAddress: null,
      walletProviderId: null,
      jwt: null,
      refreshToken: null,
      isAuthenticated: false,
      isConnecting: false,
      hasHydrated: false,
      network: "testnet",
      tokenExpiresAt: null,
      error: null,

      connect: (
        address: string,
        token: string,
        expiresIn?: number,
        refreshToken?: string,
        walletProviderId?: WalletProviderId
      ) => {
        setSessionCookie(token);
        set({
          walletAddress: address,
          walletProviderId: walletProviderId ?? "freighter",
          jwt: token,
          refreshToken: refreshToken ?? null,
          isAuthenticated: true,
          isConnecting: false,
          tokenExpiresAt: expiresIn ? Date.now() + expiresIn * 1000 : null,
          error: null,
        });
      },

      disconnect: () => {
        setSessionCookie(null);
        set({
          walletAddress: null,
          walletProviderId: null,
          jwt: null,
          refreshToken: null,
          isAuthenticated: false,
          tokenExpiresAt: null,
          error: null,
        });
      },

      setJwt: (token: string, expiresIn?: number) => {
        // The middleware authorizes on this cookie, so it has to move with the
        // token. Leaving it stale would let the cookie lapse mid-session and
        // bounce an authenticated user to /connect.
        setSessionCookie(token);
        set({
          jwt: token,
          tokenExpiresAt: expiresIn
            ? Date.now() + expiresIn * 1000
            : get().tokenExpiresAt,
        });
      },

      applyRefreshedTokens: (
        token: string,
        expiresIn?: number,
        refreshToken?: string
      ) => {
        setSessionCookie(token);
        set({
          jwt: token,
          // Backends that rotate refresh tokens send a new one; those that do
          // not omit it, and the existing one stays valid.
          refreshToken: refreshToken ?? get().refreshToken,
          tokenExpiresAt: expiresIn
            ? Date.now() + expiresIn * 1000
            : get().tokenExpiresAt,
          error: null,
        });
      },

      setNetwork: (network) => set({ network }),

      setIsConnecting: (value: boolean) => set({ isConnecting: value }),

      isTokenExpired: () => {
        const { tokenExpiresAt, jwt } = get();
        if (!jwt || !tokenExpiresAt) return false;
        return Date.now() >= tokenExpiresAt;
      },

      setHasHydrated: (value: boolean) => set({ hasHydrated: value }),

      setError: (error: string | null) => set({ error }),

      clearError: () => set({ error: null }),
    }),
    {
      name: "chainlearn-auth",
      version: AUTH_STORE_VERSION,
      migrate: migrateAuthState,
      partialize: (state): PersistedAuthState => ({
        walletAddress: state.walletAddress,
        walletProviderId: state.walletProviderId,
        jwt: state.jwt,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
        network: state.network,
        tokenExpiresAt: state.tokenExpiresAt,
      }),
      onRehydrateStorage: () => {
        return () => {
          useAuthStore.getState().setHasHydrated(true);
        };
      },
    }
  )
);
