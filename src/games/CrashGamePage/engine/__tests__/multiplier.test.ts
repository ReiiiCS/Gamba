import { describe, expect, it } from "vitest";
import { elapsedForMultiplier, formatMultiplier, multiplierAtElapsed } from "../multiplier";

describe("multiplierAtElapsed", () => {
  it("starts at 1.00x", () => {
    expect(multiplierAtElapsed(0)).toBe(1);
    expect(multiplierAtElapsed(-10)).toBe(1);
  });

  it("grows monotonically over time", () => {
    const a = multiplierAtElapsed(1000);
    const b = multiplierAtElapsed(2000);
    const c = multiplierAtElapsed(5000);
    expect(a).toBeGreaterThan(1);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
  });
});

describe("elapsedForMultiplier", () => {
  it("is the inverse of multiplierAtElapsed", () => {
    const elapsed = 4200;
    const multiplier = multiplierAtElapsed(elapsed);
    expect(elapsedForMultiplier(multiplier)).toBeCloseTo(elapsed, 6);
  });

  it("returns 0 for <= 1x", () => {
    expect(elapsedForMultiplier(1)).toBe(0);
    expect(elapsedForMultiplier(0.5)).toBe(0);
  });
});

describe("formatMultiplier", () => {
  it("formats with sensible precision", () => {
    expect(formatMultiplier(1)).toBe("1.00×");
    expect(formatMultiplier(2.5)).toBe("2.50×");
    expect(formatMultiplier(12.34)).toBe("12.3×");
    expect(formatMultiplier(123.4)).toBe("123×");
  });
});
