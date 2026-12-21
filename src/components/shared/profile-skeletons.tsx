"use client";

import { SkeletonCircle, SkeletonText } from "@/components/ui/skeleton";

/**
 * Profile / account placeholder: avatar, name, meta line, and a details block.
 */
export function ProfileSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading profile…</span>
      <div className="flex items-center gap-4">
        <SkeletonCircle className="h-20 w-20" />
        <div className="flex-1 space-y-2">
          <SkeletonText className="h-6 w-1/3" />
          <SkeletonText className="h-4 w-1/4" />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <SkeletonText className="h-4 w-24" />
            <SkeletonText className="h-5 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
