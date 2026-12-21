import { describe, it, expect } from "vitest";
import { GET, dynamic } from "./route";

describe("GET /api/health", () => {
  it("opts out of static optimization", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("returns ok status with no-store Cache-Control header", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");

    const body = await response.json();
    expect(body.status).toBe("ok");
    expect(typeof body.timestamp).toBe("string");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });
});
