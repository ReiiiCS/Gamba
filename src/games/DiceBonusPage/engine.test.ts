import { describe, expect, it } from "vitest";
import {
  DICE_BONUS_CHANCES,
  DICE_MULTIPLIERS,
  cryptoRandomInt,
  randomDice,
  rollDice,
  type RandomInt,
} from "./engine";

function sequence(values: number[]): RandomInt {
  let index = 0;
  return () => values[index++] ?? 0;
}

describe("dice bonus engine", () => {
  it("uses the requested hidden odds", () => {
    expect(DICE_BONUS_CHANCES).toEqual({ one: 100_000, two: 1_000_000 });
    expect(DICE_MULTIPLIERS).toEqual({ one: 2, two: 5 });
  });

  it("awards x2 when the single winning draw is hit with one die", () => {
    const result = rollDice("one", () => 0);

    expect(result).toEqual({ mode: "one", dice: [6], won: true, multiplier: 2 });
  });

  it("never reveals a 6 when a one-die roll loses", () => {
    const result = rollDice("one", sequence([1, 4]));

    expect(result.won).toBe(false);
    expect(result.multiplier).toBe(0);
    expect(result.dice[0]).toBeGreaterThanOrEqual(1);
    expect(result.dice[0]).toBeLessThan(6);
  });

  it("awards x5 on the single winning draw with two dice", () => {
    const result = rollDice("two", () => 0);

    expect(result).toEqual({ mode: "two", dice: [6, 6], won: true, multiplier: 5 });
  });

  it("never reveals double six when a two-dice roll loses", () => {
    const result = rollDice("two", sequence([1, 0, 3]));

    expect(result.won).toBe(false);
    expect(result.multiplier).toBe(0);
    expect(result.dice).toEqual([1, 4]);
  });

  it("re-rolls a losing double-six reveal", () => {
    const result = rollDice("two", sequence([1, 5, 5, 0, 2]));

    expect(result.won).toBe(false);
    expect(result.dice).toEqual([1, 3]);
  });

  it("produces animation faces inside the normal die range", () => {
    const faces = randomDice("two", sequence([0, 5]));

    expect(faces).toEqual([1, 6]);
  });

  it("draws crypto integers inside the requested range", () => {
    for (let index = 0; index < 50; index += 1) {
      const value = cryptoRandomInt(6);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(6);
    }
  });

  it("rejects invalid draw ranges", () => {
    expect(() => cryptoRandomInt(0)).toThrow();
    expect(() => cryptoRandomInt(1.5)).toThrow();
  });
});
