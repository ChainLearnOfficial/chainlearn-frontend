"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import { useCourseStore } from "@/store/course-store";
import {
  getCourses,
  getCourse,
  enrollInCourse,
  getModule,
  markModuleComplete,
  getEnrollments,
  getRecommendedCourses,
} from "@/lib/api/courses";
import { isAbortError } from "@/lib/api/client";
import type {
  Course,
  CourseEnrollment,
  Module,
  RecommendedCourse,
} from "@/types/course";

const CACHE_TTL_MS = 60_000;

type CoursesCacheEntry = {
  data: Course[];
  fetchedAt: number;
};

type EnrollmentsCacheEntry = {
  data: CourseEnrollment[];
  fetchedAt: number;
};

const coursesCache = new Map<string, CoursesCacheEntry>();
const coursesInFlight = new Map<string, Promise<Course[]>>();

const enrollmentsCache = new Map<string, EnrollmentsCacheEntry>();
  const {
    courses,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    refetch,
    total,
  } = useInfiniteCourses({ category, difficulty });

function coursesCacheKey(params?: {
  category?: string;
  difficulty?: string;
}): string {
  return JSON.stringify({
    category: params?.category ?? "",
    difficulty: params?.difficulty ?? "",
  });
}

function getCachedCourses(key: string): Course[] | null {
  const cached = coursesCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) {
    coursesCache.delete(key);
    return null;
  }
  return cached.data;
}

function getCachedEnrollments(jwt: string): CourseEnrollment[] | null {
  const cached = enrollmentsCache.get(jwt);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) {
    enrollmentsCache.delete(jwt);
    return null;
  }
  return cached.data;
}

async function loadCourses(
  params?: {
    category?: string;
    difficulty?: string;
  },
  signal?: AbortSignal
): Promise<Course[]> {
  const key = coursesCacheKey(params);
  const cached = getCachedCourses(key);
  if (cached) return cached;

  const existing = coursesInFlight.get(key);
  if (existing) return existing;

  const request = getCourses(params, signal)
    .then((result) => {
      coursesCache.set(key, { data: result.data, fetchedAt: Date.now() });
      return result.data;
    })
    .finally(() => {
      coursesInFlight.delete(key);
    });

  coursesInFlight.set(key, request);
  return request;
}

async function loadEnrollments(
  jwt: string,
  signal?: AbortSignal
): Promise<CourseEnrollment[]> {
  const cached = getCachedEnrollments(jwt);
  if (cached) return cached;

  const existing = enrollmentsInFlight.get(jwt);
  if (existing) return existing;

  const request = getEnrollments(jwt, signal)
    .then((data) => {
      enrollmentsCache.set(jwt, { data, fetchedAt: Date.now() });
      return data;
    })
    .finally(() => {
      enrollmentsInFlight.delete(jwt);
    });

  enrollmentsInFlight.set(jwt, request);
  return request;
}

function invalidateEnrollmentsCache(jwt?: string | null) {
  if (jwt) {
    enrollmentsCache.delete(jwt);
    return;
  }
  enrollmentsCache.clear();
}

/**
 * Enrollment state only — no courses request. Use this when a screen already
 * gets courses from another source (e.g. useInfiniteCourses) and only needs
 * the enrolled badges (#517).
 */
export function useEnrollments() {
  const jwt = useAuthStore((s) => s.jwt);
  const {
    enrollments,
    setEnrollments,
    enroll: addEnrollment,
  } = useCourseStore();
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const fetchEnrollments = useCallback(async () => {
    if (!jwt) return;

    const cached = getCachedEnrollments(jwt);
    if (cached) {
      setEnrollments(cached);
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await loadEnrollments(jwt, controller.signal);
      setEnrollments(data);
      setError(null);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(
        err instanceof Error ? err.message : "Failed to fetch enrollments"
      );
    }
  }, [jwt, setEnrollments]);

  const enroll = useCallback(
    async (courseId: string) => {
      if (!jwt) throw new Error("Not authenticated");
      const enrollment = await enrollInCourse(courseId, jwt);
      addEnrollment(enrollment);
      invalidateEnrollmentsCache(jwt);
      return enrollment;
    },
    [jwt, addEnrollment]
  );

  useEffect(() => {
    fetchEnrollments();
    return () => abortRef.current?.abort();
  }, [fetchEnrollments]);

  return { enrollments, enroll, fetchEnrollments, error };
}

export function useCourses(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const jwt = useAuthStore((s) => s.jwt);
  const {
    enrollments,
    setEnrollments,
    enroll: addEnrollment,
  } = useCourseStore();
  const [courses, setCourses] = useState<Course[]>(() => {
    return getCachedCourses(coursesCacheKey()) ?? [];
  });
  const [fetched, setFetched] = useState(() => {
    return getCachedCourses(coursesCacheKey()) !== null;
  });
  const loading = enabled && !fetched;
  const [error, setError] = useState<string | null>(null);
  const coursesAbortRef = useRef<AbortController | null>(null);
  const enrollmentsAbortRef = useRef<AbortController | null>(null);

  const fetchCourses = useCallback(
    async (params?: { category?: string; difficulty?: string }) => {
      const key = coursesCacheKey(params);
      const cached = getCachedCourses(key);
      if (cached) {
        setCourses(cached);
        setFetched(true);
                onClick={() => {
              setCategory("All");
              setDifficulty("All");
              setSearch("");
              refetch();
            }}
      coursesAbortRef.current = controller;

      setError(null);
      try {
        const data = await loadCourses(params, controller.signal);
        setCourses(data);
        setFetched(true);
      } catch (err) {
        if (isAbortError(err)) return;
        // Only set fetched to true on actual errors, not aborts
        setFetched(true);
        setError(
          err instanceof Error ? err.message : "Failed to fetch courses"
        );
      }
    },
    []
  );

  const fetchEnrollments = useCallback(async () => {
    if (!jwt) return;

    const cached = getCachedEnrollments(jwt);
    if (cached) {
      setEnrollments(cached);
      return;
    }

    const controller = new AbortController();
    enrollmentsAbortRef.current = controller;

    try {
      const data = await loadEnrollments(jwt, controller.signal);
      setEnrollments(data);
      setError(null);
    } catch (err) {
      if (isAbortError(err)) return;
      setError(
        err instanceof Error ? err.message : "Failed to fetch enrollments"
      );
    }
  }, [jwt, setEnrollments]);

  const enroll = useCallback(
    async (courseId: string) => {
      if (!jwt) throw new Error("Not authenticated");
      const enrollment = await enrollInCourse(courseId, jwt);
      addEnrollment(enrollment);
      // Drop cached enrollments so the next mount/refetch sees server state
      invalidateEnrollmentsCache(jwt);
      return enrollment;
    },
    [jwt, addEnrollment]
  );

  useEffect(() => {
    if (!enabled) return;
    fetchCourses();
    return () => coursesAbortRef.current?.abort();
  }, [fetchCourses, enabled]);

  useEffect(() => {
    if (!enabled) return;
    fetchEnrollments();
    return () => enrollmentsAbortRef.current?.abort();
  }, [fetchEnrollments, enabled]);

  return {
    courses,
    enrollments,
    loading,
    error,
    fetchCourses,
    enroll,
    fetchEnrollments,
  };
}

const INFINITE_PAGE_SIZE = 9;

function dedupeCourses(list: Course[]): Course[] {
  const seen = new Set<string>();
  const result: Course[] = [];
  for (const course of list) {
    if (seen.has(course.id)) continue;
    seen.add(course.id);
    result.push(course);
  }
  return result;
}

/**
 * Loads the course catalog page-by-page as the user scrolls, instead of
 * fetching the entire catalog up front. Search is applied client-side over
 * the already-loaded pages.
 *
 * Supports both offset-based pagination (page/limit) and cursor-based pagination.
 * Automatically deduplicates courses to handle potential overlaps.
 */
export function useInfiniteCourses(filters: {
  category?: string;
  difficulty?: string;
}) {
  const category = filters.category ?? "All";
  const difficulty = filters.difficulty ?? "All";

  const [courses, setCourses] = useState<Course[]>([]);
  const [page, setPage] = useState(1);
  // Kept in a ref, not state: as a load() dependency it re-created the callback
  // on every response, re-triggering the reset effect in an endless fetch loop (#429).
  const cursorRef = useRef<string | null>(null);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Bumped by refetch() to reload even when the filters haven't changed.
  const [reloadTick, setReloadTick] = useState(0);
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(
    async (nextPage: number, replace: boolean) => {
      const id = ++requestId.current;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      if (replace) setLoading(true);
      else setLoadingMore(true);
      setError(null);

      try {
        const result = await getCourses(
          {
            category: category === "All" ? undefined : category,
            difficulty: difficulty === "All" ? undefined : difficulty,
            page: nextPage,
            limit: INFINITE_PAGE_SIZE,
            pageSize: INFINITE_PAGE_SIZE,
            cursor: replace ? undefined : cursorRef.current || undefined,
          },
          controller.signal
        );
        if (id !== requestId.current) return;
        setCourses((prev) =>
          replace ? result.data : dedupeCourses([...prev, ...result.data])
        );
        setHasMore(result.hasMore);
        setTotal(result.total);
        cursorRef.current = result.nextCursor || null;
        setPage(nextPage);
      } catch (err) {
        if (id !== requestId.current || isAbortError(err)) return;
        setError(
          err instanceof Error ? err.message : "Failed to fetch courses"
        );
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [category, difficulty]
  );

  const hasMoreRef = useRef(hasMore);
  const loadingMoreRef = useRef(loadingMore);
  const loadingRef = useRef(loading);
  const pageRef = useRef(page);

  hasMoreRef.current = hasMore;
  loadingMoreRef.current = loadingMore;
  loadingRef.current = loading;
  pageRef.current = page;

   // Reset and refetch from the first page whenever filters change or a reload
  // is requested.
  useEffect(() => {
    load(1, true);
    return () => abortRef.current?.abort();
  }, [load, reloadTick]);

  const refetch = useCallback(() => {
    setReloadTick((tick) => tick + 1);
  }, []);

  const loadMore = useCallback(() => {
    if (!hasMoreRef.current || loadingMoreRef.current || loadingRef.current)
      return;
    load(pageRef.current + 1, false);
  }, [load]);

    return {
    courses,
    hasMore,
    loading,
    loadingMore,
    error,
    loadMore,
    refetch,
    total,
  };
}

export function useCourseDetail(courseId: string) {
  const jwt = useAuthStore((s) => s.jwt);
  const jwtRef = useRef(jwt);
  jwtRef.current = jwt;
  const [course, setCourse] = useState<Course | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getCourse(courseId, jwtRef.current ?? undefined, controller.signal)
      .then(setCourse)
      .catch((err) => {
        if (isAbortError(err)) return;
        setError(err instanceof Error ? err.message : "Failed to load course");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [courseId]);

  return { course, loading, error };
}

export function useModule(courseId: string, moduleId: string) {
  const jwt = useAuthStore((s) => s.jwt);
  const jwtRef = useRef(jwt);
  jwtRef.current = jwt;
  const updateProgress = useCourseStore((s) => s.updateProgress);
  const setEnrollments = useCourseStore((s) => s.setEnrollments);
  const currentCourse = useCourseStore((s) => s.currentCourse);
  const setCurrentCourse = useCourseStore((s) => s.setCurrentCourse);
  const [module, setModule] = useState<Module | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!courseId || !moduleId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    getModule(
      courseId,
      moduleId,
      jwtRef.current ?? undefined,
      controller.signal
    )
      .then(setModule)
      .catch((err) => {
        if (isAbortError(err)) return;
        setError(err instanceof Error ? err.message : "Failed to load module");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [courseId, moduleId]);

  const complete = useCallback(async () => {
    const token = jwtRef.current;
    if (!token) throw new Error("Not authenticated");
    await markModuleComplete(courseId, moduleId, token);
    if (!currentCourse || currentCourse.id !== courseId) {
      const course = await getCourse(courseId, token);
      setCurrentCourse(course);
    }
    updateProgress(courseId, moduleId);
    // Sync enrollments with server data so progress sources don't diverge
    invalidateEnrollmentsCache(token);
    loadEnrollments(token)
      .then(setEnrollments)
      .catch(() => {});
  }, [
    courseId,
    moduleId,
    updateProgress,
    setEnrollments,
    currentCourse,
    setCurrentCourse,
  ]);

  return { module, loading, error, complete };
}

export function useRecommendedCourses(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const jwt = useAuthStore((s) => s.jwt);
  const [recommended, setRecommended] = useState<RecommendedCourse[]>([]);
  const [fetched, setFetched] = useState(false);
  const loading = enabled && !fetched;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    if (fetched) return;
    if (!jwt) {
      // Don't latch fetched when jwt isn't available yet — wait for auth rehydration
      return;
    }
    const controller = new AbortController();
    setError(null);
    getRecommendedCourses(jwt, controller.signal)
      .then(setRecommended)
      .catch((err) => {
        if (isAbortError(err)) return;
        const message =
          err instanceof Error ? err.message : "Failed to load recommendations";
        setError(message);
      })
      .finally(() => setFetched(true));
    return () => controller.abort();
  }, [jwt, enabled, fetched]);

  return { recommended, loading, error };
}
