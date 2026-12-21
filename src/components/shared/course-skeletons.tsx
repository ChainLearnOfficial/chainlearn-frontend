"use client";

import {
  SkeletonCard,
  SkeletonRect,
  SkeletonText,
  SkeletonStack,
} from "@/components/ui/skeleton";

export function CourseCardSkeleton() {
  return (
    <SkeletonCard>
      <SkeletonRect className="h-40 w-full rounded-none" />
      <div className="p-4 space-y-3">
        <div className="flex gap-2">
          <SkeletonRect className="h-5 w-16 rounded-full" />
          <SkeletonRect className="h-5 w-20 rounded-full" />
        </div>
        <SkeletonText className="h-5 w-3/4" />
        <SkeletonStack lines={2} />
      </div>
    </SkeletonCard>
  );
}

/**
 * Responsive grid of course-card placeholders, matching the catalog and
 * dashboard grids (1 / 2 / 3 columns).
 */
export function CourseGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 animate-fadeIn"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading courses…</span>
      {Array.from({ length: count }).map((_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function CourseDetailSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading course…</span>
      <SkeletonRect className="h-48 w-full rounded-xl" />
      <SkeletonText className="h-8 w-2/3" />
      <SkeletonStack lines={4} />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonRect key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    </div>
  );
}
