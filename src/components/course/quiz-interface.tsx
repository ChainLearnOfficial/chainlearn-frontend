"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { cn } from "@/lib/utils/cn";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Clock, ChevronLeft, ChevronRight } from "lucide-react";
import type { KeyboardEvent } from "react";
import type { Quiz, QuizAttempt } from "@/types/quiz";
import { EmptyState } from "@/components/shared/empty-state";
import { ResultsScreen } from "@/components/course/results-screen";

interface QuizInterfaceProps {
  quiz: Quiz;
  courseId: string;
  onSubmit: (answers: Record<string, string>) => Promise<QuizAttempt>;
  onRetry?: () => void;
  className?: string;
}

export function QuizInterface({
  quiz,
  courseId,
  onSubmit,
  onRetry,
  className,
}: QuizInterfaceProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /**
   * Shared submit path for manual and time-limit submissions.
   *
   * submittedRef is set here, synchronously before any await, so a manual
   * click and the auto-submit effect cannot both fire onSubmit (#684). It is
   * re-armed on failure so the learner can retry.
   */
  const runSubmit = useCallback(
    async (autoSubmitted: boolean) => {
      if (submitting || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      try {
        const result = await onSubmit(answers);
        setAttempt(result);
      } catch (err) {
        setSubmitError(
          autoSubmitted
            ? "Time expired and the automatic submission failed. Submit again."
            : err instanceof Error
              ? err.message
              : "Submission failed. Please try again."
        );
        submittedRef.current = false;
      } finally {
        setSubmitting(false);
      }
    },
    [answers, onSubmit, submitting]
  );

  // #499/#684 - Run the countdown while the quiz has a time limit.
  useEffect(() => {
    if (!quiz.timeLimitMinutes || attempt || timeExpired) return;

    const totalSeconds = quiz.timeLimitMinutes * 60;
    setTimeRemaining(totalSeconds);

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null || prev <= 0) return prev;
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [quiz.timeLimitMinutes, attempt, timeExpired]);

  // Flip the expired flag when the countdown bottoms out. Submission
  // bookkeeping lives only in the submit path (#684).
  useEffect(() => {
    if (timeRemaining === 0 && !timeExpired) setTimeExpired(true);
  }, [timeRemaining, timeExpired]);

  // #499/#684 - Auto-submit with whatever answers exist when time expires.
  useEffect(() => {
    if (!timeExpired || submittedRef.current || attempt || submitting) return;
    void runSubmit(true);
  }, [timeExpired, attempt, submitting, runSubmit]);

  // #499 â€” Format time as MM:SS
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  if (!question) {
    return (
      <EmptyState
        className={cn("max-w-2xl mx-auto", className)}
        title="No Questions"
        description="This quiz has no questions yet."
      />
    );
  }

  const selectOption = (questionId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionId }));
  };

  const handleOptionKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    optionIndex: number
  ) => {
    const { key, currentTarget } = event;
    if (!["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft"].includes(key))
      return;

    event.preventDefault();
    const options = question.options;
    const direction = key === "ArrowRight" || key === "ArrowDown" ? 1 : -1;
    const nextIndex =
      (optionIndex + direction + options.length) % options.length;
    const radios =
      currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
        'button[role="radio"]'
      );
    selectOption(question.id, options[nextIndex].id);
    radios?.[nextIndex]?.focus();
  };

  const handleSubmit = () => {
    void runSubmit(false);
  };

  const handleRetry = () => {
    setAnswers({});
    setAttempt(null);
    setCurrentIndex(0);
    setSubmitError(null);
    // Re-arm the timer and the auto-submit path (#684).
    submittedRef.current = false;
    setTimeExpired(false);
    setTimeRemaining(
      quiz.timeLimitMinutes ? quiz.timeLimitMinutes * 60 : null
    );
    // Delegate to parent if provided (remounts via key); otherwise local reset suffices.
    onRetry?.();
  };

  // â”€â”€ Results view â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  if (attempt) {
    return (
      <ResultsScreen
        quiz={quiz}
        attempt={attempt}
        courseId={courseId}
        onRetry={handleRetry}
        className={className}
      />
    );
  }

  // â”€â”€ Question view â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  return (
    <Card className={cn("max-w-2xl mx-auto", className)}>
      <CardHeader className="pb-3">
        {/* Title row */}
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-semibold text-gray-900 dark:text-gray-100 truncate">
            {quiz.title}
          </CardTitle>
          <div className="flex items-center gap-3 flex-shrink-0 ml-3">
            {/* #499 â€” Show time remaining when quiz has time limit */}
            {timeRemaining !== null && !attempt && (
              <span
                className={cn(
                  "flex items-center gap-1 text-sm font-medium",
                  timeRemaining <= 60
                    ? "text-red-600 animate-pulse"
                    : "text-gray-600"
                )}
              >
                <Clock className="h-4 w-4" />
                {formatTime(timeRemaining)}
              </span>
            )}
            {quiz.timeLimitMinutes && (
              <span className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {quiz.timeLimitMinutes}m
              </span>
            )}
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {answeredCount}/{questions.length} answered
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div
          className="h-1.5 w-full rounded-full bg-gray-100 dark:bg-gray-800 mt-3"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progressPercent}
          aria-label={`Question ${currentIndex + 1} of ${questions.length}`}
        >
          <div
            className="h-full rounded-full bg-primary-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Question dot navigation */}
        <div
          className="flex items-center gap-1.5 flex-wrap mt-3"
          role="tablist"
          aria-label="Question navigation"
        >
          {questions.map((q, i) => {
            const isAnswered = Boolean(answers[q.id]);
            const isCurrent = i === currentIndex;
            return (
              <button
                key={q.id}
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Question ${i + 1}${isAnswered ? ", answered" : ""}`}
                onClick={() => setCurrentIndex(i)}
                className={cn(
                  "h-2.5 w-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
                  isCurrent
                    ? "bg-primary-500 scale-125"
                    : isAnswered
                      ? "bg-primary-300 dark:bg-primary-700 hover:bg-primary-400"
                      : "bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600"
                )}
              />
            );
          })}
        </div>
      </CardHeader>

      <CardContent className="space-y-6 p-4 sm:p-6 pt-2 sm:pt-2">
        {/* Question counter + text */}
        <div aria-live="polite">
          <p className="text-xs font-medium text-gray-400 dark:text-gray-500 mb-2 uppercase tracking-wide">
            Question {currentIndex + 1} of {questions.length}
          </p>
          <p className="text-lg font-medium text-gray-900 dark:text-gray-100 leading-snug">
            {question.text}
          </p>
        </div>

        {/* Answer options */}
        <div className="space-y-2" role="radiogroup" aria-label={question.text}>
          {question.options.map((option, optionIndex) => {
            const isSelected = answers[question.id] === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={
                  isSelected || (!answers[question.id] && optionIndex === 0)
                    ? 0
                    : -1
                }
                onKeyDown={(event) => handleOptionKeyDown(event, optionIndex)}
                onClick={() => selectOption(question.id, option.id)}
              disabled={timeExpired || submitting}
                className={cn(
                  "w-full text-left rounded-lg border px-4 py-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
                  isSelected
                    ? "border-primary-500 bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:border-primary-500 dark:text-primary-200"
                    : "border-gray-200 dark:border-gray-700 hover:border-gray-300 hover:bg-gray-50 dark:hover:border-gray-600 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                )}
              >
                <span className="text-sm">{option.text}</span>
              </button>
            );
          })}
        </div>

        {/* Submission error */}
        {submitError && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {submitError}
          </p>
        )}

        {/* Navigation */}
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="ghost"
            onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
            disabled={currentIndex === 0 || timeExpired}
            className="gap-1"
            aria-label="Previous question"
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>

          {isLastQuestion ? (
            <Button
              onClick={handleSubmit}
              disabled={submitting || (!allAnswered && !timeExpired)}
              className="gap-1 min-w-[120px]"
              aria-label={
                allAnswered ? "Submit quiz" : "Answer all questions to submit"
              }
            >
              {submitting ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Submitting...
                </>
              ) : (
                "Submit Quiz"
              )}
            </Button>
          ) : (
            <Button
              onClick={() => setCurrentIndex((i) => i + 1)}
              disabled={!answers[question.id] || timeExpired}
              className="gap-1"
              aria-label="Next question"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
