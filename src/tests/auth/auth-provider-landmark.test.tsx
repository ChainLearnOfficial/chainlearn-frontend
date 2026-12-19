import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthProvider } from "@/components/auth/auth-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/hooks/use-token-refresh", () => ({ useTokenRefresh: vi.fn() }));
vi.mock("@/lib/hooks/use-wallet-watcher", () => ({
  useWalletWatcher: vi.fn(),
}));
vi.mock("@/components/layout/sidebar", () => ({
  Sidebar: () => <nav>Sidebar</nav>,
}));
vi.mock("@/components/layout/mobile-nav", () => ({
  MobileNav: () => <nav>MobileNav</nav>,
}));
vi.mock("@/store/auth-store", () => ({
  useAuthStore: (
    selector: (s: { isAuthenticated: boolean; hasHydrated: boolean }) => unknown
  ) => selector({ isAuthenticated: true, hasHydrated: true }),
}));

describe("AuthProvider landmarks", () => {
  it("does not render a nested <main>; the root layout owns the landmark", () => {
    const { container } = render(
      <AuthProvider>
        <p>page content</p>
      </AuthProvider>
    );
    expect(screen.getByText("page content")).toBeInTheDocument();
    expect(container.querySelector("main")).toBeNull();
  });
});
