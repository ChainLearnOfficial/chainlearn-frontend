import { renderHook, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useTokenPrice } from "./use-token-price";

const API_URL = "https://api.stellarindex.io/v1/price";
const USDC_ISSUER = "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";

function jsonResponse(body: unknown, ok = true) {
  return {
    ok,
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

describe("useTokenPrice", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("starts in a loading state with no rate or error", () => {
    fetchMock.mockReturnValue(new Promise(() => {}));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    expect(result.current.usdLoading).toBe(true);
    expect(result.current.usdRate).toBeNull();
    expect(result.current.error).toBe(false);
  });

  it("fetches and returns the live USD price", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { price: "0.1234" } }));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(0.1234);
    expect(result.current.error).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_URL}?asset=XLM&quote=fiat:USD`
    );
  });

  it("accepts a numeric price and includes the issuer in the asset", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ data: { price: 1.01 } }));

    const { result } = renderHook(() => useTokenPrice("USDC", USDC_ISSUER));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(1.01);
    expect(result.current.error).toBe(false);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${API_URL}?asset=${encodeURIComponent(`USDC-${USDC_ISSUER}`)}&quote=fiat:USD`
    );
  });

  it.each([
    ["missing price", { data: {} }],
    ["zero price", { data: { price: "0" } }],
    ["negative price", { data: { price: "-2" } }],
    ["non-numeric price", { data: { price: "abc" } }],
    ["missing data", {}],
  ])("treats a %s as a failed fetch", async (_label, body) => {
    fetchMock.mockResolvedValue(jsonResponse(body));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBeNull();
    expect(result.current.error).toBe(true);
  });

  it("falls back to the static price when the API returns an error status", async () => {
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "0.5");
    fetchMock.mockResolvedValue(jsonResponse({}, false));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(0.5);
    expect(result.current.error).toBe(true);
  });

  it("falls back to the static price when the network throws", async () => {
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "0.42");
    fetchMock.mockRejectedValue(new Error("Network down"));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(0.42);
    expect(result.current.error).toBe(true);
  });

  it("falls back to the static price when the response body is not JSON", async () => {
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "0.25");
    fetchMock.mockResolvedValue({
      ok: true,
      json: vi.fn().mockRejectedValue(new SyntaxError("Unexpected token")),
    } as unknown as Response);

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(0.25);
    expect(result.current.error).toBe(true);
  });

  it("returns null and an error when the API fails and no static price is set", async () => {
    fetchMock.mockRejectedValue(new Error("Network down"));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBeNull();
    expect(result.current.error).toBe(true);
  });

  it("ignores an invalid fallback price", async () => {
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "not-a-number");
    fetchMock.mockRejectedValue(new Error("Network down"));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBeNull();
    expect(result.current.error).toBe(true);
  });

  it("does not use the fallback when the live price succeeds", async () => {
    vi.stubEnv("NEXT_PUBLIC_FALLBACK_TOKEN_USD", "999");
    fetchMock.mockResolvedValue(jsonResponse({ data: { price: "2.5" } }));

    const { result } = renderHook(() => useTokenPrice("XLM"));

    await waitFor(() => expect(result.current.usdLoading).toBe(false));
    expect(result.current.usdRate).toBe(2.5);
    expect(result.current.error).toBe(false);
  });

  it("refetches when the nonce changes", async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ data: { price: "1" } }))
      .mockResolvedValueOnce(jsonResponse({ data: { price: "2" } }));

    const { result, rerender } = renderHook(
      ({ nonce }) => useTokenPrice("XLM", undefined, nonce),
      { initialProps: { nonce: 0 } }
    );

    await waitFor(() => expect(result.current.usdRate).toBe(1));

    rerender({ nonce: 1 });

    await waitFor(() => expect(result.current.usdRate).toBe(2));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("ignores a stale response after unmount", async () => {
    let resolveFetch: (value: Response) => void = () => {};
    fetchMock.mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );

    const { unmount } = renderHook(() => useTokenPrice("XLM"));
    unmount();

    resolveFetch(jsonResponse({ data: { price: "1" } }));
    await Promise.resolve();
    await Promise.resolve();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
