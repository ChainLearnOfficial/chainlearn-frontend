"use client";

import { SkeletonRect, SkeletonText, SkeletonStack } from "@/components/ui/skeleton";

export function CredentialCardSkeleton() {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-4 flex gap-4 dark:border-gray-800 dark:bg-gray-950">
      <SkeletonRect className="h-12 w-12 flex-shrink-0 rounded-xl" />
      <div className="flex-1 space-y-2">
        <SkeletonText className="h-5 w-1/2" />
        <SkeletonStack lines={2} />
      </div>
    </div>
  );
}
