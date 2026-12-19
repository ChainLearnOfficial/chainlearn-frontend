import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ModuleList } from "@/components/course/module-list";
import type { Module } from "@/types/course";

const modules: Module[] = [
  {
    id: "mod-1",
    courseId: "course-1",
    title: "Introduction",
    description: "Getting started",
    contentType: "video",
    estimatedMinutes: 10,
    order: 1,
    isCompleted: true,
  },
  {
    id: "mod-2",
    courseId: "course-1",
    title: "Smart Contracts",
    description: "Soroban deep dive",
    contentType: "interactive",
    estimatedMinutes: 20,
    order: 2,
  },
  {
    id: "mod-3",
    courseId: "course-1",
    title: "Deployment",
    description: "Mainnet launch",
    contentType: "text",
    estimatedMinutes: 15,
    order: 3,
  },
];

describe("ModuleList", () => {
  it("renders empty state when modules array is empty", () => {
    render(<ModuleList courseId="course-1" modules={[]} />);
    expect(screen.getByText("Course Modules (0)")).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Module list" })).toBeEmptyDOMElement();
  });

  it("renders modules sorted by order with completion, current, and locked states", () => {
    render(
      <ModuleList
        courseId="course-1"
        modules={[modules[2], modules[0], modules[1]]}
        currentModuleId="mod-2"
      />
    );

    expect(screen.getByText("Course Modules (3)")).toBeInTheDocument();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);

    // Module 1: completed -> link
    expect(items[0]).toHaveAttribute("href", "/courses/course-1/modules/mod-1");
    expect(screen.getByLabelText("Completed module")).toBeInTheDocument();

    // Module 2: current -> link with aria-current="step"
    expect(items[1]).toHaveAttribute("href", "/courses/course-1/modules/mod-2");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(screen.getByLabelText("Current module in progress")).toBeInTheDocument();

    // Module 3: locked (mod-2 not completed) -> non-link div
    expect(items[2].tagName).toBe("DIV");
    expect(items[2]).not.toHaveAttribute("href");
    expect(screen.getByLabelText("Locked module")).toBeInTheDocument();
  });

  it("unlocks the next module when previous module is in completedModuleIds", () => {
    render(
      <ModuleList
        courseId="course-1"
        modules={modules}
        completedModuleIds={["mod-1", "mod-2"]}
      />
    );

    const items = screen.getAllByRole("listitem");
    expect(items[2]).toHaveAttribute("href", "/courses/course-1/modules/mod-3");
    expect(screen.getByLabelText("Module not started")).toBeInTheDocument();
  });

  it("renders Video and Quiz content-type badges", () => {
    render(<ModuleList courseId="course-1" modules={modules} />);

    expect(screen.getByLabelText("Video content")).toHaveTextContent("Video");
    expect(screen.getByLabelText("Quiz available")).toHaveTextContent("Quiz");
  });
});
