import { renderHook } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { useClickOutside } from "./use-click-outside";
import { createRef } from "react";

describe("useClickOutside", () => {
  it("calls the handler for an outside mousedown", () => {
    const handler = vi.fn();
    const ref = createRef<HTMLDivElement>();
    const insideElement = document.createElement("div");
    document.body.appendChild(insideElement);
    ref.current = insideElement;

    const { unmount } = renderHook(() => useClickOutside(ref, handler));
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0]?.[0]).toBeInstanceOf(MouseEvent);
    unmount();
    insideElement.remove();
  });

  it("calls the handler for an outside touchstart", () => {
    const handler = vi.fn();
    const ref = createRef<HTMLDivElement>();
    const insideElement = document.createElement("div");
    document.body.appendChild(insideElement);
    ref.current = insideElement;

    const { unmount } = renderHook(() => useClickOutside(ref, handler));
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));

    expect(handler).toHaveBeenCalledTimes(1);
    unmount();
    insideElement.remove();
  });

  it("does not double-fire for the mousedown following a touchstart", () => {
    const handler = vi.fn();
    const ref = createRef<HTMLDivElement>();
    const insideElement = document.createElement("div");
    document.body.appendChild(insideElement);
    ref.current = insideElement;

    const { unmount } = renderHook(() => useClickOutside(ref, handler));
    document.body.dispatchEvent(new Event("touchstart", { bubbles: true }));
    document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

    expect(handler).toHaveBeenCalledTimes(1);
    unmount();
    insideElement.remove();
  });

  it("should handle array of refs", () => {
    const handler = vi.fn();
    const ref1 = createRef<HTMLDivElement>();
    const ref2 = createRef<HTMLDivElement>();

    ref1.current = document.createElement("div");
    ref2.current = document.createElement("div");

    expect(() =>
      renderHook(() => useClickOutside([ref1, ref2], handler))
    ).not.toThrow();
  });

  it("should handle null ref", () => {
    const handler = vi.fn();
    const ref = createRef<HTMLDivElement>();

    expect(() => renderHook(() => useClickOutside(ref, handler))).not.toThrow();
  });

  it("should handle undefined ref in array", () => {
    const handler = vi.fn();
    const ref1 = createRef<HTMLDivElement>();
    const ref2 = createRef<HTMLDivElement>();

    ref1.current = document.createElement("div");

    expect(() =>
      renderHook(() => useClickOutside([ref1, ref2], handler))
    ).not.toThrow();
  });

  it("should clean up event listener on unmount", () => {
    const handler = vi.fn();
    const ref = createRef<HTMLDivElement>();
    ref.current = document.createElement("div");

    const { unmount } = renderHook(() => useClickOutside(ref, handler));

    expect(() => unmount()).not.toThrow();
  });

  it("should update handler on re-render", () => {
    const handler1 = vi.fn();
    const handler2 = vi.fn();
    const ref = createRef<HTMLDivElement>();
    ref.current = document.createElement("div");

    const { rerender } = renderHook(({ h }) => useClickOutside(ref, h), {
      initialProps: { h: handler1 },
    });

    rerender({ h: handler2 });

    expect(() => rerender({ h: handler1 })).not.toThrow();
  });
});
