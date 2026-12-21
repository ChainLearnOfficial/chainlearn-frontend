"use client";

import { SkeletonCircle, SkeletonText, SkeletonStack } from "@/components/ui/skeleton";

export function RewardsSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading rewards…</span>
      <div className="flex items-center gap-4">
        <SkeletonCircle className="h-10 w-10" />
        <div className="flex-1 space-y-2">
          <SkeletonText className="w-1/3" />
          <SkeletonText className="w-1/4 h-3" />
        </div>
      </div>
      <SkeletonStack lines={4} />
    </div>
  );
}
