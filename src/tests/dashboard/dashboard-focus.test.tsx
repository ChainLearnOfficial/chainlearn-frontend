import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DashboardPage from "@/app/dashboard/page";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/dashboard",
}));
vi.mock("@/lib/hooks/use-require-auth", () => ({
  useRequireAuth: () => ({ ready: true }),
}));
vi.mock("@/lib/hooks/use-courses", () => ({
  useEnrollments: () => ({ enrollments: [] }),
  useCourses: () => ({ courses: [], loading: false, error: null }),
  useRecommendedCourses: () => ({
    recommended: [],
    loading: false,
    error: null,
  }),
}));
vi.mock("@/lib/hooks/use-rewards", () => ({
  useRewards: () => ({
    balances: [],
    history: [],
    loading: false,
    error: null,
  }),
}));
vi.mock("@/lib/hooks/use-credentials", () => ({
  useCredentials: () => ({ credentials: [], loading: false, error: null }),
}));
vi.mock("@/store/course-store", () => ({
  useCourseStore: (
    selector: (s: { progress: Record<string, unknown> }) => unknown
  ) => selector({ progress: {} }),
}));

describe("DashboardPage tab panels (WCAG 2.4.7)", () => {
  it("keeps the design-system focus ring on the active tab panel", () => {
    render(<DashboardPage />);
    const panel = screen.getByRole("tabpanel");
    // Radix makes tab panels focusable, so they need a visible indicator.
    expect(panel).toHaveAttribute("tabindex", "0");
    expect(panel.className).toContain("focus-visible:ring-2");
    expect(panel.className).toContain("focus-visible:ring-primary-500");
    expect(panel.className).not.toContain("focus-visible:ring-0");
  });
});
