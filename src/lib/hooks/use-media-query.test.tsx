import { render, renderHook, act } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { useMediaQuery } from "./use-media-query";

describe("useMediaQuery", () => {
  let simulatedMatch: boolean | undefined;
  let listeners: ((e: MediaQueryListEvent) => void)[] = [];

  beforeEach(() => {
    listeners = [];
    simulatedMatch = undefined;
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: simulatedMatch ?? query.includes("max-width: 768px"),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn((type, cb) => {
          if (type === "change") listeners.push(cb);
        }),
        removeEventListener: vi.fn((type, cb) => {
          if (type === "change") {
            listeners = listeners.filter((l) => l !== cb);
          }
        }),
        dispatchEvent: vi.fn(),
      }))
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns initial matching status", () => {
    const { result } = renderHook(() => useMediaQuery("(max-width: 768px)"));
    expect(result.current).toBe(true);
  });

  it("returns false for non-matching query", () => {
    const { result } = renderHook(() => useMediaQuery("(min-width: 1200px)"));
    expect(result.current).toBe(false);
  });

  it("updates state when media query listener fires", () => {
    const { result } = renderHook(() => useMediaQuery("(max-width: 768px)"));
    expect(result.current).toBe(true);

    act(() => {
      simulatedMatch = false;
      listeners.forEach((listener) =>
        listener({
          matches: false,
          media: "(max-width: 768px)",
        } as MediaQueryListEvent)
      );
    });

    expect(result.current).toBe(false);
  });
  it("uses the declared server match and hydrates without changing a known layout", () => {
    const paints: boolean[] = [];
    function Layout() {
      const mobile = useMediaQuery("(max-width: 768px)", true);
      paints.push(mobile);
      return <p>{mobile ? "Mobile" : "Desktop"}</p>;
    }
    const container = document.createElement("div");
    container.innerHTML = renderToString(<Layout />);
    expect(container.textContent).toBe("Mobile");
    render(<Layout />, { hydrate: true, container });
    expect(container.textContent).toBe("Mobile");
    expect(paints.every(Boolean)).toBe(true);
  });

  it("does not read the browser match while rendering on the server", () => {
    function Layout() {
      return <p>{useMediaQuery("(min-width: 1200px)", true) ? "Yes" : "No"}</p>;
    }
    expect(renderToString(<Layout />)).toContain("Yes");
    expect(window.matchMedia).not.toHaveBeenCalled();
  });
});
