export const STORAGE_PREFIX = "chainlearn:";

export interface StorageItem<T> {
  value: T;
  expiresAt?: number;
}

function getPrefixedKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

function isQuotaExceededError(error: unknown): boolean {
  if (typeof DOMException !== "undefined" && error instanceof DOMException) {
    return (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22 ||
      error.code === 1014
    );
  }
  if (error instanceof Error) {
    return (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED"
    );
  }
  return false;
}

/**
 * Save an item to localStorage under the shared namespace with optional SSR safety and TTL.
 * Re-throws quota errors so callers can handle storage exhaustion.
 */
export function setItem<T>(key: string, value: T, ttlSeconds?: number): boolean {
  if (typeof window === "undefined") return false;
  const item: StorageItem<T> = { value };
  if (ttlSeconds !== undefined) {
    item.expiresAt = Date.now() + ttlSeconds * 1000;
  }
  try {
    window.localStorage.setItem(getPrefixedKey(key), JSON.stringify(item));
    return true;
  } catch (error) {
    if (isQuotaExceededError(error)) {
      throw error;
    }
    return false;
  }
}

/**
 * Retrieve an item from localStorage. Automatically cleans up if expired.
 * SSR safe.
 */
export function getItem<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  const prefixedKey = getPrefixedKey(key);
  try {
    const itemStr = window.localStorage.getItem(prefixedKey);
    if (!itemStr) return null;
    const item = JSON.parse(itemStr) as StorageItem<T>;
    if (item.expiresAt && Date.now() > item.expiresAt) {
      window.localStorage.removeItem(prefixedKey);
      return null;
    }
    return item.value;
  } catch {
    return null;
  }
}

/**
 * Remove an item from localStorage.
 */
export function removeItem(key: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(getPrefixedKey(key));
  } catch {}
}

/**
 * Clear all namespaced items managed by this utility without touching other keys.
 */
export function clear(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(STORAGE_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {}
}

