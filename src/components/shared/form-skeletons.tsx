"use client";

import { SkeletonText, SkeletonRect } from "@/components/ui/skeleton";

/**
 * Form placeholder: `fields` label + input pairs followed by a submit button.
 */
export function FormSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Loading form…</span>
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <SkeletonText className="h-4 w-32" />
          <SkeletonRect className="h-10 w-full rounded-lg" />
        </div>
      ))}
      <SkeletonRect className="h-10 w-32 rounded-lg" />
    </div>
  );
}
