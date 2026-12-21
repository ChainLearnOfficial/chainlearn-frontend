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
      partialize: (state) => ({
        currentCourse: state.currentCourse,
        enrollments: state.enrollments,
        progress: state.progress,
      }),
    }
  )
);
