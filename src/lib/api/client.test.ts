import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  apiClient,
  hashJwtForCacheKey,
  isAbortError,
  requireApiData,
} from "./client";
import { useErrorStore } from "@/store/error-store";
import { ApiError } from "@/types/api";

// zustand's persist middleware writes on every set(); jsdom's localStorage is
// not usable here, so install a working one before the auth store module loads.
vi.hoisted(() => {
  const map = new Map<string, string>();
  const storage = {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    writable: true,
    configurable: true,
  });
});

const fetchMock = vi.fn();

beforeEach(() => {
  vi.useRealTimers();
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  useErrorStore.getState().clearError();
});

afterEach(() => {
  vi.useRealTimers();
});

/** fetch mock that rejects with an AbortError once the passed signal fires. */
function abortableFetch() {
  fetchMock.mockImplementation(
    (_url: string, init: RequestInit) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          reject(new DOMException("The operation was aborted.", "AbortError"));
        });
      })
  );
}

describe("apiClient abort support", () => {
  it("rejects with AbortError when an already-aborted signal is passed", async () => {
    const controller = new AbortController();
    controller.abort();

    await expect(
      apiClient.get("/courses", undefined, controller.signal)
    ).rejects.toMatchObject({ name: "AbortError" });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(useErrorStore.getState().error).toBeNull();
  });

  it("aborts an in-flight request when the signal fires", async () => {
    abortableFetch();
    const controller = new AbortController();

    const request = apiClient.get("/courses", undefined, controller.signal);
    controller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    expect(useErrorStore.getState().error).toBeNull();
  });

  it("does not retry a manually aborted request", async () => {
    abortableFetch();
    const controller = new AbortController();

    // get() is configured with 3 retries; an external abort must never retry.
    const request = apiClient.get("/courses", undefined, controller.signal);
    controller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not surface aborted requests in the error store", async () => {
    abortableFetch();
    const controller = new AbortController();

    const request = apiClient.post(
      "/courses/1/enroll",
      {},
      "jwt",
      controller.signal
    );
    controller.abort();

    await expect(request).rejects.toMatchObject({ name: "AbortError" });
    expect(useErrorStore.getState().error).toBeNull();
  });

  it("exposes isAbortError for consumers to skip post-abort handling", async () => {
    abortableFetch();
    const controller = new AbortController();

    const request = apiClient.get("/courses", undefined, controller.signal);
    controller.abort();

    try {
      await request;
      expect.unreachable("expected the request to reject");
    } catch (err) {
      expect(isAbortError(err)).toBe(true);
    }
  });

  it("preserves TIMEOUT behaviour when retries are exhausted", async () => {
    vi.useFakeTimers();
    // Simulate the internal timeout abort: fetch rejects with an AbortError
    // while no external signal is aborted.
    fetchMock.mockRejectedValue(
      new DOMException("The operation was aborted.", "AbortError")
    );

    const request = apiClient.get("/courses");
    // Attach the rejection handler before advancing timers so the timeout
    // ApiError is not reported as an unhandled rejection.
    const assertion = expect(request).rejects.toMatchObject({
      name: "ApiError",
      code: "TIMEOUT",
    });
    await vi.runAllTimersAsync();
    await assertion;

    expect(fetchMock).toHaveBeenCalledTimes(4); // initial + 3 retries
  });
});

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: "OK",
    json: async () => body,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

describe("apiClient request deduplication", () => {
  it("shares one in-flight request across concurrent callers", async () => {
    let resolveFetch!: (r: Response) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const a = apiClient.get("/dedupe/a");
    const b = apiClient.get("/dedupe/a");
    resolveFetch(jsonResponse({ data: "shared" }));

    await expect(a).resolves.toEqual({ data: "shared" });
    await expect(b).resolves.toEqual({ data: "shared" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not share requests for different URLs", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: "x" }));

    await Promise.all([apiClient.get("/dedupe/b"), apiClient.get("/dedupe/c")]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("issues a fresh request once the shared one has completed", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: "y" }));

    await apiClient.get("/dedupe/d", undefined, undefined, {
      bypassCache: true,
    });
    await apiClient.get("/dedupe/d", undefined, undefined, {
      bypassCache: true,
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("keeps the shared request alive when one of several callers aborts", async () => {
    let resolveFetch!: (r: Response) => void;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve;
        })
    );

    const controller = new AbortController();
    const aborted = apiClient.get("/dedupe/e", undefined, controller.signal);
    const kept = apiClient.get("/dedupe/e");

    controller.abort();
    await expect(aborted).rejects.toMatchObject({ name: "AbortError" });

    resolveFetch(jsonResponse({ data: "still-here" }));
    await expect(kept).resolves.toEqual({ data: "still-here" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("requireApiData", () => {
  it("throws on null or undefined data so data-required endpoints fail", () => {
    expect(() => requireApiData(null)).toThrow(ApiError);
    expect(() => requireApiData(undefined)).toThrow(
      "The API returned an empty response body."
    );
  });

  it("returns falsy non-null values unchanged", () => {
    expect(requireApiData(0)).toBe(0);
    expect(requireApiData(false)).toBe(false);
    expect(requireApiData("")).toBe("");
  });
});

describe("apiClient response interceptors", () => {
  it("returns null data for successful empty responses", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 204,
      statusText: "No Content",
      text: async () => "",
    } as unknown as Response);

    await expect(
      apiClient.get("/empty-response", undefined, undefined, {
        bypassCache: true,
      })
    ).resolves.toEqual({ data: null, success: true });
  });

  it("returns null data for a successful response with a blank body", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      text: async () => "  \n",
    } as unknown as Response);

    await expect(
      apiClient.get("/blank-response", undefined, undefined, {
        bypassCache: true,
      })
    ).resolves.toEqual({ data: null, success: true });
  });

  it("wraps malformed successful JSON in ApiError and notifies error interceptors", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      text: async () => "<html>proxy error</html>",
    } as unknown as Response);

    const loggedErrors: unknown[] = [];
    const remove = apiClient.addResponseInterceptor({
      onError: (error) => {
        loggedErrors.push(error);
      },
    });

    try {
      await expect(
        apiClient.get("/malformed-json", undefined, undefined, {
          bypassCache: true,
        })
      ).rejects.toMatchObject({
        name: "ApiError",
        status: 200,
        message: expect.stringContaining("Invalid JSON"),
      });
      expect(loggedErrors).toHaveLength(1);
      expect(loggedErrors[0]).toMatchObject({ name: "ApiError", status: 200 });
    } finally {
      remove();
    }
  });

  it("runs onResponse and onSuccess and can transform responses", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ success: true, data: { value: 10 } })
    );

    const remove = apiClient.addResponseInterceptor({
      onSuccess: async (res) => {
        return {
          ...res,
          data: { ...(res.data as { value: number }), transformed: true },
        };
      },
    });

    try {
      const result = await apiClient.get<{
        value: number;
        transformed?: boolean;
      }>("/interceptor-test", undefined, undefined, { bypassCache: true });
      expect((result.data as { transformed?: boolean }).transformed).toBe(true);
    } finally {
      remove();
    }
  });

  it("calls onError interceptor on request failure for error logging", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: "Internal Server Error",
      json: async () => ({ message: "Server error" }),
      text: async () => JSON.stringify({ message: "Server error" }),
    } as unknown as Response);

    const loggedErrors: unknown[] = [];
    const remove = apiClient.addResponseInterceptor({
      onError: (err) => {
        loggedErrors.push(err);
      },
    });

    try {
      await expect(
        apiClient.get("/error-test", undefined, undefined, {
          bypassCache: true,
        })
      ).rejects.toThrow();
      expect(loggedErrors.length).toBeGreaterThan(0);
    } finally {
      remove();
    }
  });
});

// ── Issue #311: retry jitter and structured retry logging ────────────────────

describe("apiClient retry backoff (issue #311)", () => {
  it("adds jitter to the retry delay so bursts do not resonate", async () => {
    vi.useFakeTimers();
    // Deterministic jitter: Math.random() = 0.5 → floor(0.5 * 250) = 125 ms.
    const randomSpy = vi.spyOn(Math, "random").mockReturnValue(0.5);

    // Sequence: 500 → 200. On the second attempt the client returns success.
    fetchMock
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({ data: "ok" }));

    const request = apiClient.get("/retry-jitter", undefined, undefined, {
      bypassCache: true,
    });

    // First attempt has already returned 500 by the time the timer starts;
    // the retry is scheduled at base(1000) + jitter(125) = 1125 ms. At
    // 1100 ms the second fetch must NOT have fired yet.
    await vi.advanceTimersByTimeAsync(1100);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Advance the remaining 25 ms to the jittered wake-up and resolve.
    await vi.advanceTimersByTimeAsync(50);
    await expect(request).resolves.toEqual({ data: "ok" });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    randomSpy.mockRestore();
  });

  it("emits a structured retry log with attempt / status / delayMs fields", async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, "random").mockReturnValue(0); // jitter = 0 for a stable delay

    fetchMock
      .mockResolvedValueOnce(jsonResponse({}, 500))
      .mockResolvedValueOnce(jsonResponse({ data: "ok" }));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const request = apiClient.get("/retry-log", undefined, undefined, {
      bypassCache: true,
    });
    await vi.runAllTimersAsync();
    await request;

    // The first arg is the human-readable prefix; the second is the
    // structured payload log aggregators can consume verbatim.
    const call = warnSpy.mock.calls.find(
      (c) =>
        typeof c[0] === "string" && (c[0] as string).includes("ApiClient retry")
    );
    expect(call).toBeDefined();
    const payload = call![1] as {
      url: string;
      method: string;
      attempt: number;
      retries: number;
      status: number | null;
      delayMs: number;
    };
    expect(payload.url).toContain("/retry-log");
    expect(payload.method).toBe("GET");
    expect(payload.attempt).toBe(1);
    expect(payload.retries).toBe(3);
    expect(payload.status).toBe(500);
    expect(payload.delayMs).toBe(1000);

    warnSpy.mockRestore();
  });
});

// ── Issue #312: LRU + per-call TTL + cached-response cloning ─────────────────

describe("apiClient cache behaviour (issue #312)", () => {
  it("returns a structured clone on a cache hit so callers cannot mutate cached state", async () => {
    // Populate the cache with a single value.
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ data: { count: 1, tags: ["a"] } })
    );
    const first = await apiClient.get<{ count: number; tags: string[] }>(
      "/clone"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Mutate the value the caller was handed back. Without deep cloning on
    // hit, the mutation would poison the cached entry.
    (first as { data: { count: number; tags: string[] } }).data.count = 999;
    (first as { data: { count: number; tags: string[] } }).data.tags.push(
      "mutated"
    );

    // Second call must not hit the network AND must not observe the caller's
    // mutations.
    const second = await apiClient.get<{ count: number; tags: string[] }>(
      "/clone"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(second).toEqual({ data: { count: 1, tags: ["a"] } });
  });

  it("respects a per-call ttl override so a caller can shorten the window", async () => {
    vi.useFakeTimers();

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: "fresh" }));
    await apiClient.get("/ttl", undefined, undefined, { ttl: 500 });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Inside the 500 ms window: cache hit, no network.
    vi.setSystemTime(new Date(Date.now() + 100));
    await apiClient.get("/ttl");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Past the 500 ms window: cache miss, refetch. Second network call fires.
    vi.setSystemTime(new Date(Date.now() + 500));
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: "refetched" }));
    await apiClient.get("/ttl");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("evicts the least recently used entry once the cache is full", async () => {
    // Fill the cache to its 100-entry cap, then verify the eviction order
    // depends on read recency, not insertion order.
    for (let i = 0; i < 100; i++) {
      fetchMock.mockResolvedValueOnce(jsonResponse({ data: i }));
      await apiClient.get(`/lru/${i}`);
    }
    expect(fetchMock).toHaveBeenCalledTimes(100);

    // Read the very first entry so its recency is now the newest. In a
    // pure-FIFO cache this would still be first-out; in true LRU it survives.
    await apiClient.get("/lru/0");
    expect(fetchMock).toHaveBeenCalledTimes(100);

    // Insert a 101st entry, which forces one eviction.
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: 100 }));
    await apiClient.get("/lru/100");
    expect(fetchMock).toHaveBeenCalledTimes(101);

    // /lru/0 was re-inserted before the eviction, so it should still hit.
    // /lru/1 was the second-oldest and never touched again, so it should be
    // the one that got evicted and now needs a network refetch.
    await apiClient.get("/lru/0");
    expect(fetchMock).toHaveBeenCalledTimes(101);

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: 1 }));
    await apiClient.get("/lru/1");
    expect(fetchMock).toHaveBeenCalledTimes(102);
  });
});

// ── Issue #542: JWT must not appear in cache keys ────────────────────────────

describe("apiClient cache keys (issue #542)", () => {
  const sampleJwt =
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyLTEif0.signature";

  it("does not embed the raw JWT in the hashed cache key component", () => {
    const hashed = hashJwtForCacheKey(sampleJwt);

    expect(hashed).not.toContain(sampleJwt);
    expect(hashed).not.toContain("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9");
    expect(hashed).not.toContain("signature");
  });

  it("hashes deterministically so cache hit/miss behaviour is unchanged", () => {
    expect(hashJwtForCacheKey(sampleJwt)).toBe(hashJwtForCacheKey(sampleJwt));
  });

  it("distinguishes different tokens", () => {
    expect(hashJwtForCacheKey("token-a")).not.toBe(
      hashJwtForCacheKey("token-b")
    );
  });

  it("serves a cache hit for the same token and a miss for a different one", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ data: "user-1" }));
    await apiClient.get("/cache-jwt", "jwt-user-1");
    await apiClient.get("/cache-jwt", "jwt-user-1");
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockResolvedValueOnce(jsonResponse({ data: "user-2" }));
    const other = await apiClient.get("/cache-jwt", "jwt-user-2");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(other).toEqual({ data: "user-2" });
  });
});
