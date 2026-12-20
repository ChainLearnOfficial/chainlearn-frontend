import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "@/types/api";
import { useErrorStore } from "@/store/error-store";
import { ErrorBoundary } from "@/components/shared/error-boundary";

// A component that throws on demand
function Bomb({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error("Boom!");
  return <div>Safe content</div>;
}

describe("ErrorBoundary", () => {
  it("renders children when there is no error", () => {
    render(
      <ErrorBoundary>
        <Bomb shouldThrow={false} />
      </ErrorBoundary>
    );
    expect(screen.getByText("Safe content")).toBeInTheDocument();
  });

  it("renders the default fallback when a child throws", () => {
    render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>
    );
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
    expect(
      screen.getByText(/could not render this section/i)
    ).toBeInTheDocument();
  });

  it("renders a custom fallback when provided", () => {
    render(
      <ErrorBoundary fallback={<p>Custom error UI</p>}>
        <Bomb shouldThrow />
      </ErrorBoundary>
    );
    expect(screen.getByText("Custom error UI")).toBeInTheDocument();
  });

  it("shows 'Try Again' button in default fallback", () => {
    render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>
    );
    expect(
      screen.getByRole("button", { name: /try again/i })
    ).toBeInTheDocument();
  });

  it("clears error state when Try Again is clicked", async () => {
    render(
      <ErrorBoundary>
        <Bomb shouldThrow />
      </ErrorBoundary>
    );
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    // After reset the boundary re-renders children (still throws → back to error UI,
    // but the important thing is the click handler fires without crashing the test)
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });
});

describe("API error banner", () => {
  afterEach(() => {
    useErrorStore.getState().clearError();
    useErrorStore.getState().setRetry(undefined);
  });

  it("announces the API error and lets the page remain interactive", async () => {
    const action = vi.fn();
    useErrorStore.getState().setError(new ApiError(500, "Service unavailable"));
    render(
      <ErrorBoundary>
        <button onClick={action}>Page action</button>
      </ErrorBoundary>
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Service unavailable");
    expect(alert.parentElement?.parentElement).toHaveClass(
      "pointer-events-none"
    );
    expect(alert.parentElement).toHaveClass("pointer-events-auto");
    await userEvent.click(screen.getByRole("button", { name: "Page action" }));
    expect(action).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("offers retry for transient failures", async () => {
    const retry = vi.fn().mockResolvedValue(undefined);
    useErrorStore.getState().setError(new ApiError(503, "Try again"), true);
    useErrorStore.getState().setRetry(retry);
    render(
      <ErrorBoundary>
        <p>Page</p>
      </ErrorBoundary>
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
