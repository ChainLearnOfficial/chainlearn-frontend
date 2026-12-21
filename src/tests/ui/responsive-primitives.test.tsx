import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { CardTitle } from "@/components/ui/card";
import { PaginationControl } from "@/components/ui/pagination";

describe("Alert composition", () => {
  it("renders exactly one title and description and keeps its dismiss action", async () => {
    const dismiss = vi.fn();
    render(
      <Alert variant="warning" dismissible onDismiss={dismiss}>
        <AlertTitle>Connection delayed</AlertTitle>
        <AlertDescription>
          <p>Try again in a minute.</p>
        </AlertDescription>
      </Alert>
    );

    const alert = screen.getByRole("alert");
    expect(within(alert).getAllByRole("heading")).toHaveLength(1);
    expect(within(alert).getAllByText("Try again in a minute.")).toHaveLength(
      1
    );

    await userEvent.click(
      within(alert).getByRole("button", { name: "Dismiss alert" })
    );
    expect(dismiss).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("CardTitle", () => {
  it("defaults to level three and can fit different document outlines", () => {
    render(
      <>
        <h1>Catalog</h1>
        <CardTitle as="h2">Courses</CardTitle>
        <CardTitle>Foundations</CardTitle>
        <CardTitle as="h4">Requirements</CardTitle>
      </>
    );
    expect(
      screen.getByRole("heading", { level: 2, name: "Courses" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "Foundations" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 4, name: "Requirements" })
    ).toBeInTheDocument();
  });
});

describe("responsive pagination", () => {
  it("keeps current and boundary pages on mobile, with fewer number buttons", () => {
    const { container } = render(
      <PaginationControl
        currentPage={20}
        totalPages={100}
        onPageChange={vi.fn()}
      />
    );

    const compact = Array.from(
      container.querySelectorAll('li[class="sm:hidden"]')
    );
    const wide = Array.from(
      container.querySelectorAll('li[class="hidden sm:list-item"]')
    );
    const numbers = (items: Element[]) =>
      items.flatMap((item) => item.querySelector("button")?.textContent ?? []);

    expect(numbers(compact)).toEqual(["1", "20", "100"]);
    expect(numbers(wide)).toEqual(["1", "19", "20", "21", "100"]);
    expect(
      compact.filter((item) => item.querySelector('span[aria-hidden="true"]'))
    ).toHaveLength(2);
    expect(compact[2].querySelector("button")).toHaveAttribute(
      "aria-current",
      "page"
    );
  });

  it("keeps skipped pages reachable through the previous and next buttons", async () => {
    const onPageChange = vi.fn();
    const { rerender } = render(
      <PaginationControl
        currentPage={20}
        totalPages={100}
        onPageChange={onPageChange}
      />
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Go to next page" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Go to previous page" })
    );
    expect(onPageChange.mock.calls).toEqual([[21], [19]]);

    rerender(
      <PaginationControl
        currentPage={1}
        totalPages={100}
        onPageChange={onPageChange}
      />
    );
    expect(
      screen.getByRole("button", { name: "Go to previous page" })
    ).toBeDisabled();
    rerender(
      <PaginationControl
        currentPage={100}
        totalPages={100}
        onPageChange={onPageChange}
      />
    );
    expect(
      screen.getByRole("button", { name: "Go to next page" })
    ).toBeDisabled();
  });
});
