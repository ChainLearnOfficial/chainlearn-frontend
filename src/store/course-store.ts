import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Course, CourseEnrollment, CourseProgress } from "@/types/course";

interface CourseState {
  currentCourse: Course | null;
  enrollments: CourseEnrollment[];
  progress: Record<string, CourseProgress>;
  setCurrentCourse: (course: Course | null) => void;
  setEnrollments: (enrollments: CourseEnrollment[]) => void;
  enroll: (enrollment: CourseEnrollment) => void;
  updateProgress: (
    courseId: string,
    moduleId: string,
    totalModules?: number
  ) => void;
  getProgress: (courseId: string) => CourseProgress | null;
}

export type PersistedCourseState = Pick<
  CourseState,
  "currentCourse" | "enrollments" | "progress"
>;

export const COURSE_STORE_VERSION = 1;

const DEFAULT_PERSISTED_COURSE_STATE: PersistedCourseState = {
  currentCourse: null,
  enrollments: [],
  progress: {},
};

export function migrateCourseState(
  persistedState: unknown,
  _version: number
): PersistedCourseState {
  if (
    !persistedState ||
    typeof persistedState !== "object" ||
    Array.isArray(persistedState)
  ) {
    return { ...DEFAULT_PERSISTED_COURSE_STATE };
  }

  const raw = persistedState as Record<string, unknown>;

  const rawCurrentCourse = raw.currentCourse;
  const currentCourse =
    rawCurrentCourse &&
    typeof rawCurrentCourse === "object" &&
    !Array.isArray(rawCurrentCourse) &&
    typeof (rawCurrentCourse as Record<string, unknown>).id === "string"
      ? (rawCurrentCourse as Course)
      : null;

  const enrollments = Array.isArray(raw.enrollments)
    ? raw.enrollments.filter(
        (item): item is CourseEnrollment =>
          Boolean(item) &&
          typeof item === "object" &&
          !Array.isArray(item) &&
          typeof (item as Record<string, unknown>).courseId === "string"
      )
    : [];

  const progress: Record<string, CourseProgress> = {};
  if (
    raw.progress &&
    typeof raw.progress === "object" &&
    !Array.isArray(raw.progress)
  ) {
    for (const [key, value] of Object.entries(
      raw.progress as Record<string, unknown>
    )) {
      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        typeof (value as Record<string, unknown>).courseId === "string" &&
        Array.isArray((value as Record<string, unknown>).completedModuleIds)
      ) {
        progress[key] = value as CourseProgress;
      }
    }
  }

  return {
    currentCourse,
    enrollments,
    progress,
  };
}

export const useCourseStore = create<CourseState>()(
  persist(
    (set, get) => ({
      currentCourse: null,
      enrollments: [],
      progress: {},

      setCurrentCourse: (course) => set({ currentCourse: course }),

      setEnrollments: (enrollments) => set({ enrollments }),

      enroll: (enrollment) =>
        set((state) => {
          const exists = state.enrollments.some(
            (e) => e.courseId === enrollment.courseId || e.id === enrollment.id
          );
          if (exists) return state;
          return {
            enrollments: [...state.enrollments, enrollment],
          };
        }),

      updateProgress: (courseId, moduleId, totalModulesArg) =>
        set((state) => {
          const existing = state.progress[courseId];
          const prevModuleIds = existing?.completedModuleIds ?? [];
          const completedModuleIds = prevModuleIds.includes(moduleId)
            ? prevModuleIds
            : [...prevModuleIds, moduleId];
          const completedCount = completedModuleIds.length;
          const course =
            state.currentCourse?.id === courseId ? state.currentCourse : null;
          const totalModules =
            existing?.totalModules ??
            totalModulesArg ??
            course?.totalModules ??
            0;
          const progressPercent =
            totalModules > 0
              ? Math.round((completedCount / totalModules) * 100)
              : 0;

          const now = new Date().toISOString();
          return {
            progress: {
              ...state.progress,
              [courseId]: {
                courseId,
                totalModules,
                completedModules: completedCount,
                completedModuleIds,
                progressPercent,
                currentModuleId: moduleId,
                status: progressPercent === 100 ? "completed" : "in_progress",
                startedAt: existing?.startedAt ?? now,
                lastAccessedAt: now,
              },
            },
          };
        }),

      getProgress: (courseId) => get().progress[courseId] ?? null,
    }),
    {
      name: "chainlearn-courses",
      version: COURSE_STORE_VERSION,
      migrate: migrateCourseState,
      partialize: (state): PersistedCourseState => ({
        currentCourse: state.currentCourse,
        enrollments: state.enrollments,
        progress: state.progress,
      }),
    }
  )
);
