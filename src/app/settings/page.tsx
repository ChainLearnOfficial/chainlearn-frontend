"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/hooks/use-auth";
import { Loader2 } from "lucide-react";
import { ProfileForm } from "./profile-form";
import { SessionManager } from "./session-manager";
import { WalletInfo } from "./wallet-info";

export default function SettingsPage() {
  const { jwt, isAuthenticated, walletAddress } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated || !jwt) router.push("/connect");
  }, [jwt, isAuthenticated, router]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {loading ? (
        <div
          className="py-16 text-center"
          role="status"
          aria-label="Loading settings"
        >
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-gray-400" />
        </div>
      ) : (
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Profile & Security Settings
          </h1>
          <p className="text-gray-500 mt-1 dark:text-gray-400">
            Manage your learning profile, active sessions, and preferences.
          </p>
        </div>
      )}
      {isAuthenticated && jwt && (
        <>
          <ProfileForm
            jwt={jwt}
            walletAddress={walletAddress}
            walletInfo={
              walletAddress ? <WalletInfo address={walletAddress} /> : null
            }
            onLoadingChange={setLoading}
          />
          <SessionManager hidden={loading} />
        </>
      )}
    </div>
  );
}
