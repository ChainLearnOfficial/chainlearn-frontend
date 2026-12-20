import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, useTheme } from "./theme-provider";

function ThemeProbe() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="theme">{theme}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button type="button" onClick={() => setTheme("dark")}>
        dark
      </button>
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeProvider, useTheme } from "./theme-provider";

function TestConsumer() {
  const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
  return (
    <div>
      <div data-testid="theme">{theme}</div>
      <div data-testid="resolved">{resolvedTheme}</div>
      <button onClick={() => setTheme("light")}>Set Light</button>
      <button onClick={() => setTheme("dark")}>Set Dark</button>
      <button onClick={() => setTheme("system")}>Set System</button>
      <button onClick={toggleTheme}>Toggle</button>
    </div>
  );
}

function mockSystemDark() {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: query === "(prefers-color-scheme: dark)",
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
});

describe("ThemeProvider", () => {
  it("falls back to the system theme when localStorage read throws", () => {
    mockSystemDark();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId("theme").textContent).toBe("system");
    expect(screen.getByTestId("resolved").textContent).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("still applies theme changes when localStorage write throws", () => {
    mockSystemDark();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    fireEvent.click(screen.getByRole("button", { name: "dark" }));
    expect(screen.getByTestId("theme").textContent).toBe("dark");
    expect(screen.getByTestId("resolved").textContent).toBe("dark");
  });

  it("ignores invalid stored values", () => {
    mockSystemDark();
    vi.spyOn(Storage.prototype, "getItem").mockReturnValue("purple");

    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>
    );

    expect(screen.getByTestId("theme").textContent).toBe("system");
    expect(screen.getByTestId("resolved").textContent).toBe("dark");
describe("ThemeProvider", () => {
  let matchMediaMock: { matches: boolean; addEventListener: ReturnType<typeof vi.fn>; removeEventListener: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove("dark");

    matchMediaMock = {
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    };

    window.matchMedia = vi.fn().mockImplementation(() => matchMediaMock);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("throws error when useTheme is called outside provider", () => {
    // Suppress expected error output
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => {
      render(<TestConsumer />);
    }).toThrow("useTheme must be used within a ThemeProvider");

    spy.mockRestore();
  });

  it("defaults to system theme on mount", async () => {
    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("theme").textContent).toBe("system");
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });
  });

  it("applies dark class when resolved theme is dark", async () => {
    matchMediaMock.matches = true;

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
  });

  it("switches to light theme", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await user.click(screen.getByText("Set Light"));

    await waitFor(() => {
      expect(screen.getByTestId("theme").textContent).toBe("light");
      expect(screen.getByTestId("resolved").textContent).toBe("light");
      expect(document.documentElement.classList.contains("dark")).toBe(false);
    });
  });

  it("switches to dark theme", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await user.click(screen.getByText("Set Dark"));

    await waitFor(() => {
      expect(screen.getByTestId("theme").textContent).toBe("dark");
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
  });

  it("persists theme preference to localStorage", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await user.click(screen.getByText("Set Dark"));

    await waitFor(() => {
      expect(localStorage.getItem("chainlearn-theme")).toBe("dark");
    });
  });

  it("reads persisted theme on mount", async () => {
    localStorage.setItem("chainlearn-theme", "dark");

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId("theme").textContent).toBe("dark");
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });
  });

  it("toggles between light and dark", async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    // Initial state is light
    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });

    // Toggle to dark
    await user.click(screen.getByText("Toggle"));
    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
    });

    // Toggle back to light
    await user.click(screen.getByText("Toggle"));
    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });
  });

  it("follows OS preference when theme is system", async () => {
    const user = userEvent.setup();
    matchMediaMock.matches = false;

    render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    // Set to dark, then back to system
    await user.click(screen.getByText("Set Dark"));
    await user.click(screen.getByText("Set System"));

    await waitFor(() => {
      expect(screen.getByTestId("theme").textContent).toBe("system");
      expect(screen.getByTestId("resolved").textContent).toBe("light");
    });

    // Simulate OS preference change
    matchMediaMock.matches = true;
    const changeHandler = matchMediaMock.addEventListener.mock.calls.find(
      (call) => call[0] === "change"
    )?.[1];

    if (changeHandler) {
      changeHandler({ matches: true } as MediaQueryListEvent);
    }

    await waitFor(() => {
      expect(screen.getByTestId("resolved").textContent).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });
  });

  it("cleans up media query listener on unmount", async () => {
    const { unmount } = render(
      <ThemeProvider>
        <TestConsumer />
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(matchMediaMock.addEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });

    unmount();

    await waitFor(() => {
      expect(matchMediaMock.removeEventListener).toHaveBeenCalledWith(
        "change",
        expect.any(Function)
      );
    });
  });
});
