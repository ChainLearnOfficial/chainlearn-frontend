"use client";

import { cn } from "@/lib/utils/cn";
import { SkeletonText } from "@/components/ui/skeleton";

/**
 * Table placeholder with a header row and `rows` body rows. `columns` controls
 * the cell count; the first column is rendered wider to stand in for a label.
 */
export function TableSkeleton({
  rows = 5,
  columns = 4,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div
      className="overflow-hidden rounded-xl border border-gray-200 dark:border-gray-800"
      role="status"
      aria-busy="true"
    >
      <span className="sr-only">Loading table…</span>
      <div className="flex gap-4 border-b border-gray-200 bg-gray-50 px-4 py-3 dark:border-gray-800 dark:bg-gray-900">
        {Array.from({ length: columns }).map((_, i) => (
          <SkeletonText
            key={i}
            className={cn("h-4", i === 0 ? "w-1/3" : "flex-1")}
          />
        ))}
      </div>
      <div className="divide-y divide-gray-100 dark:divide-gray-800">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-4 px-4 py-4">
            {Array.from({ length: columns }).map((_, c) => (
              <SkeletonText
                key={c}
                className={cn("h-4", c === 0 ? "w-1/3" : "flex-1")}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
