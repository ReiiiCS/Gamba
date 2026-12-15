export const DEFAULT_RTP = 0.97;
export const MIN_CRASH_POINT = 1;
const UINT32_RANGE = 0x1_0000_0000;

/**
 * Returns a cryptographically random uint32.
 * Inject a deterministic function in tests.
 */
export function randomUint32(randomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto)): number {
  const sample = new Uint32Array(1);
  randomValues(sample);
  return sample[0];
}

/**
 * Convert a uniform uint32 sample into a crash point.
 *
 * Standard crash distribution:
 *   U in (0, 1], derived from the random sample
 *   crash = floor((RTP / (1 - U)) * 100) / 100
 *
 * Properties:
 * - P(reach m) ~= RTP / m for m > 1, so expected return is ~RTP at every
 *   cashout target.
 * - The house edge appears as instant 1.00x crashes (about (1-RTP) of rounds).
 */
export function crashPointFromUint32(
  value: number,
  { rtp = DEFAULT_RTP }: { rtp?: number } = {},
): number {
  if (!Number.isFinite(rtp) || rtp <= 0 || rtp > 1) {
    throw new Error("rtp must be between 0 (exclusive) and 1 (inclusive)");
  }
  if (!Number.isInteger(value) || value < 0 || value >= UINT32_RANGE) {
    throw new Error("value must be a uint32 integer");
  }

  // Map to (0, 1] so 1-U is in [0, 1) and never negative.
  const u = (value + 1) / UINT32_RANGE;
  const raw = (rtp / (1 - u)) * 100;
  const point = Math.floor(raw) / 100;
  return Math.max(MIN_CRASH_POINT, point);
}

export function generateCrashPoint(options?: { rtp?: number; randomUint32?: () => number }): number {
  const sample = (options?.randomUint32 ?? randomUint32)();
  return crashPointFromUint32(sample, { rtp: options?.rtp });
}
