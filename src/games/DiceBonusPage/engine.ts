export type DiceMode = "one" | "two";

export type RandomInt = (maxExclusive: number) => number;

export type DiceRollResult = {
  mode: DiceMode;
  dice: number[];
  won: boolean;
  multiplier: number;
};

/**
 * The dice are weighted: a roll only lands on 6 (or double six) for the single
 * winning draw in each mode. These constants are intentionally private to the
 * engine and are never shown in the interface.
 */
export const DICE_BONUS_CHANCES: Record<DiceMode, number> = {
  one: 100_000,
  two: 1_000_000,
};

export const DICE_MULTIPLIERS: Record<DiceMode, number> = {
  one: 2,
  two: 5,
};

function assertMaxExclusive(maxExclusive: number): void {
  if (!Number.isSafeInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error("maxExclusive must be a positive integer");
  }
}

export function cryptoRandomInt(maxExclusive: number): number {
  assertMaxExclusive(maxExclusive);

  const sample = new Uint32Array(1);
  const range = 0x1_0000_0000;
  const acceptedRange = range - (range % maxExclusive);

  do {
    globalThis.crypto.getRandomValues(sample);
  } while (sample[0] >= acceptedRange);

  return sample[0] % maxExclusive;
}

function fairFace(randomInt: RandomInt): number {
  return 1 + randomInt(6);
}

function losingFaces(mode: DiceMode, randomInt: RandomInt): number[] {
  if (mode === "one") {
    // A losing single die never shows a 6.
    return [1 + randomInt(5)];
  }

  let first = fairFace(randomInt);
  let second = fairFace(randomInt);
  while (first === 6 && second === 6) {
    first = fairFace(randomInt);
    second = fairFace(randomInt);
  }
  return [first, second];
}

export function rollDice(mode: DiceMode, randomInt: RandomInt = cryptoRandomInt): DiceRollResult {
  const won = randomInt(DICE_BONUS_CHANCES[mode]) === 0;
  const multiplier = won ? DICE_MULTIPLIERS[mode] : 0;

  if (!won) {
    return { mode, dice: losingFaces(mode, randomInt), won, multiplier };
  }

  return {
    mode,
    dice: mode === "one" ? [6] : [6, 6],
    won,
    multiplier,
  };
}

export function randomDice(mode: DiceMode, randomInt: RandomInt = cryptoRandomInt): number[] {
  const count = mode === "one" ? 1 : 2;
  return Array.from({ length: count }, () => fairFace(randomInt));
}
