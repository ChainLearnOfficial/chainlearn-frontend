import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ResultsScreen } from "@/components/course/results-screen";
import type { Quiz, QuizAttempt } from "@/types/quiz";
import type { Course } from "@/types/course";

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

let mockCourse: Course | null = null;

vi.mock("@/store/course-store", () => ({
  useCourseStore: (selector: (s: { currentCourse: Course | null }) => unknown) =>
    selector({ currentCourse: mockCourse }),
}));

const quiz: Quiz = {
  id: "quiz-1",
  moduleId: "mod-1",
  title: "Stellar Accounts",
  passingScore: 70,
  rewardTokenAmount: 50,
  questions: [
    {
      id: "q1",
      text: "Which prefix do Stellar public keys use?",
      options: [
        { id: "a", text: "G" },
        { id: "b", text: "S" },
      ],
      correctOptionId: "a",
      explanation: "Public keys start with G; secret seeds start with S.",
    },
    {
      id: "q2",
      text: "Which prefix do contract IDs use?",
      options: [
        { id: "a", text: "G" },
        { id: "b", text: "C" },
      ],
      correctOptionId: "b",
      explanation: "Soroban contract IDs start with C.",
    },
  ],
};

const passedAttempt: QuizAttempt = {
  id: "att-1",
  quizId: "quiz-1",
  userId: "u1",
  score: 100,
  passed: true,
  rewardClaimed: true,
  completedAt: "2026-01-01T00:00:00Z",
  answers: [
    { questionId: "q1", selectedOptionId: "a", isCorrect: true },
    { questionId: "q2", selectedOptionId: "b", isCorrect: true },
  ],
};

const failedAttempt: QuizAttempt = {
  id: "att-2",
  quizId: "quiz-1",
  userId: "u1",
  score: 50,
  passed: false,
  rewardClaimed: false,
  completedAt: "2026-01-01T00:00:00Z",
  answers: [
    { questionId: "q1", selectedOptionId: "a", isCorrect: true },
    { questionId: "q2", selectedOptionId: "a", isCorrect: false },
  ],
};

describe("ResultsScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCourse = null;
  });

  it("renders passed state with score, reward banner, and Back to course link when no next module", () => {
    render(
      <ResultsScreen
        quiz={quiz}
        attempt={passedAttempt}
        courseId="course-1"
        onRetry={vi.fn()}
      />
    );

    expect(screen.getByText("Passed")).toBeInTheDocument();
    expect(screen.getByText("Well done!")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("2 / 2 correct")).toBeInTheDocument();
    expect(screen.getByText("Passing score: 70%")).toBeInTheDocument();
    expect(screen.getByText("+50 LEARN tokens sent to your wallet")).toBeInTheDocument();

    const backLink = screen.getByRole("link", { name: /Back to course/i });
    expect(backLink).toHaveAttribute("href", "/courses/course-1");
  });

  it("navigates to the next module when Continue to next module is clicked", async () => {
    const user = userEvent.setup();
    mockCourse = {
      id: "course-1",
      title: "Stellar 101",
      description: "Basics",
      difficulty: "beginner",
      category: "Blockchain",
      estimatedHours: 2,
      totalModules: 2,
      enrolledCount: 10,
      rewardTokenAmount: 100,
      createdAt: "2026-01-01T00:00:00Z",
      modules: [
        {
          id: "mod-1",
          courseId: "course-1",
          title: "Module 1",
          description: "Intro",
          contentType: "interactive",
          estimatedMinutes: 10,
          order: 1,
        },
        {
          id: "mod-2",
          courseId: "course-1",
          title: "Module 2",
          description: "Next",
          contentType: "text",
          estimatedMinutes: 15,
          order: 2,
        },
      ],
    };

    render(
      <ResultsScreen
        quiz={quiz}
        attempt={passedAttempt}
        courseId="course-1"
        onRetry={vi.fn()}
      />
    );

    await user.click(screen.getByRole("button", { name: /Continue to next module/i }));
    expect(mockPush).toHaveBeenCalledWith("/courses/course-1/modules/mod-2");
    expect(screen.getByRole("link", { name: /Back to course/i })).toHaveAttribute(
      "href",
      "/courses/course-1"
    );
  });

  it("renders failed state with per-question feedback, explanation, and Try again action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ResultsScreen
        quiz={quiz}
        attempt={failedAttempt}
        courseId="course-1"
        onRetry={onRetry}
      />
    );

    expect(screen.getByText("Failed")).toBeInTheDocument();
    expect(screen.getByText("Keep going!")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 correct")).toBeInTheDocument();
    expect(screen.queryByText(/LEARN tokens sent to your wallet/)).not.toBeInTheDocument();

    // Incorrect question shows user's answer, correct answer, and explanation
    expect(screen.getByText("Correct answer:")).toBeInTheDocument();
    expect(screen.getByText("Soroban contract IDs start with C.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /Back to course/i })).toHaveAttribute(
      "href",
      "/courses/course-1"
    );
  });
});
