/**
 * Visual multiplier growth curve.
 *
 * The crash point is decided independently; this curve only controls how the
 * multiplier climbs on screen. It rises quickly at first then accelerates,
 * similar to common crash games.
 */
export const GROWTH_RATE_PER_MS = 0.00006;
export const START_MULTIPLIER = 1;
export const DISPLAY_CAP = 10000;

export function multiplierAtElapsed(elapsedMs: number, growthRatePerMs = GROWTH_RATE_PER_MS): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return START_MULTIPLIER;
  const value = Math.exp(growthRatePerMs * elapsedMs);
  return Math.min(DISPLAY_CAP, Math.max(START_MULTIPLIER, value));
}

export function elapsedForMultiplier(multiplier: number, growthRatePerMs = GROWTH_RATE_PER_MS): number {
  if (!Number.isFinite(multiplier) || multiplier <= START_MULTIPLIER) return 0;
  return Math.log(multiplier) / growthRatePerMs;
}

export function formatMultiplier(multiplier: number): string {
  if (multiplier >= 100) return `${multiplier.toFixed(0)}×`;
  if (multiplier >= 10) return `${multiplier.toFixed(1)}×`;
  return `${multiplier.toFixed(2)}×`;
}
