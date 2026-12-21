"use client";

import { cn } from "@/lib/utils/cn";
import { Coins, AlertCircle } from "lucide-react";
import { formatTokenBalance } from "@/lib/utils/format";
import type { TokenBalance as TokenBalanceType } from "@/types/stellar";

interface TokenBalanceProps {
  balance?: TokenBalanceType;
  isLoading?: boolean;
  error?: string;
  className?: string;
}

function TokenBalanceSkeleton() {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gray-200 dark:bg-gray-700">
        <div className="h-5 w-5 animate-pulse rounded bg-gray-300 dark:bg-gray-600" />
      </div>
      <div className="flex-1 space-y-2">
        <div className="h-3 w-16 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
        <div className="h-5 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
      </div>
    </div>
  );
}

export function TokenBalance({
  balance,
  isLoading = false,
  error,
  className,
}: TokenBalanceProps) {
  if (isLoading) {
    return <TokenBalanceSkeleton />;
  }

  if (error) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900 dark:bg-red-950",
          className
        )}
      >
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100 dark:bg-red-900">
          <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
        </div>
        <div>
          <p className="text-xs font-medium text-red-700 dark:text-red-200">
            Error
          </p>
          <p className="text-sm text-red-600 dark:text-red-300">{error}</p>
        </div>
      </div>
    );
  }

  if (!balance) {
    return null;
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900",
        className
      )}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-stellar-purple/10">
        <Coins className="h-5 w-5 text-stellar-purple" />
      </div>
      <div>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {balance.tokenCode}
        </p>
        <p className="text-lg font-bold text-gray-900 dark:text-gray-100">
          {formatTokenBalance(balance.balance, balance.decimals)}
        </p>
      </div>
    </div>
  );
}
