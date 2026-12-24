import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_PREFIX, clear, getItem, removeItem, setItem } from "./storage";

function createStorageMock() {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear: vi.fn(() => {
      store.clear();
    }),
    getItem: vi.fn((key: string) => store.get(key) ?? null),
    key: vi.fn((index: number) => Array.from(store.keys())[index] ?? null),
    removeItem: vi.fn((key: string) => {
      store.delete(key);
    }),
    setItem: vi.fn((key: string, value: string) => {
      store.set(key, value);
    }),
  };
}

describe("storage utility", () => {
  let mockStorage: ReturnType<typeof createStorageMock>;
  const originalLocalStorage = window.localStorage;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
    mockStorage = createStorageMock();
    Object.defineProperty(window, "localStorage", {
      value: mockStorage,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    Object.defineProperty(window, "localStorage", {
      value: originalLocalStorage,
      writable: true,
      configurable: true,
    });
  });

  describe("setItem and getItem", () => {
    it("stores and retrieves primitive and object values", () => {
      setItem("str", "hello");
      setItem("num", 42);
      setItem("obj", { a: 1, nested: [true, "x"] });

      expect(getItem<string>("str")).toBe("hello");
      expect(getItem<number>("num")).toBe(42);
      expect(getItem<{ a: number; nested: [boolean, string] }>("obj")).toEqual({
        a: 1,
        nested: [true, "x"],
      });
    });

    it("returns null for missing keys", () => {
      expect(getItem("non-existent")).toBeNull();
    });

    it("returns null when stored value is malformed JSON", () => {
      mockStorage.setItem(`${STORAGE_PREFIX}corrupt`, "{not-valid-json");
      expect(getItem("corrupt")).toBeNull();
    });

    it("stores item without expiresAt when ttlSeconds is omitted", () => {
      expect(setItem("persistent", "value")).toBe(true);
      const raw = mockStorage.getItem(`${STORAGE_PREFIX}persistent`);
      expect(raw).not.toBeNull();
      expect(JSON.parse(raw!)).toEqual({ value: "value" });

      vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1000);
      expect(getItem<string>("persistent")).toBe("value");
    });
  });

  describe("TTL expiration", () => {
    it("returns value before TTL expires", () => {
      setItem("session", "active", 60);
      vi.advanceTimersByTime(59_000);
      expect(getItem<string>("session")).toBe("active");
      expect(mockStorage.removeItem).not.toHaveBeenCalled();
    });

    it("returns value exactly at the expiration boundary", () => {
      setItem("boundary", "still-valid", 60);
      vi.advanceTimersByTime(60_000);
      expect(getItem<string>("boundary")).toBe("still-valid");
    });

    it("removes item and returns null after TTL expires", () => {
      setItem("temp", "expired-soon", 60);
      vi.advanceTimersByTime(60_001);

      expect(getItem<string>("temp")).toBeNull();
      expect(mockStorage.removeItem).toHaveBeenCalledWith(
        `${STORAGE_PREFIX}temp`
      );
      expect(mockStorage.getItem(`${STORAGE_PREFIX}temp`)).toBeNull();
    });

    it("handles ttlSeconds of 0 as expiring once time advances", () => {
      setItem("instant", "data", 0);
      expect(getItem<string>("instant")).toBe("data");

      vi.advanceTimersByTime(1);
      expect(getItem<string>("instant")).toBeNull();
      expect(mockStorage.removeItem).toHaveBeenCalledWith(
        `${STORAGE_PREFIX}instant`
      );
    });
  });

  describe("removeItem and clear", () => {
    it("removes a specific key without affecting others", () => {
      setItem("a", 1);
      setItem("b", 2);

      removeItem("a");

      expect(getItem<number>("a")).toBeNull();
      expect(getItem<number>("b")).toBe(2);
      expect(mockStorage.removeItem).toHaveBeenCalledWith(`${STORAGE_PREFIX}a`);
    });

    it("clears only namespaced items and leaves unrelated keys untouched", () => {
      setItem("a", 1);
      setItem("b", 2);
      mockStorage.setItem("chainlearn-auth", "auth-state");
      mockStorage.setItem("chainlearn-theme", "dark");
      mockStorage.setItem("chainlearn-wallet-provider", "freighter");
      mockStorage.setItem("third-party", "keep-me");

      clear();

      expect(getItem<number>("a")).toBeNull();
      expect(getItem<number>("b")).toBeNull();
      expect(mockStorage.clear).not.toHaveBeenCalled();
      expect(mockStorage.getItem("chainlearn-auth")).toBe("auth-state");
      expect(mockStorage.getItem("chainlearn-theme")).toBe("dark");
      expect(mockStorage.getItem("chainlearn-wallet-provider")).toBe(
        "freighter"
      );
      expect(mockStorage.getItem("third-party")).toBe("keep-me");
    });
  });

  describe("error and quota handling", () => {
    it("re-throws QuotaExceededError when setItem hits storage quota", () => {
      const quotaError = new DOMException(
        "The quota has been exceeded.",
        "QuotaExceededError"
      );
      mockStorage.setItem.mockImplementationOnce(() => {
        throw quotaError;
      });

      expect(() => setItem("large", "payload")).toThrow(quotaError);
    });

    it("re-throws NS_ERROR_DOM_QUOTA_REACHED when setItem hits Firefox quota error", () => {
      const quotaError = new DOMException(
        "Persistent storage maximum size reached",
        "NS_ERROR_DOM_QUOTA_REACHED"
      );
      mockStorage.setItem.mockImplementationOnce(() => {
        throw quotaError;
      });

      expect(() => setItem("large", "payload")).toThrow(quotaError);
    });

    it("returns false without throwing for non-quota setItem errors", () => {
      mockStorage.setItem.mockImplementationOnce(() => {
        throw new Error("SecurityError");
      });

      expect(setItem("restricted", "payload")).toBe(false);
    });

    it("returns null when localStorage.getItem throws", () => {
      mockStorage.getItem.mockImplementationOnce(() => {
        throw new Error("SecurityError");
      });

      expect(getItem("restricted")).toBeNull();
    });

    it("does not throw when removeItem throws", () => {
      mockStorage.removeItem.mockImplementationOnce(() => {
        throw new Error("SecurityError");
      });

      expect(() => removeItem("restricted")).not.toThrow();
    });

    it("does not throw when clear encounters a storage error", () => {
      mockStorage.key.mockImplementationOnce(() => {
        throw new Error("SecurityError");
      });

      expect(() => clear()).not.toThrow();
    });
  });

  describe("SSR behavior", () => {
    it("no-ops safely when window is undefined", () => {
      vi.stubGlobal("window", undefined);

      expect(() => setItem("key", "value", 60)).not.toThrow();
      expect(getItem("key")).toBeNull();
      expect(() => removeItem("key")).not.toThrow();
      expect(() => clear()).not.toThrow();
    });
  });
});
