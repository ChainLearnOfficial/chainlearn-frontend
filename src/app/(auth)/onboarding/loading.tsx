import { FormSkeleton } from "@/components/shared/loading-skeleton";

export default function Loading() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center px-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-gray-200 bg-white p-6 dark:border-gray-800 dark:bg-gray-950">
        <div className="mx-auto mb-4 h-10 w-10 rounded-full bg-gray-100 dark:bg-gray-900" />
        <FormSkeleton fields={3} />
      </div>
    </div>
  );
}
