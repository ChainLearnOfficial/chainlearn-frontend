import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { QrCode, encodeQrMatrix } from "@/components/credentials/qr-code";

const URL = "https://chainlearn.netlify.app/verify/cred-123";

function hasFinderPattern(m: boolean[][], top: number, left: number) {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const ring = r === 0 || r === 6 || c === 0 || c === 6;
      const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      if (m[top + r][left + c] !== (ring || core)) return false;
    }
  }
  return true;
}

describe("encodeQrMatrix", () => {
  it("produces a valid QR symbol size (21 + 4n modules)", () => {
    const m = encodeQrMatrix(URL)!;
    expect(m).not.toBeNull();
    expect(m.length).toBeGreaterThanOrEqual(21);
    expect((m.length - 17) % 4).toBe(0);
    m.forEach((row) => expect(row).toHaveLength(m.length));
  });

  it("places the three finder patterns and timing patterns per the QR spec", () => {
    const m = encodeQrMatrix(URL)!;
    const n = m.length;
    expect(hasFinderPattern(m, 0, 0)).toBe(true);
    expect(hasFinderPattern(m, 0, n - 7)).toBe(true);
    expect(hasFinderPattern(m, n - 7, 0)).toBe(true);
    for (let i = 8; i < n - 8; i++) {
      expect(m[6][i]).toBe(i % 2 === 0);
      expect(m[i][6]).toBe(i % 2 === 0);
    }
  });

  it("encodes the actual value, so different URLs give different codes", () => {
    const a = encodeQrMatrix(URL)!;
    const b = encodeQrMatrix(URL.replace("123", "456"))!;
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
    expect(JSON.stringify(encodeQrMatrix(URL))).toBe(JSON.stringify(a));
  });

  it("grows the symbol for longer data instead of truncating it", () => {
    const short = encodeQrMatrix("https://x.io")!;
    const long = encodeQrMatrix(`${URL}?ref=${"a".repeat(200)}`)!;
    expect(long.length).toBeGreaterThan(short.length);
  });

  it("returns null for empty or unencodable values", () => {
    expect(encodeQrMatrix("")).toBeNull();
    expect(encodeQrMatrix("a".repeat(5000))).toBeNull();
  });
});

describe("QrCode", () => {
  it("renders an accessible SVG with a quiet zone around the symbol", () => {
    render(<QrCode value={URL} size={160} />);
    const svg = screen.getByRole("img", { name: `QR code for ${URL}` });
    expect(svg.tagName.toLowerCase()).toBe("svg");
    expect(svg).toHaveAttribute("width", "160");
    const modules = Number(svg.getAttribute("data-qr-modules"));
    expect(svg.getAttribute("viewBox")).toBe(
      `0 0 ${modules + 8} ${modules + 8}`
    );
    // Top-left finder pattern starts after the 4-module quiet zone.
    expect(svg.querySelector("path")?.getAttribute("d")).toMatch(
      /^M4 4h1v1h-1z/
    );
  });

  it("renders a placeholder when the value cannot be encoded", () => {
    render(<QrCode value="" />);
    expect(
      screen.getByRole("img", { name: "QR code unavailable" })
    ).toBeInTheDocument();
  });
});
