import {
  getBrowserStorage,
  loadGameBalance,
  saveGameBalance,
  type BalanceStorage,
} from "./usePersistentBalance";

export type GameBalanceId =
  "cases" | "roulette" | "luckywheel" | "slots" | "plinko" | "mines" | "blackjack";

type GameBalanceFormat = "number" | "luckywheel";

export type GameBalanceTarget = {
  id: GameBalanceId;
  name: string;
  storageKey: string;
  startingBalance: number;
  format: GameBalanceFormat;
};

/**
 * Every playable game keeps its own virtual chip balance. The dice bonus writes
 * directly to these keys, so the award shows up the next time that game opens.
 */
export const GAME_BALANCE_TARGETS: readonly GameBalanceTarget[] = [
  {
    id: "cases",
    name: "Neon Vault",
    storageKey: "playroom.balance.cases.v1",
    startingBalance: 1000,
    format: "number",
  },
  {
    id: "roulette",
    name: "Roulette Wheel",
    storageKey: "playroom.balance.roulette.v1",
    startingBalance: 1000,
    format: "number",
  },
  {
    id: "luckywheel",
    name: "Lucky Wheel",
    storageKey: "playroom.luckywheel.v1",
    startingBalance: 1000,
    format: "luckywheel",
  },
  {
    id: "slots",
    name: "Lucky Reels",
    storageKey: "playroom.balance.slots.v1",
    startingBalance: 1000,
    format: "number",
  },
  {
    id: "plinko",
    name: "Gold Drop",
    storageKey: "playroom.balance.plinko.v1",
    startingBalance: 1000,
    format: "number",
  },
  {
    id: "mines",
    name: "Neon Mines",
    storageKey: "playroom.balance.mines.v1",
    startingBalance: 1000,
    format: "number",
  },
  {
    id: "blackjack",
    name: "Neon Blackjack",
    storageKey: "gamba_blackjack_balance_v1",
    startingBalance: 1000,
    format: "number",
  },
];

type LuckyWheelState = {
  balance: number;
  spins: unknown[];
};

export type RandomIndex = (length: number) => number;

export type GameBalanceAward = {
  target: GameBalanceTarget;
  previous: number;
  next: number;
  multiplier: number;
};

export type AwardRandomGameOptions = {
  storage?: BalanceStorage | null;
  targets?: readonly GameBalanceTarget[];
  randomIndex?: RandomIndex;
};

function clampBalance(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value)));
}

function readLuckyWheelState(
  target: GameBalanceTarget,
  storage: BalanceStorage | null,
): LuckyWheelState {
  try {
    const raw = storage?.getItem(target.storageKey);
    if (!raw) return { balance: target.startingBalance, spins: [] };

    const parsed = JSON.parse(raw) as { balance?: unknown; spins?: unknown };
    const balance =
      typeof parsed.balance === "number" && Number.isFinite(parsed.balance) && parsed.balance >= 0
        ? clampBalance(parsed.balance)
        : target.startingBalance;

    return { balance, spins: Array.isArray(parsed.spins) ? parsed.spins : [] };
  } catch {
    return { balance: target.startingBalance, spins: [] };
  }
}

export function readGameBalance(
  target: GameBalanceTarget,
  storage: BalanceStorage | null = getBrowserStorage(),
): number {
  if (target.format === "luckywheel") {
    return readLuckyWheelState(target, storage).balance;
  }

  return loadGameBalance(target.storageKey, target.startingBalance, storage);
}

export function writeGameBalance(
  target: GameBalanceTarget,
  balance: number,
  storage: BalanceStorage | null = getBrowserStorage(),
): void {
  const safeBalance = clampBalance(balance);

  if (target.format === "luckywheel") {
    const state = readLuckyWheelState(target, storage);
    try {
      storage?.setItem(
        target.storageKey,
        JSON.stringify({ balance: safeBalance, spins: state.spins }),
      );
    } catch {
      // Keep the bonus page usable when browser storage is unavailable.
    }
    return;
  }

  saveGameBalance(target.storageKey, safeBalance, storage);
}

export function applyMultiplier(
  target: GameBalanceTarget,
  multiplier: number,
  storage: BalanceStorage | null = getBrowserStorage(),
): GameBalanceAward {
  const previous = readGameBalance(target, storage);
  const next = clampBalance(previous * multiplier);
  writeGameBalance(target, next, storage);
  return { target, previous, next, multiplier };
}

export function cryptoRandomIndex(length: number): number {
  if (!Number.isSafeInteger(length) || length <= 0) {
    throw new Error("length must be a positive integer");
  }

  const sample = new Uint32Array(1);
  const range = 0x1_0000_0000;
  const acceptedRange = range - (range % length);

  do {
    globalThis.crypto.getRandomValues(sample);
  } while (sample[0] >= acceptedRange);

  return sample[0] % length;
}

export function pickRandomTarget(
  targets: readonly GameBalanceTarget[] = GAME_BALANCE_TARGETS,
  randomIndex: RandomIndex = cryptoRandomIndex,
): GameBalanceTarget {
  return targets[randomIndex(targets.length)];
}

export function awardRandomGame(
  multiplier: number,
  options: AwardRandomGameOptions = {},
): GameBalanceAward {
  const targets = options.targets ?? GAME_BALANCE_TARGETS;
  const randomIndex = options.randomIndex ?? cryptoRandomIndex;
  const storage = options.storage === undefined ? getBrowserStorage() : options.storage;
  const target = pickRandomTarget(targets, randomIndex);

  return applyMultiplier(target, multiplier, storage);
}

export function readAllGameBalances(
  storage: BalanceStorage | null = getBrowserStorage(),
): Array<{ target: GameBalanceTarget; balance: number }> {
  return GAME_BALANCE_TARGETS.map((target) => ({
    target,
    balance: readGameBalance(target, storage),
  }));
}
