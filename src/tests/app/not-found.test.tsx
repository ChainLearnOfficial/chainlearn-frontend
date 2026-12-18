import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import RootNotFound from "@/app/not-found";
import DashboardNotFound from "@/app/dashboard/not-found";
import CoursesNotFound from "@/app/courses/not-found";
import CourseNotFound from "@/app/courses/[courseId]/not-found";
import CredentialsNotFound from "@/app/credentials/not-found";
import RewardsNotFound from "@/app/rewards/not-found";
import VerifyNotFound from "@/app/verify/[credentialId]/not-found";

const pages = [
  ["root", RootNotFound],
  ["dashboard", DashboardNotFound],
  ["courses", CoursesNotFound],
  ["course detail", CourseNotFound],
  ["credentials", CredentialsNotFound],
  ["rewards", RewardsNotFound],
  ["verify", VerifyNotFound],
] as const;

describe.each(pages)("%s not-found page", (_name, Page) => {
  it("does not nest buttons inside links", () => {
    const { container } = render(<Page />);
    expect(container.querySelectorAll("a button, button a")).toHaveLength(0);
  });

  it("renders its actions as button-styled links", () => {
    render(<Page />);
    const links = screen.getAllByRole("link");
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const link of links) {
      expect(link).toHaveAttribute("href");
      expect(link.className).toContain("inline-flex");
      expect(link.className).toContain("rounded-lg");
    }
  });
});
