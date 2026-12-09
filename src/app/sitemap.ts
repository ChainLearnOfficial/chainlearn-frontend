import type { MetadataRoute } from "next";
import { getCourses } from "@/lib/api/courses";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://chainlearn.netlify.app";

const SITEMAP_PAGE_SIZE = 100;
/** Safety upper bound on catalog pages fetched at build/request time (up to 5,000 courses). */
const MAX_SITEMAP_PAGES = 50;

function toValidDate(value: string | undefined, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/courses`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  const courseRoutes: MetadataRoute.Sitemap = [];
  const seenIds = new Set<string>();

  try {
    for (let page = 1; page <= MAX_SITEMAP_PAGES; page += 1) {
      const result = await getCourses({ page, limit: SITEMAP_PAGE_SIZE });
      const items = result.data ?? [];
      if (items.length === 0) break;

      for (const course of items) {
        if (seenIds.has(course.id)) continue;
        seenIds.add(course.id);
        courseRoutes.push({
          url: `${SITE_URL}/courses/${course.id}`,
          lastModified: toValidDate(course.createdAt, now),
          changeFrequency: "weekly" as const,
          priority: 0.8,
        });
      }

      if (!result.hasMore) break;
    }
  } catch {
    // Catalog may be unavailable at build time; still ship static routes and any pages already fetched.
  }

  return [...staticRoutes, ...courseRoutes];
}
