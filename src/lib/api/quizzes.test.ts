import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateQuiz, getQuiz, getQuizAttempts, submitQuiz } from "./quizzes";
import type { Quiz, QuizAttempt, QuizSubmission } from "@/types/quiz";

vi.mock("./client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
  requireApiData: vi.fn((data: unknown) => {
    if (data === null) {
      throw new Error("The API returned an empty response body.");
    }
    return data;
  }),
}));

vi.mock("./auth", () => ({
  getValidToken: vi.fn(),
}));

import { apiClient, requireApiData } from "./client";
import { getValidToken } from "./auth";

const mockGet = vi.mocked(apiClient.get);
const mockPost = vi.mocked(apiClient.post);
const mockRequireApiData = vi.mocked(requireApiData);
const mockGetValidToken = vi.mocked(getValidToken);

const sampleQuiz: Quiz = {
  id: "q1",
  courseId: "c1",
  moduleId: "m1",
  title: "Intro Quiz",
  questions: [],
  passingScore: 70,
  rewardTokenAmount: 10,
};

const sampleAttempt: QuizAttempt = {
  id: "a1",
  quizId: "q1",
  userId: "u1",
  answers: [{ questionId: "1", selectedOptionId: "opt-1", isCorrect: true }],
  score: 90,
  passed: true,
  startedAt: "2026-01-01T00:00:00.000Z",
  completedAt: "2026-01-01T00:05:00.000Z",
  rewardClaimed: false,
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGetValidToken.mockResolvedValue("valid-jwt");
});

describe("quizzes API", () => {
  describe("getQuiz", () => {
    it("fetches a quiz by course ID", async () => {
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: sampleQuiz, success: true });

      const result = await getQuiz("c1", "jwt", signal);

      expect(result).toEqual(sampleQuiz);
      expect(mockGet).toHaveBeenCalledWith("/courses/c1/quiz", "jwt", signal);
      expect(mockRequireApiData).toHaveBeenCalledWith(sampleQuiz);
    });

    it("works without JWT", async () => {
      mockGet.mockResolvedValue({ data: sampleQuiz, success: true });

      await getQuiz("c1");

      expect(mockGet).toHaveBeenCalledWith(
        "/courses/c1/quiz",
        undefined,
        undefined
      );
    });

    it("encodes courseId in the path", async () => {
      mockGet.mockResolvedValue({ data: sampleQuiz, success: true });

      await getQuiz("course/1?a=b");

      expect(mockGet).toHaveBeenCalledWith(
        "/courses/course%2F1%3Fa%3Db/quiz",
        undefined,
        undefined
      );
    });

    it("throws on blank courseId without calling API", async () => {
      await expect(getQuiz("   ")).rejects.toThrow(
        "courseId must be a non-empty path identifier."
      );
      expect(mockGet).not.toHaveBeenCalled();
    });

    it("throws when quiz not found", async () => {
      mockGet.mockRejectedValue(new Error("404"));
      await expect(getQuiz("bad")).rejects.toThrow("404");
    });
  });

  describe("generateQuiz", () => {
    it("generates a quiz with the valid token and parameters", async () => {
      const signal = new AbortController().signal;
      const params = {
        courseId: "c1",
        moduleId: "m1",
        questionCount: 5,
        questionTypes: ["multiple-choice", "true-false"] as (
          "multiple-choice" | "true-false"
        )[],
      };
      mockPost.mockResolvedValue({ data: sampleQuiz, success: true });

      const result = await generateQuiz(params, "fallback-jwt", signal);

      expect(result).toEqual(sampleQuiz);
      expect(mockPost).toHaveBeenCalledWith(
        "/quizzes/generate",
        params,
        "valid-jwt",
        signal
      );
      expect(mockRequireApiData).toHaveBeenCalledWith(sampleQuiz);
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockPost.mockResolvedValue({ data: sampleQuiz, success: true });

      await generateQuiz({ courseId: "c1" }, "fallback-jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/quizzes/generate",
        { courseId: "c1" },
        "fallback-jwt",
        undefined
      );
    });

    it("throws on empty response body", async () => {
      mockPost.mockResolvedValue({ data: null, success: true });
      await expect(generateQuiz({ courseId: "c1" }, "jwt")).rejects.toThrow(
        "The API returned an empty response body."
      );
    });

    it("throws on API error", async () => {
      mockPost.mockRejectedValue(new Error("generation failed"));
      await expect(generateQuiz({ courseId: "c1" }, "jwt")).rejects.toThrow(
        "generation failed"
      );
    });
  });

  describe("submitQuiz", () => {
    const submission: QuizSubmission = {
      quizId: "q1",
      answers: [{ questionId: "1", selectedOptionId: "opt-1" }],
    };

    it("submits answers and returns attempt", async () => {
      const signal = new AbortController().signal;
      mockPost.mockResolvedValue({ data: sampleAttempt, success: true });

      const result = await submitQuiz(submission, "fallback-jwt", signal);

      expect(result).toEqual(sampleAttempt);
      expect(mockPost).toHaveBeenCalledWith(
        "/quizzes/q1/submit",
        submission,
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockPost.mockResolvedValue({ data: sampleAttempt, success: true });

      await submitQuiz(submission, "fallback-jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/quizzes/q1/submit",
        submission,
        "fallback-jwt",
        undefined
      );
    });

    it("encodes quizId in the path", async () => {
      mockPost.mockResolvedValue({ data: sampleAttempt, success: true });

      await submitQuiz({ quizId: "q/1", answers: [] }, "jwt");

      expect(mockPost).toHaveBeenCalledWith(
        "/quizzes/q%2F1/submit",
        { quizId: "q/1", answers: [] },
        "valid-jwt",
        undefined
      );
    });

    it("throws on invalid submission", async () => {
      mockPost.mockRejectedValue(new Error("bad request"));
      await expect(
        submitQuiz({ quizId: "q1", answers: [] }, "jwt")
      ).rejects.toThrow("bad request");
    });
  });

  describe("getQuizAttempts", () => {
    it("fetches past attempts for a quiz", async () => {
      const signal = new AbortController().signal;
      mockGet.mockResolvedValue({ data: [sampleAttempt], success: true });

      const result = await getQuizAttempts("q1", "fallback-jwt", signal);

      expect(result).toEqual([sampleAttempt]);
      expect(mockGet).toHaveBeenCalledWith(
        "/quizzes/q1/attempts",
        "valid-jwt",
        signal
      );
    });

    it("falls back to provided jwt when getValidToken returns null", async () => {
      mockGetValidToken.mockResolvedValue(null);
      mockGet.mockResolvedValue({ data: [sampleAttempt], success: true });

      await getQuizAttempts("q1", "fallback-jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/quizzes/q1/attempts",
        "fallback-jwt",
        undefined
      );
    });

    it("encodes quizId in the path", async () => {
      mockGet.mockResolvedValue({ data: [], success: true });

      await getQuizAttempts("q/1?x", "jwt");

      expect(mockGet).toHaveBeenCalledWith(
        "/quizzes/q%2F1%3Fx/attempts",
        "valid-jwt",
        undefined
      );
    });

    it("throws on unauthorized", async () => {
      mockGet.mockRejectedValue(new Error("401"));
      await expect(getQuizAttempts("q1", "bad")).rejects.toThrow("401");
    });
  });
});
