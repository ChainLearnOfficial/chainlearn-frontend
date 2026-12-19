import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import GlobalError from "./global-error";

describe("GlobalError", () => {
  it("renders error heading", () => {
    const error = new Error("Test error");
    const reset = vi.fn();

    render(<GlobalError error={error} reset={reset} />);

    expect(
      screen.getByRole("heading", { name: /something went wrong/i })
    ).toBeInTheDocument();
  });

  it("renders error message", () => {
    const error = new Error("Test error");
    const reset = vi.fn();

    render(<GlobalError error={error} reset={reset} />);

    expect(
      screen.getByText(/an unexpected error occurred in the application/i)
    ).toBeInTheDocument();
  });

  it("calls reset when Try Again button is clicked", async () => {
    const user = userEvent.setup();
    const error = new Error("Test error");
    const reset = vi.fn();

    render(<GlobalError error={error} reset={reset} />);

    const button = screen.getByRole("button", { name: /try again/i });
    await user.click(button);

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("includes html and body tags", () => {
    const error = new Error("Test error");
    const reset = vi.fn();

    const { container } = render(<GlobalError error={error} reset={reset} />);

    // The component should render html and body tags
    const html = container.querySelector("html");
    const body = container.querySelector("body");

    expect(html).toBeInTheDocument();
    expect(body).toBeInTheDocument();
  });

  it("displays error details in development mode", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    const error = new Error("Test error message");
    const reset = vi.fn();

    render(<GlobalError error={error} reset={reset} />);

    expect(screen.getByText("Error Details")).toBeInTheDocument();
    expect(screen.getByText("Test error message")).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });

  it("displays error digest when available", () => {
    const originalEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "development";

    const error = Object.assign(new Error("Test error"), {
      digest: "abc123",
    });
    const reset = vi.fn();

    render(<GlobalError error={error} reset={reset} />);

    expect(screen.getByText(/Error Digest: abc123/i)).toBeInTheDocument();

    process.env.NODE_ENV = originalEnv;
  });
});
