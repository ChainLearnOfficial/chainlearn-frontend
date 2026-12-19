import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "@/app/dashboard/page";
import CredentialsPage from "@/app/credentials/page";
import RewardsPage from "@/app/rewards/page";

vi.mock("@/lib/hooks/use-require-auth", () => ({
  useRequireAuth: vi.fn(() => ({ ready: false, isAuthenticated: false })),
}));

vi.mock("@/lib/hooks/use-courses", () => ({
  useCourses: vi.fn(() => ({ courses: [], loading: false, error: null })),
  useEnrollments: vi.fn(() => ({ enrollments: [] })),
  useRecommendedCourses: vi.fn(() => ({ recommended: [], loading: false, error: null })),
}));

vi.mock("@/lib/hooks/use-rewards", () => ({
  useRewards: vi.fn(() => ({
    balances: [],
    history: [],
    claimables: [],
    loading: false,
    claim: vi.fn(),
    claiming: false,
  })),
}));

vi.mock("@/lib/hooks/use-credentials", () => ({
  useCredentials: vi.fn(() => ({ credentials: [], loading: false, error: null })),
}));

vi.mock("@/components/shared/toast", () => ({
  useToastContext: vi.fn(() => ({ addToast: vi.fn() })),
}));

vi.mock("@/store/course-store", () => ({
  useCourseStore: vi.fn((selector: (s: { progress: Record<string, unknown> }) => unknown) =>
    selector({ progress: {} })
  ),
}));

describe("Auth hydration skeletons (#588)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders DashboardSkeleton instead of null when dashboard auth is not ready", () => {
    const { container } = render(<DashboardPage />);
    expect(container.firstChild).not.toBeNull();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
  });

  it("renders CredentialCardSkeleton grid instead of null when credentials auth is not ready", () => {
    const { container } = render(<CredentialsPage />);
    expect(container.firstChild).not.toBeNull();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
  });

  it("renders RewardsSkeleton instead of null when rewards auth is not ready", () => {
    const { container } = render(<RewardsPage />);
    expect(container.firstChild).not.toBeNull();
    expect(screen.getAllByRole("status").length).toBeGreaterThan(0);
  });
});
