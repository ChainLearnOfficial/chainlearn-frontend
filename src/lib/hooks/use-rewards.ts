"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuthStore } from "@/store/auth-store";
import {
  getTokenBalances,
  getRewardHistory,
  claimReward,
  getClaimables,
} from "@/lib/api/rewards";
import type { RewardHistoryParams } from "@/lib/api/rewards";
import { isAbortError } from "@/lib/api/client";
import type { RewardClaim, TokenBalance } from "@/types/stellar";
import type { PaginatedResponse } from "@/types/api";

const CACHE_TTL_MS = 60_000;

interface RewardsCache {
  balances: TokenBalance[];
  history: PaginatedResponse<RewardClaim>;
  claimables: {
    id: string;
    amount: string;
    source: string;
    sourceTitle: string;
  }[];
  fetchedAt: number;
}

const rewardsCache = new Map<string, RewardsCache>();
const inFlight = new Map<string, Promise<RewardsCache>>();

function loadRewards(
  jwt: string,
  signal?: AbortSignal,
  historyParams?: RewardHistoryParams
): Promise<RewardsCache> {
  const cached = rewardsCache.get(jwt);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS && !historyParams)
    return Promise.resolve(cached);

  const cacheKey = historyParams ? JSON.stringify([jwt, historyParams]) : jwt;
  const existing = inFlight.get(cacheKey);

  // #683: Don't join an existing request if the caller's signal is different
  // (e.g., tab switch caused an abort). Start a fresh request instead.
  if (existing && !signal) return existing;

  const controller = new AbortController();
  const request = Promise.all([
    getTokenBalances(jwt, controller.signal),
    getRewardHistory(historyParams, jwt, controller.signal),
    getClaimables(jwt, controller.signal),
  ])
    .then(([balances, history, claimables]) => {
      const snapshot = { balances, history, claimables, fetchedAt: Date.now() };
      if (!historyParams && inFlight.get(cacheKey) === request) {
        rewardsCache.set(jwt, snapshot);
      }
      return snapshot;
    })
    .finally(() => {
      if (inFlight.get(cacheKey) === request) inFlight.delete(cacheKey);
    });

  // Link the external signal to our controller so the request can be aborted
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }

  inFlight.set(cacheKey, request);
  return request;
}

function isNewestUnfilteredPage(params?: RewardHistoryParams): boolean {
  return (
    (params?.page ?? 1) === 1 &&
    params?.sortOrder !== "asc" &&
    !params?.startDate &&
    !params?.endDate
  );
}

function withRecentClaims(
  page: PaginatedResponse<RewardClaim>,
  recentClaims: RewardClaim[]
): PaginatedResponse<RewardClaim> {
  const ids = new Set(page.data.map(({ id }) => id));
  const missing = recentClaims.filter(({ id }) => !ids.has(id));
  if (!missing.length) return page;
  const total = page.total + missing.length;
  return {
    ...page,
    data: [...missing, ...page.data].slice(0, page.pageSize),
    total,
    hasMore: page.hasMore || total > page.pageSize,
  };
}

export function useRewards(options?: { enabled?: boolean }) {
  const enabled = options?.enabled ?? true;
  const jwt = useAuthStore((s) => s.jwt);
  const jwtRef = useRef(jwt);
  jwtRef.current = jwt;
  const [balances, setBalances] = useState<TokenBalance[]>([]);
  const [history, setHistory] = useState<PaginatedResponse<RewardClaim>>({
    data: [],
    total: 0,
    page: 1,
    pageSize: 20,
    hasMore: false,
  });
  const [claimables, setClaimables] = useState<
    { id: string; amount: string; source: string; sourceTitle: string }[]
  >([]);
  const [fetched, setFetched] = useState(false);
  const loading = enabled && !fetched;
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fetchVersion = useRef(0);
  const shownHistoryParams = useRef<RewardHistoryParams>();
  const recentClaims = useRef<{ token: string; claims: RewardClaim[] }>();

  const fetchAll = useCallback(async (historyParams?: RewardHistoryParams) => {
    const token = jwtRef.current;
    if (!token) {
      // Don't latch fetched when jwt isn't available yet — wait for auth rehydration
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const version = ++fetchVersion.current;
    const isCurrent = () =>
      jwtRef.current === token && fetchVersion.current === version;
    try {
      const snapshot = await loadRewards(
        token,
        controller.signal,
        historyParams
      );
      if (!isCurrent()) return;
      shownHistoryParams.current = historyParams;
      const recent = recentClaims.current;
      if (isNewestUnfilteredPage(historyParams) && recent?.token === token) {
        const ids = new Set(snapshot.history.data.map(({ id }) => id));
        recent.claims = recent.claims.filter(({ id }) => !ids.has(id));
        setHistory(withRecentClaims(snapshot.history, recent.claims));
      } else {
        setHistory(snapshot.history);
      }
      setBalances(snapshot.balances);
      setClaimables(snapshot.claimables);
      setError(null);
    } catch (e) {
      if (!isCurrent() || isAbortError(e)) return;
      setError(e instanceof Error ? e.message : "Failed to fetch rewards");
    } finally {
      // Only set fetched after successful completion, not on abort
      if (isCurrent() && !isAbortError(e)) setFetched(true);
    }
  }, []);

  const claim = useCallback(async (claimableId: string) => {
    const token = jwtRef.current;
    if (!token) throw new Error("Not authenticated");
    setClaiming(true);
    setError(null);
    try {
      let result: RewardClaim;
      try {
        result = await claimReward(claimableId, token);
      } catch (err) {
        if (jwtRef.current === token) {
          setError(
            err instanceof Error ? err.message : "Failed to claim reward"
          );
        }
        throw err;
      }
      rewardsCache.delete(token);
      inFlight.delete(token);
      if (jwtRef.current !== token) return result;

      // Ignore a view refresh that began before the successful claim.
      const version = ++fetchVersion.current;
      abortRef.current?.abort();
      const recent = recentClaims.current;
      const priorClaims = recent?.token === token ? recent.claims : [];
      recentClaims.current = {
        token,
        claims: [result, ...priorClaims.filter(({ id }) => id !== result.id)],
      };
      if (isNewestUnfilteredPage(shownHistoryParams.current)) {
        setHistory((prev) => withRecentClaims(prev, [result]));
      }
      setClaimables((prev) => prev.filter(({ id }) => id !== claimableId));
      setFetched(true);

      // A refresh failure must not turn an accepted claim into a failed claim.
      try {
        const snapshot = await loadRewards(token);
        if (jwtRef.current === token && fetchVersion.current === version) {
          setBalances(snapshot.balances);
          setClaimables(
            snapshot.claimables.filter(({ id }) => id !== claimableId)
          );
        }
      } catch (err) {
        if (jwtRef.current === token && fetchVersion.current === version) {
          setError(
            err instanceof Error ? err.message : "Failed to refresh rewards"
          );
        }
      }
      return result;
    } finally {
      if (jwtRef.current === token) setClaiming(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    if (fetched) return;
    fetchAll();
    return () => abortRef.current?.abort();
  }, [fetchAll, enabled, fetched]);

  return {
    balances,
    history,
    claimables,
    loading,
    claiming,
    error,
    claim,
    refetch: fetchAll,
  };
}
