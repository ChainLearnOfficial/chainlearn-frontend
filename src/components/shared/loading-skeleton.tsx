"use client";

import { cn } from "@/lib/utils/cn";
import { Skeleton } from "@/components/ui/skeleton";

interface LoadingSkeletonProps {
  className?: string;
  count?: number;
  variant?: "card" | "text" | "circle";
}

/**
 * Generic placeholder primitive. For page-shaped loading states prefer the
 * dedicated variants below (CourseGridSkeleton, TableSkeleton, FormSkeleton,
 * ProfileSkeleton, …) which mirror the real content structure.
 */
export function LoadingSkeleton({
  className,
  count = 1,
  variant = "card",
}: LoadingSkeletonProps) {
  const shape =
    variant === "text"
      ? "h-4 w-full rounded"
      : variant === "circle"
        ? "h-12 w-12 rounded-full"
        : "h-48 w-full rounded-xl";

  return (
    <div
      className={cn("space-y-3 animate-fadeIn", className)}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }).map((_, i) => (
        <Skeleton key={i} className={shape} />
      ))}
    </div>
  );
}

// Barrel exports for backward compatibility
export {
  CourseCardSkeleton,
  CourseGridSkeleton,
  CourseDetailSkeleton,
} from "./course-skeletons";
export { DashboardSkeleton } from "./dashboard-skeletons";
export { FormSkeleton } from "./form-skeletons";
export { ProfileSkeleton } from "./profile-skeletons";
export { TableSkeleton } from "./table-skeletons";
export { CredentialCardSkeleton } from "./credential-skeletons";
export { RewardsSkeleton } from "./reward-skeletons";
export { VerifySkeleton } from "./verify-skeletons";
