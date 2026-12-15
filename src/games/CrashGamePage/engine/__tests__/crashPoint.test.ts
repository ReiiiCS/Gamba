import { describe, expect, it } from "vitest";
import { crashPointFromUint32, DEFAULT_RTP, generateCrashPoint } from "../crashPoint";

describe("crashPointFromUint32", () => {
  it("returns 1.00x for the lowest sample (instant crash bucket)", () => {
    expect(crashPointFromUint32(0, { rtp: 0.97 })).toBe(1);
  });

  it("uses the inverse distribution formula", () => {
    // u = (value + 1) / 2^32, crash = floor((rtp/(1-u))*100)/100
    expect(crashPointFromUint32(0xfffffffe, { rtp: 0.97 })).toBeGreaterThan(1000000);
  });

  it("produces a 1.00x instant crash for roughly the house edge share", () => {
    // First 3% of uint32 space should map to < 1.01 (i.e. 1.00x after floor).
    const edgeCutoff = Math.floor(0.03 * 0x1_0000_0000) - 1;
    expect(crashPointFromUint32(edgeCutoff, { rtp: 0.97 })).toBe(1);
  });

  it("returns values above 1.00x outside the instant-crash bucket", () => {
    const outsideEdge = Math.floor(0.5 * 0x1_0000_0000);
    expect(crashPointFromUint32(outsideEdge, { rtp: 0.97 })).toBeGreaterThan(1);
  });

  it("respects custom rtp", () => {
    const sample = 2_000_000_000;
    expect(crashPointFromUint32(sample, { rtp: 1 })).toBeGreaterThan(
      crashPointFromUint32(sample, { rtp: 0.97 }),
    );
  });

  it("never returns below 1.00", () => {
    for (const value of [0, 1, 100, 123456]) {
      expect(crashPointFromUint32(value, { rtp: DEFAULT_RTP })).toBeGreaterThanOrEqual(1);
    }
  });

  it("rejects invalid inputs", () => {
    expect(() => crashPointFromUint32(-1)).toThrow();
    expect(() => crashPointFromUint32(1.2)).toThrow();
    expect(() => crashPointFromUint32(0x1_0000_0000)).toThrow();
    expect(() => crashPointFromUint32(0, { rtp: 0 })).toThrow();
    expect(() => crashPointFromUint32(0, { rtp: 1.1 })).toThrow();
  });
});

describe("generateCrashPoint", () => {
  it("uses the provided random source", () => {
    const point = generateCrashPoint({ randomUint32: () => 0 });
    expect(point).toBe(1);
  });
});

describe("distribution sanity", () => {
  it("keeps average crash payout near RTP over many samples", () => {
    // Deterministic pseudo-random sequence (LCG) for a stable test.
    let state = 123456789;
    const next = () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state;
    };

    const rounds = 20000;
    let total = 0;
    for (let i = 0; i < rounds; i += 1) {
      // Simulate cashing out at 2x whenever possible.
      const point = crashPointFromUint32(next(), { rtp: 0.97 });
      total += point >= 2 ? 2 : 0;
    }

    const averageReturn = total / rounds;
    // Theoretical return at 2x is ~0.97. Allow sampling noise.
    expect(averageReturn).toBeGreaterThan(0.9);
    expect(averageReturn).toBeLessThan(1.04);
  });
});
