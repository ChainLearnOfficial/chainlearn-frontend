"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Wallet, Shield, Loader2, AlertCircle, Globe } from "lucide-react";
import { isFreighterInstalled, getFreighterNetwork } from "@/lib/stellar/wallet";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Wallet, Shield, Loader2, AlertCircle, Globe } from "lucide-react";
import {
  isFreighterInstalled,
  getFreighterNetwork,
} from "@/lib/stellar/wallet";
import { useEffect, useState, Suspense } from "react";
import { useToastContext } from "@/components/shared/toast";
import { getProfile } from "@/lib/api/auth";
import { useAuthStore } from "@/store/auth-store";

function isSafeRedirectPath(redirect: string | null): redirect is string {
  if (!redirect) return false;
  if (!redirect.startsWith("/")) return false;
  if (redirect.startsWith("//")) return false;
  if (redirect.includes("://")) return false;
  if (/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(redirect)) return false;
  if (redirect.includes("\\")) return false;
  if (/[\u0000-\u001F\u007F]/.test(redirect)) return false;
  return true;
}

function ConnectPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    isAuthenticated,
    isConnecting,
    connectionStage,
    connectWallet,
    error,
    walletError,
  } = useAuth();
  const { addToast } = useToastContext();
  const [freighterInstalled, setFreighterInstalled] = useState<boolean | null>(
    null
  );
  const [freighterNetwork, setFreighterNetwork] = useState<string | null>(null);
  const connectingFromPage = useRef(false);

  useEffect(() => {
    let active = true;
    isFreighterInstalled().then((installed) => {
      if (active) setFreighterInstalled(installed);
    });
    // #500 — Get actual network from Freighter
    getFreighterNetwork()
      .then((network) => {
        if (active) setFreighterNetwork(network);
      })
      .catch(() => {
        if (active) setFreighterNetwork(null);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || connectingFromPage.current) return;
    let active = true;
    const redirectParam = searchParams.get("redirect");
    const safeTarget = isSafeRedirectPath(redirectParam)
      ? redirectParam
      : "/dashboard";
    const redirectToTarget = async () => {
      try {
        const jwt = useAuthStore.getState().jwt;
        const profile = jwt ? await getProfile(jwt) : null;
        if (active) {
          router.replace(profile?.displayName ? safeTarget : "/onboarding");
        }
      } catch {
        if (active) router.replace("/onboarding");
      }
    };
    void redirectToTarget();
    return () => {
      active = false;
    };

  useEffect(() => {
    isFreighterInstalled().then(setFreighterInstalled);
    getFreighterNetwork()
      .then(setFreighterNetwork)
      .catch(() => setFreighterNetwork(null));
  }, []);

  useEffect(() => {
    if (isAuthenticated) {
      const redirect = searchParams.get("redirect");
      router.push(redirect || "/dashboard");
    }
  }, [isAuthenticated, router, searchParams]);

  const handleConnect = async () => {
    try {
      await connectWallet();
    } catch {
      // Error is already displayed inline via the error state from useAuth
      connectingFromPage.current = false;
      return;
    }

    try {
      const jwt = useAuthStore.getState().jwt;
      const profile = jwt ? await getProfile(jwt) : null;
      const redirectParam = searchParams.get("redirect");
      const safeTarget = isSafeRedirectPath(redirectParam)
        ? redirectParam
        : "/dashboard";
      addToast("Wallet connected successfully!", "success");
      router.replace(profile?.displayName ? safeTarget : "/onboarding");
    } catch (err) {
      connectingFromPage.current = false;
      const errorMessage =
        err instanceof Error ? err.message : "Failed to fetch profile";
      addToast(`Error: ${errorMessage}`, "error");
      addToast("Wallet connected successfully!", "success");
      const jwt = useAuthStore.getState().jwt;
      const redirectPath = searchParams.get("redirect");
      if (jwt) {
        const profile = await getProfile(jwt);
        if (profile.displayName) {
          router.push(redirectPath || "/dashboard");
        } else {
          router.push("/onboarding");
        }
      } else {
        router.push("/onboarding");
      }
    } catch {
      // Error is already displayed inline via the error state from useAuth
    }
  };

  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-stellar-purple/10">
            <Wallet className="h-8 w-8 text-stellar-purple" />
          </div>
          <CardTitle className="text-2xl">Connect Your Wallet</CardTitle>
          <CardDescription>
            Link your Stellar wallet to start learning and earning rewards.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {freighterInstalled === false && (
            <div className="flex items-start gap-3 rounded-lg bg-yellow-50 border border-yellow-200 p-4">
              <AlertCircle className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-medium text-yellow-800">
                  Freighter Not Detected
                </p>
                <p className="text-xs text-yellow-700 mt-1">
                  Please install the{" "}
                  <a
                    href="https://freighter.app/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline"
                  >
                    Freighter wallet extension
                  </a>{" "}
                  to continue.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div
              className="flex items-start gap-3 rounded-lg bg-red-50 border border-red-200 p-4"
              role="alert"
              aria-live="polite"
            >
              <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-red-700">
                <p>{walletError?.message ?? error}</p>
                {walletError?.resolution && (
                  <p className="mt-1 text-xs">{walletError.resolution}</p>
                )}
              </div>
            </div>
          )}

          <ol aria-label="Wallet connection steps" className="space-y-2">
            {[
              ["detect", "Detect Freighter"],
              ["connect", "Connect wallet"],
              ["sign", "Sign challenge"],
              ["verify", "Verify connection"],
            ].map(([stage, label], index) => {
              const stages = ["detect", "connect", "sign", "verify"];
              const activeIndex = stages.indexOf(connectionStage);
              const active = connectionStage === stage;
              const complete =
                connectionStage === "complete" ||
                (activeIndex >= 0 && index < activeIndex);
              return (
                <li
                  key={stage}
                  aria-current={active ? "step" : undefined}
                  className={`flex items-center gap-2 text-sm ${
                    active ? "font-medium text-primary-700" : "text-gray-500"
                  }`}
                >
                  {active && isConnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <span className="h-4 w-4 text-center" aria-hidden="true">
                      {complete ? "✓" : "·"}
                    </span>
                  )}
                  {label}
                </li>
              );
            })}
          </ol>

          <Button
            onClick={handleConnect}
            disabled={isConnecting || freighterInstalled === false}
            className="w-full gap-2"
            size="lg"
          >
            {isConnecting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Connecting...
              </>
            ) : (
              <>
                <Wallet className="h-5 w-5" />
                Connect with Freighter
              </>
            )}
          </Button>

          {freighterNetwork && (
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <Globe className="h-3 w-3" />
              <span>
                Network:{" "}
                <span className="font-semibold capitalize">
                  {freighterNetwork}
                </span>
              </span>
            </div>
          )}

          <div className="flex items-center gap-2 rounded-lg bg-gray-50 p-3">
            <Shield className="h-4 w-4 text-gray-400" />
            <p className="text-xs text-gray-500">
              Your wallet keys never leave your browser. We only use your public
              address for authentication.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function ConnectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[80vh] items-center justify-center">
          Loading…
        </div>
      }
    >
      <ConnectPageInner />
    </Suspense>
  );
}
