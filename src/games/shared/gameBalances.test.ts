import { describe, expect, it } from "vitest";
import {
  GAME_BALANCE_TARGETS,
  applyMultiplier,
  awardRandomGame,
  pickRandomTarget,
  readAllGameBalances,
  readGameBalance,
  writeGameBalance,
  type GameBalanceId,
} from "./gameBalances";
import type { BalanceStorage } from "./usePersistentBalance";

function createStorage(): BalanceStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
  };
}

function target(id: GameBalanceId) {
  const found = GAME_BALANCE_TARGETS.find((game) => game.id === id);
  if (!found) throw new Error(`Missing game target: ${id}`);
  return found;
}

describe("cross-game balances", () => {
  it("registers every playable game", () => {
    expect(GAME_BALANCE_TARGETS).toHaveLength(7);
    expect(new Set(GAME_BALANCE_TARGETS.map((game) => game.id)).size).toBe(7);
    expect(new Set(GAME_BALANCE_TARGETS.map((game) => game.storageKey)).size).toBe(7);
    expect(GAME_BALANCE_TARGETS.some((game) => game.id === "crash")).toBe(true);
  });

  it("reads missing balances from the game's starting balance", () => {
    const storage = createStorage();

    for (const game of GAME_BALANCE_TARGETS) {
      expect(readGameBalance(game, storage)).toBe(game.startingBalance);
    }
  });

  it("writes plain-number balances without touching other games", () => {
    const storage = createStorage();
    writeGameBalance(target("slots"), 1750, storage);

    expect(readGameBalance(target("slots"), storage)).toBe(1750);
    expect(readGameBalance(target("mines"), storage)).toBe(1000);
  });

  it("preserves Lucky Wheel spin history when updating its balance", () => {
    const storage = createStorage();
    const wheel = target("luckywheel");
    const spins = [{ id: "spin-1" }, { id: "spin-2" }];
    storage.setItem(wheel.storageKey, JSON.stringify({ balance: 1200, spins }));

    writeGameBalance(wheel, 6000, storage);

    const stored = JSON.parse(storage.getItem(wheel.storageKey) ?? "{}");
    expect(stored).toEqual({ balance: 6000, spins });
    expect(readGameBalance(wheel, storage)).toBe(6000);
  });

  it("falls back safely when stored data is malformed", () => {
    const storage = createStorage();
    const wheel = target("luckywheel");
    storage.setItem(wheel.storageKey, "not-json");

    expect(readGameBalance(wheel, storage)).toBe(wheel.startingBalance);
    expect(readGameBalance(target("slots"), storage)).toBe(1000);
  });

  it("multiplies the chosen game's current balance", () => {
    const storage = createStorage();
    const plinko = target("plinko");
    writeGameBalance(plinko, 1200, storage);

    const award = applyMultiplier(plinko, 5, storage);

    expect(award).toMatchObject({ previous: 1200, next: 6000, multiplier: 5 });
    expect(readGameBalance(plinko, storage)).toBe(6000);
  });

  it("clamps awards to a safe integer", () => {
    const storage = createStorage();
    const mines = target("mines");
    writeGameBalance(mines, Number.MAX_SAFE_INTEGER, storage);

    const award = applyMultiplier(mines, 5, storage);

    expect(award.next).toBe(Number.MAX_SAFE_INTEGER);
    expect(readGameBalance(mines, storage)).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("picks a game from a deterministic random index", () => {
    expect(pickRandomTarget(undefined, () => 0).id).toBe(GAME_BALANCE_TARGETS[0].id);
    expect(pickRandomTarget(undefined, () => GAME_BALANCE_TARGETS.length - 1).id).toBe(
      GAME_BALANCE_TARGETS[GAME_BALANCE_TARGETS.length - 1].id,
    );
  });

  it("awards a multiplier to a random game", () => {
    const storage = createStorage();
    const award = awardRandomGame(2, { storage, randomIndex: () => 0 });

    expect(award.target.id).toBe(GAME_BALANCE_TARGETS[0].id);
    expect(award.previous).toBe(1000);
    expect(award.next).toBe(2000);
    expect(readGameBalance(award.target, storage)).toBe(2000);
  });

  it("reports every game's balance for the bonus board", () => {
    const storage = createStorage();
    writeGameBalance(target("roulette"), 3400, storage);

    const balances = readAllGameBalances(storage);
    const roulette = balances.find((entry) => entry.target.id === "roulette");

    expect(balances).toHaveLength(7);
    expect(roulette?.balance).toBe(3400);
  });
});
