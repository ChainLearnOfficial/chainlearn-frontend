import { describe, it, expect, vi, beforeEach } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getCourses } from "@/lib/api/courses";

vi.mock("@/lib/api/courses", () => ({
  getCourses: vi.fn(),
}));

const mockGetCourses = vi.mocked(getCourses);

describe("robots()", () => {
  it("disallows /settings along with other private routes", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rule.disallow).toContain("/settings");
    expect(rule.disallow).toContain("/dashboard");
    expect(rule.disallow).toContain("/onboarding");
  });
});

describe("sitemap()", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("paginates through every catalog page returned by the API", async () => {
    mockGetCourses
      .mockResolvedValueOnce({
        data: [
          { id: "course-1", createdAt: "2026-01-01T00:00:00Z" } as never,
          { id: "course-2", createdAt: "2026-01-02T00:00:00Z" } as never,
        ],
        total: 3,
        page: 1,
        pageSize: 100,
        hasMore: true,
      })
      .mockResolvedValueOnce({
        data: [{ id: "course-3", createdAt: "2026-01-03T00:00:00Z" } as never],
        total: 3,
        page: 2,
        pageSize: 100,
        hasMore: false,
      });

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(mockGetCourses).toHaveBeenCalledTimes(2);
    expect(mockGetCourses).toHaveBeenNthCalledWith(1, { page: 1, limit: 100 });
    expect(mockGetCourses).toHaveBeenNthCalledWith(2, { page: 2, limit: 100 });
    expect(urls.some((u) => u.endsWith("/courses/course-1"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/courses/course-2"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/courses/course-3"))).toBe(true);
  });

  it("falls back to a valid Date when course.createdAt is missing or invalid", async () => {
    mockGetCourses.mockResolvedValueOnce({
      data: [
        { id: "bad-date", createdAt: "not-a-real-date" } as never,
        { id: "missing-date", createdAt: "" } as never,
      ],
      total: 2,
      page: 1,
      pageSize: 100,
      hasMore: false,
    });

    const entries = await sitemap();
    for (const entry of entries) {
      expect(entry.lastModified).toBeInstanceOf(Date);
      expect(Number.isNaN((entry.lastModified as Date).getTime())).toBe(false);
    }
  });

  it("still returns static routes when the catalog API fails", async () => {
    mockGetCourses.mockRejectedValueOnce(new Error("Network down"));

    const entries = await sitemap();
    expect(entries).toHaveLength(2);
  });
});
