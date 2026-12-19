import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import RootLayout from "@/app/layout";

const { Passthrough } = vi.hoisted(() => ({
  Passthrough: ({ children }: { children?: ReactNode }) => children,
}));

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "font-inter" }),
  JetBrains_Mono: () => ({ variable: "font-mono" }),
}));
vi.mock("@/components/wallet/wallet-provider", () => ({
  WalletProvider: Passthrough,
}));
vi.mock("@/components/layout/header", () => ({
  Header: () => <header>Header</header>,
}));
vi.mock("@/components/layout/footer", () => ({
  Footer: () => <footer>Footer</footer>,
}));
vi.mock("@/components/shared/error-boundary", () => ({
  ErrorBoundary: Passthrough,
}));
vi.mock("@/components/shared/toast-provider", () => ({
  ToastProvider: Passthrough,
}));
vi.mock("@/components/auth/auth-provider", () => ({
  AuthProvider: Passthrough,
}));
vi.mock("@/components/ui/tooltip", () => ({ TooltipProvider: Passthrough }));
vi.mock("@/components/theme/theme-provider", () => ({
  ThemeProvider: Passthrough,
  themeInitScript: "",
}));
vi.mock("@/components/shared/page-transition", () => ({
  PageTransition: Passthrough,
}));

function renderLayout() {
  const html = renderToStaticMarkup(
    <RootLayout>
      <p>page content</p>
    </RootLayout>
  );
  return new DOMParser().parseFromString(html, "text/html");
}

describe("RootLayout landmarks", () => {
  it('wraps page content in a single <main id="main-content"> landmark', () => {
    const doc = renderLayout();
    const mains = doc.querySelectorAll("main");
    expect(mains).toHaveLength(1);
    expect(mains[0].id).toBe("main-content");
    expect(mains[0].textContent).toContain("page content");
    // Programmatically focusable so the skip link moves focus into it.
    expect(mains[0].getAttribute("tabindex")).toBe("-1");
  });

  it("points the skip-to-content link at the main landmark", () => {
    const doc = renderLayout();
    const skip = Array.from(doc.querySelectorAll("a")).find(
      (a) => a.textContent === "Skip to content"
    );
    expect(skip?.getAttribute("href")).toBe("#main-content");
    expect(doc.querySelector(skip!.getAttribute("href")!)?.tagName).toBe(
      "MAIN"
    );
  });
});
