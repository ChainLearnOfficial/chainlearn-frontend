import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAuthStore } from "@/store/auth-store";
import { MobileNav } from "./mobile-nav";

vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

afterEach(() => {
  vi.restoreAllMocks();
  useAuthStore.setState({ isAuthenticated: false, hasHydrated: false });
});

it("attaches touch listeners once after hydration and tracks consecutive gestures", () => {
  useAuthStore.setState({ isAuthenticated: false, hasHydrated: false });
  const listen = vi.spyOn(EventTarget.prototype, "addEventListener");
  const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const { unmount } = render(<MobileNav />);
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();

  act(() =>
    useAuthStore.setState({ isAuthenticated: true, hasHydrated: true })
  );
  const nav = screen.getByRole("navigation", { name: "Bottom navigation" });
  const countTouchStarts = () =>
    listen.mock.calls.filter(
      ([event], index) =>
        event === "touchstart" && listen.mock.contexts[index] === nav
    ).length;
  // React also installs one delegated listener per phase at the root container,
  // not on the nav itself.
  expect(countTouchStarts()).toBe(1);
  fireEvent.touchStart(nav, { touches: [{ clientX: 15 }] });
  fireEvent.touchEnd(nav, { changedTouches: [{ clientX: 75 }] });
  fireEvent.touchStart(nav, { touches: [{ clientX: 5 }] });
  fireEvent.touchCancel(nav);
  fireEvent.touchEnd(nav, { changedTouches: [{ clientX: 95 }] });
  fireEvent.touchStart(nav, { touches: [{ clientX: 90 }] });
  fireEvent.touchEnd(nav, { changedTouches: [{ clientX: 5 }] });
  expect(scroll).toHaveBeenCalledExactlyOnceWith({
    top: 0,
    behavior: "smooth",
  });
  expect(countTouchStarts()).toBe(1);

  unmount();
  fireEvent.touchStart(nav, { touches: [{ clientX: 1 }] });
  fireEvent.touchEnd(nav, { changedTouches: [{ clientX: 99 }] });
  expect(scroll).toHaveBeenCalledTimes(1);
});
