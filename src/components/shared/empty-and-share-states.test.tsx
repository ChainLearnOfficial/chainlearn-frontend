import { fireEvent, render, screen, within } from "@testing-library/react";
import { BookOpen } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { ModuleList } from "@/components/course/module-list";
import { EmptyState } from "./empty-state";
import { LeaderboardTable } from "./leaderboard-table";
import { ShareButton } from "./share-button";

vi.mock("@/components/credentials/qr-code", () => ({
  QrCode: () => null,
}));

describe("empty and share states", () => {
  it("announces the empty course module list and restores available modules", () => {
    const { rerender } = render(<ModuleList courseId="course" modules={[]} />);

    expect(screen.getByRole("status")).toHaveTextContent("No modules yet");
    expect(
      screen.queryByRole("list", { name: "Module list" })
    ).not.toBeInTheDocument();

    rerender(
      <ModuleList
        courseId="course"
        modules={[
          {
            id: "intro",
            courseId: "course",
            title: "Introduction",
            description: "",
            order: 1,
            contentType: "text",
            content: "",
            estimatedMinutes: 5,
          },
        ]}
      />
    );

    expect(screen.queryByText("No modules yet")).not.toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Module list" });
    expect(within(list).getByRole("listitem")).toHaveAttribute(
      "href",
      "/courses/course/modules/intro"
    );
  });

  it.each([false, true])(
    "shows a useful leaderboard empty state (compact: %s)",
    (compact) => {
      const { rerender } = render(
        <LeaderboardTable entries={[]} compact={compact} />
      );

      expect(screen.getByRole("status")).toHaveTextContent("No rankings yet");
      expect(screen.queryByRole("table")).not.toBeInTheDocument();

      rerender(
        <LeaderboardTable
          entries={[{ id: "learner", name: "Ada", score: 10 }]}
          compact={compact}
        />
      );

      expect(screen.queryByRole("status")).not.toBeInTheDocument();
      expect(
        within(screen.getByRole("table", { name: "Leaderboard" })).getByText(
          "Ada"
        )
      ).toBeInTheDocument();
    }
  );

  it("hides the decorative empty state icon while keeping the message", () => {
    render(<EmptyState icon={BookOpen} title="Nothing here" />);

    const status = screen.getByRole("status");
    expect(status).toHaveTextContent("Nothing here");
    expect(status.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("gives the share URL an accessible name in the fallback dialog", () => {
    render(<ShareButton url="https://example.com/courses/stellar" />);

    fireEvent.click(screen.getByRole("button", { name: "Share" }));

    const dialog = screen.getByRole("dialog", { name: "Share link" });
    const url = within(dialog).getByRole("textbox", { name: "Share URL" });
    expect(url).toHaveValue("https://example.com/courses/stellar");
    expect(url).toHaveAttribute("readonly");
  });
});
