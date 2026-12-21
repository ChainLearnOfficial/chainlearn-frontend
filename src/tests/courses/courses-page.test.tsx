import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import CoursesPage from "@/app/courses/page";

vi.mock("@/lib/hooks/use-courses", () => ({
  useEnrollments: () => ({ enrollments: [] }),
  useInfiniteCourses: () => ({
    courses: [],
    hasMore: false,
    loading: false,
    loadingMore: false,
    error: null,
    loadMore: vi.fn(),
    total: 0,
  }),
}));

vi.mock("@/store/course-store", () => ({
  useCourseStore: (selector: (s: { progress: Record<string, never> }) => unknown) =>
    selector({ progress: {} }),
}));

describe("CoursesPage '/' search keyboard shortcut", () => {
  it("focuses the search input when '/' is pressed outside of an input", () => {
    render(<CoursesPage />);

    const searchInput = screen.getByLabelText("Search courses");
    expect(searchInput).not.toHaveFocus();

    fireEvent.keyDown(window, { key: "/" });

    expect(searchInput).toHaveFocus();
  });

  it("does not steal focus when '/' is pressed inside another input or textarea", () => {
    render(
      <div>
        <input aria-label="Other input" />
        <textarea aria-label="Other textarea" />
        <CoursesPage />
      </div>
    );

    const otherInput = screen.getByLabelText("Other input");
    const otherTextarea = screen.getByLabelText("Other textarea");
    const searchInput = screen.getByLabelText("Search courses");

    otherInput.focus();
    fireEvent.keyDown(otherInput, { key: "/" });
    expect(otherInput).toHaveFocus();
    expect(searchInput).not.toHaveFocus();

    otherTextarea.focus();
    fireEvent.keyDown(otherTextarea, { key: "/" });
    expect(otherTextarea).toHaveFocus();
    expect(searchInput).not.toHaveFocus();
  });
});
