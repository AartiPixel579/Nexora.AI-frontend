import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { FLASH_MS, useFlash } from "./use-flash";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useFlash", () => {
  it("shows a message, then clears it by itself after a few seconds", () => {
    const { result } = renderHook(() => useFlash<string>());

    act(() => result.current[1]("Riya was added."));
    expect(result.current[0]).toBe("Riya was added.");

    act(() => vi.advanceTimersByTime(FLASH_MS - 1));
    expect(result.current[0]).toBe("Riya was added.");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current[0]).toBeNull();
  });

  it("a new message gets its own full time", () => {
    const { result } = renderHook(() => useFlash<string>());

    act(() => result.current[1]("first"));
    act(() => vi.advanceTimersByTime(FLASH_MS - 1000));
    act(() => result.current[1]("second"));
    act(() => vi.advanceTimersByTime(FLASH_MS - 1));
    expect(result.current[0]).toBe("second");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current[0]).toBeNull();
  });

  it("can be cleared at once, and does nothing after the page is left", () => {
    const { result, unmount } = renderHook(() => useFlash<string>());

    act(() => result.current[1]("done"));
    act(() => result.current[1](null));
    expect(result.current[0]).toBeNull();

    act(() => result.current[1]("again"));
    unmount();
    expect(() => vi.advanceTimersByTime(FLASH_MS)).not.toThrow();
  });
});
