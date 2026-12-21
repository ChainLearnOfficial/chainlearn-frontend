import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DashboardPage from "@/app/dashboard/page";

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
  useCredentials: () => ({
    credentials: [],
    loading: false,
    error: null,
  }),
}));

vi.mock("@/store/course-store", () => ({
  useCourseStore: (selector: (s: { progress: Record<string, never> }) => unknown) =>
    selector({ progress: {} }),
}));

describe("DashboardPage recommended empty state", () => {
  it("renders a keyboard-navigable link to settings when there are no recommendations", () => {
    render(<DashboardPage />);

    const link = screen.getByRole("link", { name: /complete your profile/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", "/settings");
  });
});
