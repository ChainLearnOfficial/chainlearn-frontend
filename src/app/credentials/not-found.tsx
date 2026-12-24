import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Award, ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-stellar-purple/10">
        <Award className="h-8 w-8 text-stellar-purple" />
      </div>
      <h1 className="mb-2 text-6xl font-bold text-gray-900 dark:text-gray-100">404</h1>
      <h2 className="mb-4 text-xl font-semibold text-gray-700 dark:text-gray-300">
        Credential Not Found
      </h2>
      <p className="mb-8 max-w-md text-gray-500 dark:text-gray-400">
        The credential you are looking for does not exist or has been revoked.
        Check your credentials dashboard for available credentials.
      </p>
      <div className="flex items-center gap-4">
        <Link
          href="/credentials"
          className={buttonVariants({ variant: "outline", className: "gap-2" })}
        >
          <ArrowLeft className="h-4 w-4" />
          View Credentials
        </Link>
        <Link href="/" className={buttonVariants({ className: "gap-2" })}>
          <Award className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    </div>
  );
}
