import { describe, it, expect } from "vitest";
import { renderHook } from "@testing-library/react";
import { useDebounce } from "./useDebounce";

describe("useDebounce", () => {
  it("returns the initial value straight away", () => {
    const { result } = renderHook(() => useDebounce("a", 50));
    expect(result.current).toBe("a");
  });
});
