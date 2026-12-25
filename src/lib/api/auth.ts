import { apiClient, requireApiData } from "./client";
import { encodePathParam } from "./path";
import type { AuthTokens, UserProfile, UserSession } from "@/types/api";
import { useAuthStore } from "@/store/auth-store";
import { getTokenExpiry, isTokenExpired } from "@/lib/utils/jwt";

/** 1 hour in milliseconds — refresh threshold before expiry */
const REFRESH_THRESHOLD_MS = 60 * 60 * 1000;

let inFlightRefreshPromise: Promise<string | null> | null = null;

/**
 * Request a challenge message for wallet-based authentication.
 */
export async function getChallenge(
  walletAddress: string,
  signal?: AbortSignal
): Promise<string> {
  const response = await apiClient.get<{ challenge: string }>(
    `/auth/challenge?address=${encodeURIComponent(walletAddress)}`,
    undefined,
    signal,
    { bypassCache: true }
  );
  return requireApiData(response.data).challenge;
}

/**
 * Submit a signed challenge to authenticate and receive JWT tokens.
 */
export async function verifySignature(
  walletAddress: string,
  signedChallenge: string,
  signal?: AbortSignal
): Promise<AuthTokens> {
  const response = await apiClient.post<AuthTokens>(
    "/auth/verify",
    {
      walletAddress,
      signedChallenge,
    },
    undefined,
    signal
  );
  return requireApiData(response.data);
}

/**
 * Fetch the authenticated user's profile.
 */
export async function getProfile(
  jwt: string,
  signal?: AbortSignal
): Promise<UserProfile> {
  const validToken = await getValidToken();
  const token = validToken || jwt;
  const response = await apiClient.get<UserProfile>(
    "/auth/profile",
    token,
    signal
  );
  return requireApiData(response.data);
}

/**
 * Create or update the user's onboarding profile.
 */
export async function updateProfile(
  jwt: string,
  profile: Partial<UserProfile>,
  signal?: AbortSignal
): Promise<UserProfile> {
  const validToken = await getValidToken();
  const token = validToken || jwt;
  const response = await apiClient.put<UserProfile>(
    "/auth/profile",
    profile,
    token,
    signal
  );
  return requireApiData(response.data);
}

/**
 * Upload a new avatar image for the authenticated user.
 */
export async function uploadAvatar(
  jwt: string,
  file: File,
  signal?: AbortSignal
): Promise<{ avatarUrl: string }> {
  const validToken = await getValidToken();
  const token = validToken || jwt;
  const formData = new FormData();
  formData.append("avatar", file);
  const response = await apiClient.postFormData<{ avatarUrl: string }>(
    "/auth/profile/avatar",
    formData,
    token,
    signal
  );
  return requireApiData(response.data);
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Refresh an access token via POST /auth/refresh, falling back to
 * /v1/auth/refresh.
 *
 * Both paths are relative to BASE_URL, which already ends in `/api`, so
 * neither may repeat the `/api` segment — otherwise the request lands on
 * `/api/api/v1/auth/refresh` and 404s (#680).
 */
export async function refreshToken(
  token: string,
  signal?: AbortSignal
): Promise<AuthTokens> {
  try {
    const response = await apiClient.post<AuthTokens>(
      "/auth/refresh",
      { refreshToken: token },
      undefined,
      signal
    );
    return requireApiData(response.data);
  } catch (primaryError) {
    // Fallback for backends that mount the refresh route under /api/v1.
    try {
      const response = await apiClient.post<AuthTokens>(
        "/v1/auth/refresh",
        { refreshToken: token },
        undefined,
        signal
      );
      return requireApiData(response.data);
    } catch (fallbackError) {
      // Surface both failures. Rethrowing only the primary error masks
      // whichever attempt actually doomed the refresh (#680).
      throw new Error(
        `Token refresh failed. /auth/refresh: ${describeError(primaryError)}; /v1/auth/refresh: ${describeError(fallbackError)}`
      );
    }
  }
}

/**
 * Check JWT expiry before requests and automatically refresh if within 1 hour of expiry.
 * If expired and cannot be refreshed, triggers re-authentication.
 */
export async function getValidToken(): Promise<string | null> {
  const store = useAuthStore.getState();
  const { jwt, refreshToken: storedRefreshToken, tokenExpiresAt } = store;

  if (!jwt) return null;

  const now = Date.now();
  const expiry = tokenExpiresAt ?? getTokenExpiry(jwt);

  // If already expired, attempt refresh or trigger re-authentication
  if (expiry && expiry <= now) {
    if (storedRefreshToken) {
      return executeRefresh(storedRefreshToken);
    }
    store.disconnect();
    store.setError("Session expired. Please reconnect your wallet.");
    return null;
  }

  // If within 1 hour of expiry, refresh automatically
  if (expiry && expiry - now <= REFRESH_THRESHOLD_MS && storedRefreshToken) {
    return executeRefresh(storedRefreshToken);
  }

  return jwt;
}

/**
 * Run a token refresh at most once at a time, whoever asks.
 *
 * The request-driven path (getValidToken) and the timer-driven path
 * (useTokenRefresh) share this single in-flight promise, so a timer tick and
 * an authenticated API call inside the pre-expiry window cannot double-submit
 * the same refresh token and race a rotating refresh token into a revoked
 * one (#681). Both callers also store the refreshed pair through
 * applyRefreshedTokens, so the store is written by one code path.
 */
export async function executeRefresh(
  refreshTokenStr: string
): Promise<string | null> {
  if (inFlightRefreshPromise) {
    return inFlightRefreshPromise;
  }

  inFlightRefreshPromise = (async () => {
    try {
      const tokens = await refreshToken(refreshTokenStr);
      useAuthStore
        .getState()
        .applyRefreshedTokens(
          tokens.accessToken,
          tokens.expiresIn,
          tokens.refreshToken
        );
      return tokens.accessToken;
    } catch {
      if (isTokenExpired(useAuthStore.getState().jwt)) {
        useAuthStore.getState().disconnect();
        useAuthStore
          .getState()
          .setError("Session expired. Please reconnect your wallet.");
      }
      return null;
    } finally {
      inFlightRefreshPromise = null;
    }
  })();

  return inFlightRefreshPromise;
}

/**
 * Fetch all active sessions for the authenticated user.
 */
export async function getSessions(
  jwt: string,
  signal?: AbortSignal
): Promise<UserSession[]> {
  const validToken = await getValidToken();
  const token = validToken || jwt;
  const response = await apiClient.get<UserSession[]>(
    "/auth/sessions",
    token,
    signal
  );
  return requireApiData(response.data);
}

/**
 * Revoke an active user session by session ID.
 */
export async function revokeSession(
  jwt: string,
  sessionId: string,
  signal?: AbortSignal
): Promise<{ success: boolean }> {
  const validToken = await getValidToken();
  const token = validToken || jwt;
  const response = await apiClient.delete<{ success: boolean }>(
    `/auth/sessions/${encodePathParam(sessionId, "sessionId")}`,
    token,
    signal
  );
  return response.data ?? { success: true };
}
