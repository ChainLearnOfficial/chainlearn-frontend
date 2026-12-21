import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuizInterface } from "@/components/course/quiz-interface";
import type { Quiz, QuizAttempt } from "@/types/quiz";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock("@/store/course-store", () => ({
  useCourseStore: (selector: (s: { currentCourse: null }) => unknown) =>
    selector({ currentCourse: null }),
}));

const sampleQuiz: Quiz = {
  id: "quiz-1",
  moduleId: "mod-1",
  title: "Soroban Basics Quiz",
  passingScore: 70,
  rewardTokenAmount: 25,
  questions: [
    {
      id: "q1",
      text: "What language are Soroban contracts written in?",
      options: [
        { id: "q1-a", text: "Rust" },
        { id: "q1-b", text: "Python" },
      ],
      correctOptionId: "q1-a",
      explanation: "Soroban smart contracts compile from Rust to WASM.",
    },
    {
      id: "q2",
      text: "What is the base unit of XLM?",
      options: [
        { id: "q2-a", text: "Wei" },
        { id: "q2-b", text: "Stroop" },
      ],
      correctOptionId: "q2-b",
      explanation: "1 XLM equals 10,000,000 stroops.",
    },
  ],
};

const passingAttempt: QuizAttempt = {
  id: "attempt-1",
  quizId: "quiz-1",
  userId: "user-1",
  score: 100,
  passed: true,
  rewardClaimed: true,
  completedAt: "2026-01-01T00:00:00Z",
  answers: [
    { questionId: "q1", selectedOptionId: "q1-a", isCorrect: true },
    { questionId: "q2", selectedOptionId: "q2-b", isCorrect: true },
  ],
};

describe("QuizInterface", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state when quiz has no questions", () => {
    render(
      <QuizInterface
        quiz={{ ...sampleQuiz, questions: [] }}
        courseId="course-1"
        onSubmit={vi.fn()}
      />
    );
    expect(screen.getByText("No Questions")).toBeInTheDocument();
    expect(screen.getByText("This quiz has no questions yet.")).toBeInTheDocument();
  });

  it("renders first question, progress bar, and dot navigation", () => {
    render(
      <QuizInterface quiz={sampleQuiz} courseId="course-1" onSubmit={vi.fn()} />
    );
    expect(screen.getByText("Soroban Basics Quiz")).toBeInTheDocument();
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();
    expect(
      screen.getByText("What language are Soroban contracts written in?")
    ).toBeInTheDocument();
    expect(screen.getByText("0/2 answered")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "50");
  });

  it("allows selecting answers and navigating between questions", async () => {
    const user = userEvent.setup();
    render(
      <QuizInterface quiz={sampleQuiz} courseId="course-1" onSubmit={vi.fn()} />
    );

    const nextBtn = screen.getByRole("button", { name: "Next question" });
    expect(nextBtn).toBeDisabled();

    await user.click(screen.getByRole("radio", { name: "Rust" }));
    expect(screen.getByText("1/2 answered")).toBeInTheDocument();
    expect(nextBtn).toBeEnabled();

    await user.click(nextBtn);
    expect(screen.getByText("Question 2 of 2")).toBeInTheDocument();
    expect(screen.getByText("What is the base unit of XLM?")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Previous question" }));
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();

    // Jump via dot tab
    await user.click(screen.getByRole("tab", { name: /Question 2/ }));
    expect(screen.getByText("Question 2 of 2")).toBeInTheDocument();
  });

  it("cycles the radio selection with arrows and keeps one tab stop", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <QuizInterface quiz={sampleQuiz} courseId="course-1" onSubmit={onSubmit} />
    );
    const rust = screen.getByRole("radio", { name: "Rust" });
    const python = screen.getByRole("radio", { name: "Python" });
    await user.tab();
    await user.tab();
    await user.tab();
    expect(rust).toHaveFocus();
    expect(rust).not.toBeChecked();
    expect(python.tabIndex).toBe(-1);

    await user.keyboard("{ArrowUp}");
    expect(python).toHaveFocus();
    expect(python).toBeChecked();
    expect(rust.tabIndex).toBe(-1);
    await user.keyboard("{ArrowDown}");
    expect(rust).toHaveFocus();
    expect(rust).toBeChecked();
    await user.keyboard("{ArrowRight}");
    expect(python).toHaveFocus();
    expect(python).toBeChecked();
    await user.keyboard("{ArrowLeft}");
    expect(rust).toHaveFocus();
    expect(rust).toBeChecked();

    await user.tab();
    expect(screen.getByRole("button", { name: "Next question" })).toHaveFocus();
    await user.tab({ shift: true });
    expect(rust).toHaveFocus();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits answers, shows loading state, and renders ResultsScreen on success", async () => {
    const user = userEvent.setup();
    let resolveSubmit!: (attempt: QuizAttempt) => void;
    const onSubmit = vi.fn(
      () =>
        new Promise<QuizAttempt>((resolve) => {
          resolveSubmit = resolve;
        })
    );

    render(
      <QuizInterface quiz={sampleQuiz} courseId="course-1" onSubmit={onSubmit} />
    );

    await user.click(screen.getByRole("radio", { name: "Rust" }));
    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("radio", { name: "Stroop" }));

    const submitBtn = screen.getByRole("button", { name: "Submit quiz" });
    expect(submitBtn).toBeEnabled();
    await user.click(submitBtn);

    expect(screen.getByText("Submitting...")).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({ q1: "q1-a", q2: "q2-b" });

    resolveSubmit(passingAttempt);
    await waitFor(() => {
      expect(screen.getByText("Well done!")).toBeInTheDocument();
    });
  });

  it("displays an error alert when submission rejects and allows retry", async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce(passingAttempt);

    render(
      <QuizInterface quiz={sampleQuiz} courseId="course-1" onSubmit={onSubmit} />
    );

    await user.click(screen.getByRole("radio", { name: "Rust" }));
    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("radio", { name: "Stroop" }));
    await user.click(screen.getByRole("button", { name: "Submit quiz" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Network error");
    });

    await user.click(screen.getByRole("button", { name: "Submit quiz" }));
    await waitFor(() => {
      expect(screen.getByText("Well done!")).toBeInTheDocument();
    });
  });

  it("renders time limit badge when timeLimitMinutes is set and resets on retry", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const failedAttempt: QuizAttempt = {
      ...passingAttempt,
      passed: false,
      score: 50,
      rewardClaimed: false,
    };
    const onSubmit = vi.fn().mockResolvedValue(failedAttempt);

    render(
      <QuizInterface
        quiz={{ ...sampleQuiz, timeLimitMinutes: 5 }}
        courseId="course-1"
        onSubmit={onSubmit}
        onRetry={onRetry}
      />
    );

    expect(screen.getByText("5m")).toBeInTheDocument();
    expect(screen.getByText("5:00")).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: "Rust" }));
    await user.click(screen.getByRole("button", { name: "Next question" }));
    await user.click(screen.getByRole("radio", { name: "Wei" }));
    await user.click(screen.getByRole("button", { name: "Submit quiz" }));

    await waitFor(() => {
      expect(screen.getByText("Keep going!")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Question 1 of 2")).toBeInTheDocument();
    expect(screen.getByText("0/2 answered")).toBeInTheDocument();
  });
});
