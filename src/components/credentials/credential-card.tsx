"use client";

import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Award, ExternalLink, Calendar } from "lucide-react";
import { formatDate } from "@/lib/utils/format";
import type { CredentialNFT } from "@/types/stellar";

interface CredentialCardProps {
  credential?: CredentialNFT;
  isLoading?: boolean;
  className?: string;
}

function CredentialCardSkeleton() {
  return (
    <Card className="transition-all">
      <CardContent className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gray-200 dark:bg-gray-700">
            <div className="h-6 w-6 animate-pulse rounded bg-gray-300 dark:bg-gray-600" />
          </div>
          <div className="flex-1 min-w-0 space-y-3">
            <div className="h-5 w-32 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-3.5 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
              <div className="h-3 w-24 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            </div>
            <div className="flex flex-wrap gap-1">
              <div className="h-6 w-16 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
              <div className="h-6 w-20 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
              <div className="h-6 w-14 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
            </div>
          </div>
          <div className="h-4 w-4 flex-shrink-0 animate-pulse rounded bg-gray-200 dark:bg-gray-700" />
        </div>
      </CardContent>
    </Card>
  );
}

export function CredentialCard({
  credential,
  isLoading = false,
  className,
}: CredentialCardProps) {
  if (isLoading) {
    return <CredentialCardSkeleton />;
  }

  if (!credential) {
    return null;
  }

  return (
    <Link href={`/credentials/${credential.id}`}>
      <Card
        className={cn(
          "group cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5",
          className
        )}
      >
        <CardContent className="p-5">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-stellar-purple to-stellar-blue">
              <Award className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-gray-900 dark:text-gray-100 group-hover:text-primary-600 dark:group-hover:text-primary-300 transition-colors">
                {credential.courseTitle}
              </h3>
              <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 dark:text-gray-400">
                <Calendar className="h-3.5 w-3.5" />
                <span>Issued {formatDate(credential.issuedAt)}</span>
              </div>
              {credential.metadata.skills.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {credential.metadata.skills.slice(0, 3).map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
            <ExternalLink className="h-4 w-4 text-gray-400 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
