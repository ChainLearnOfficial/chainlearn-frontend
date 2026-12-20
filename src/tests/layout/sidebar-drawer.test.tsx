import { describe, it, expect, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useAuthStore } from "@/store/auth-store";
import { Sidebar } from "@/components/layout/sidebar";

describe("Sidebar mobile drawer", () => {
  beforeEach(() => {
    useAuthStore.setState({ isAuthenticated: true, hasHydrated: true });
  });

  async function openDrawer() {
    const user = userEvent.setup();
    render(<Sidebar />);
    const trigger = screen.getByRole("button", {
      name: /open navigation drawer/i,
    });
    await user.click(trigger);
    const drawer = await screen.findByRole("dialog", { name: /navigation/i });
    return { user, trigger, drawer };
  }

  it("is not rendered until the trigger is clicked", () => {
    render(<Sidebar />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens as a modal dialog and moves focus inside it", async () => {
    const { drawer } = await openDrawer();
    expect(drawer).toBeInTheDocument();
    await waitFor(() =>
      expect(drawer.contains(document.activeElement)).toBe(true)
    );
  });

  it("keeps Tab / Shift+Tab focus cycling within the drawer", async () => {
    const { user, drawer } = await openDrawer();
    await waitFor(() =>
      expect(drawer.contains(document.activeElement)).toBe(true)
    );
    for (let i = 0; i < 10; i++) {
      await user.tab();
      expect(drawer.contains(document.activeElement)).toBe(true);
    }
    for (let i = 0; i < 10; i++) {
      await user.tab({ shift: true });
      expect(drawer.contains(document.activeElement)).toBe(true);
    }
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const { user, trigger } = await openDrawer();
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
  });

  it("closes via the close button and returns focus to the trigger", async () => {
    const { user, trigger } = await openDrawer();
    await user.click(screen.getByRole("button", { name: /close drawer/i }));
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(trigger).toHaveFocus();
  });
});
