import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { StrictMode } from "react";

const mockUsePathname = vi.fn(() => "/");

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import { PageTransition } from "@/components/shared/page-transition";

describe("PageTransition", () => {
  afterEach(() => {
    mockUsePathname.mockReset();
    mockUsePathname.mockReturnValue("/");
  });

  it("skips the animation on the first render", () => {
    mockUsePathname.mockReturnValue("/");
    render(<PageTransition>home</PageTransition>);
    expect(screen.getByText("home")).toHaveClass("no-animation");
  });

  it("enables the animation after the pathname changes", () => {
    mockUsePathname.mockReturnValue("/");
    const { rerender } = render(<PageTransition>home</PageTransition>);
    mockUsePathname.mockReturnValue("/courses");
    rerender(<PageTransition>courses</PageTransition>);
    expect(screen.getByText("courses")).not.toHaveClass("no-animation");
  });

  it("keeps the animation disabled when re-rendered on the same path", () => {
    mockUsePathname.mockReturnValue("/");
    const { rerender } = render(
      <StrictMode>
        <PageTransition>a</PageTransition>
      </StrictMode>
    );
    rerender(
      <StrictMode>
        <PageTransition>b</PageTransition>
      </StrictMode>
    );
    expect(screen.getByText("b")).toHaveClass("no-animation");
  });

  it("does not update state during render", () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockUsePathname.mockReturnValue("/");
    const { rerender } = render(<PageTransition>home</PageTransition>);
    mockUsePathname.mockReturnValue("/rewards");
    rerender(<PageTransition>rewards</PageTransition>);
    expect(errorSpy).not.toHaveBeenCalledWith(
      expect.stringContaining("Cannot update a component"),
      expect.anything()
    );
    errorSpy.mockRestore();
  });
});
