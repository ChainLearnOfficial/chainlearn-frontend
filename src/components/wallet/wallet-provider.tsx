"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useAuthStore } from "@/store/auth-store";
import { getWalletAddress } from "@/lib/stellar/wallet";

interface WalletContextValue {
  isReady: boolean;
}

const WalletContext = createContext<WalletContextValue>({ isReady: false });

export function useWalletContext() {
  return useContext(WalletContext);
}

interface WalletProviderProps {
  children: ReactNode;
}

/**
 * WalletProvider initializes the wallet connection state on mount.
 * It checks whether the selected provider is still connected.
 */
export function WalletProvider({ children }: WalletProviderProps) {
  useEffect(() => {
    let active = true;
    let started = false;

    async function checkConnection() {
      if (!active || started) return;
      started = true;
      const session = useAuthStore.getState();
      if (!session.isAuthenticated) return;

      let address: string | null | undefined;
      try {
        address = await getWalletAddress(
          session.walletProviderId ?? undefined,
          session.network
        );
      } catch {
        // An unavailable previously selected provider invalidates this session.
      }

      if (!active || address) return;
      const current = useAuthStore.getState();
      // Do not disconnect a different connection made while the check ran.
      if (
        current.isAuthenticated &&
        current.walletAddress === session.walletAddress &&
        current.walletProviderId === session.walletProviderId &&
        current.network === session.network &&
        current.jwt === session.jwt
      ) {
        current.disconnect();
      }
    }

    const persistence = useAuthStore.persist;
    const scheduleCheck = () => queueMicrotask(() => void checkConnection());
    const unsubscribe = persistence?.onFinishHydration(scheduleCheck);
    // Check now if persist has already loaded; otherwise wait for the initial hydration.
    if (
      !persistence ||
      persistence.hasHydrated() ||
      useAuthStore.getState().isAuthenticated
    ) {
      scheduleCheck();
    }

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return (
    <WalletContext.Provider value={{ isReady: true }}>
      {children}
    </WalletContext.Provider>
  );
}
