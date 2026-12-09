import { useEffect, useRef, useState, type CSSProperties } from "react";
import { awardRandomGame, readAllGameBalances, type GameBalanceId } from "../shared/gameBalances";
import { cryptoRandomInt, rollDice, type DiceMode } from "./engine";
import DiceFace, { DiceCube } from "./DiceFace";
import "./DiceBonusPage.css";

type Phase = "ready" | "rolling";

type RollRecord = {
  id: number;
  mode: DiceMode;
  dice: number[];
  won: boolean;
  multiplier: number;
  gameName?: string;
  previous?: number;
  next?: number;
};

type LandingOffset = {
  x: number;
  y: number;
};

type DieMotion = {
  startX: number;
  startY: number;
  spinX: number;
  spinY: number;
  spinZ: number;
};

type DieStyle = CSSProperties & {
  "--landing-x": string;
  "--landing-y": string;
  "--throw-start-x": string;
  "--throw-start-y": string;
  "--spin-x": string;
  "--spin-y": string;
  "--spin-z": string;
};

type ShadowStyle = CSSProperties & {
  "--landing-x": string;
  "--landing-y": string;
  "--roll-delay": string;
};

const ONE_DIE_LANDING_MS = 1150;
const TWO_DICE_FIRST_LANDING_MS = 1150;
const TWO_DICE_SECOND_LANDING_MS = 1270;
const SETTLE_MS = 1400;
const REDUCED_SETTLE_MS = 350;

// Landing offsets are percentages of the table, so a die can stop anywhere
// inside the felt while staying clear of the other die.
const LANDING_RANGE_X = 35;
const LANDING_RANGE_Y = 32;
const MIN_SEPARATION = 30;

const defaultMotion: DieMotion = {
  startX: -170,
  startY: -240,
  spinX: 720,
  spinY: 620,
  spinZ: -360,
};

// Each die may settle anywhere on the table. Two dice keep a minimum distance
// from each other so they read as separate dice instead of a stacked pair.
function randomLanding(): LandingOffset {
  return {
    x: randomBetween(-LANDING_RANGE_X, LANDING_RANGE_X),
    y: randomBetween(-LANDING_RANGE_Y, LANDING_RANGE_Y),
  };
}

function pickLandings(count: number): LandingOffset[] {
  if (count === 1) return [randomLanding()];

  for (let attempt = 0; attempt < 300; attempt += 1) {
    const first = randomLanding();
    const second = randomLanding();
    const distance = Math.hypot(first.x - second.x, first.y - second.y);

    if (distance >= MIN_SEPARATION) {
      return [first, second];
    }
  }

  return [
    { x: -LANDING_RANGE_X, y: 0 },
    { x: LANDING_RANGE_X, y: 0 },
  ];
}

function randomBetween(min: number, max: number): number {
  return min + cryptoRandomInt(max - min + 1);
}

/**
 * Only the throw and the tumble are random. The face each die settles on is
 * always the engine result, so the bonus odds are never affected by animation.
 */
function makeDieMotion(landing: LandingOffset): DieMotion {
  const direction = landing.x > 2 ? 1 : landing.x < -2 ? -1 : cryptoRandomInt(2) === 0 ? -1 : 1;

  return {
    startX: direction * randomBetween(130, 200),
    startY: -randomBetween(210, 300),
    spinX: randomBetween(540, 1080),
    spinY: (cryptoRandomInt(2) === 0 ? -1 : 1) * randomBetween(540, 1080),
    spinZ: (cryptoRandomInt(2) === 0 ? -1 : 1) * randomBetween(240, 720),
  };
}

function formatChips(value: number): string {
  if (value >= 1_000_000) {
    const millions = value / 1_000_000;
    return `${millions >= 100 ? Math.round(millions) : millions.toFixed(1).replace(/\.0$/, "")}M`;
  }

  return value.toLocaleString("en-US");
}

function ArrowIcon() {
  return <span aria-hidden="true">↗</span>;
}

export default function DiceBonusPage({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<DiceMode>("one");
  const [phase, setPhase] = useState<Phase>("ready");
  const [displayDice, setDisplayDice] = useState<number[]>([1]);
  const [landedDice, setLandedDice] = useState<(number | null)[]>([null]);
  const [motions, setMotions] = useState<DieMotion[]>([defaultMotion]);
  const [landings, setLandings] = useState<LandingOffset[]>([{ x: 0, y: 0 }]);
  const [result, setResult] = useState<RollRecord | null>(null);
  const [balances, setBalances] = useState(() => readAllGameBalances());
  const [history, setHistory] = useState<RollRecord[]>([]);
  const [winnerGameId, setWinnerGameId] = useState<GameBalanceId | null>(null);

  const closeButton = useRef<HTMLButtonElement>(null);
  const settleTimer = useRef<number | undefined>(undefined);
  const landingTimers = useRef<number[]>([]);
  const nextRollId = useRef(0);

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    closeButton.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.clearTimeout(settleTimer.current);
      landingTimers.current.forEach((timer) => window.clearTimeout(timer));
      landingTimers.current = [];
    };
  }, [onClose]);

  function clearLandingTimers() {
    landingTimers.current.forEach((timer) => window.clearTimeout(timer));
    landingTimers.current = [];
  }

  function chooseMode(nextMode: DiceMode) {
    if (phase === "rolling" || nextMode === mode) return;

    const count = nextMode === "one" ? 1 : 2;
    const nextLandings = pickLandings(count);
    clearLandingTimers();
    setMode(nextMode);
    setDisplayDice(Array(count).fill(1));
    setLandedDice(Array(count).fill(null));
    setLandings(nextLandings);
    setMotions(Array.from({ length: count }, (_, index) => makeDieMotion(nextLandings[index])));
    setResult(null);
    setWinnerGameId(null);
  }

  function roll() {
    if (phase === "rolling") return;

    const outcome = rollDice(mode);
    const count = mode === "one" ? 1 : 2;

    window.clearTimeout(settleTimer.current);
    clearLandingTimers();
    setPhase("rolling");
    setResult(null);
    setWinnerGameId(null);
    setDisplayDice(outcome.dice);
    setLandedDice(Array(count).fill(null));

    const nextLandings = pickLandings(count);
    setLandings(nextLandings);
    setMotions(Array.from({ length: count }, (_, index) => makeDieMotion(nextLandings[index])));

    if (!reduceMotion) {
      const landingTimes =
        count === 1
          ? [ONE_DIE_LANDING_MS]
          : [TWO_DICE_FIRST_LANDING_MS, TWO_DICE_SECOND_LANDING_MS];

      landingTimes.forEach((time, index) => {
        const timer = window.setTimeout(() => {
          setLandedDice((current) => {
            const next = [...current];
            next[index] = outcome.dice[index];
            return next;
          });
        }, time);
        landingTimers.current.push(timer);
      });
    }

    settleTimer.current = window.setTimeout(
      () => {
        setLandedDice(outcome.dice);

        nextRollId.current += 1;
        const record: RollRecord = {
          id: nextRollId.current,
          mode: outcome.mode,
          dice: outcome.dice,
          won: outcome.won,
          multiplier: outcome.multiplier,
        };

        if (outcome.won) {
          const award = awardRandomGame(outcome.multiplier);
          record.gameName = award.target.name;
          record.previous = award.previous;
          record.next = award.next;
          setWinnerGameId(award.target.id);
          setBalances(readAllGameBalances());
        }

        setResult(record);
        setHistory((current) => [record, ...current].slice(0, 6));
        setPhase("ready");
      },
      reduceMotion ? REDUCED_SETTLE_MS : SETTLE_MS,
    );
  }

  const rolling = phase === "rolling";
  const showLandings = rolling || result !== null;
  const resultLabel = rolling
    ? "Rolling the dice..."
    : result?.won
      ? "jackpot"
      : result
        ? "No bonus this time."
        : "Choose your dice, then roll.";

  return (
    <main className="game-page dice-page">
      <header className="game-page-header">
        <button className="back-button" onClick={onClose} ref={closeButton} type="button">
          <span aria-hidden="true">←</span> ALL GAMES
        </button>
        <span className="game-page-brand">PLAYROOM</span>
        <span className="game-page-badge">
          <span className="live-dot" /> CHIP BONUS
        </span>
      </header>

      <section className="dice-content">
        <div className="game-page-heading">
          <span className="modal-topline">
            <span className="live-dot" /> BONUS TABLE
          </span>
          <h1>Dice Bonus</h1>
          <p className="modal-intro">Roll for a chance to boost one random game's chips.</p>
        </div>

        <div className="dice-layout">
          <section className="dice-stage-panel" aria-label="Dice bonus table">
            <div className="dice-mode-toggle" role="group" aria-label="Number of dice">
              <button
                className={mode === "one" ? "is-active" : ""}
                onClick={() => chooseMode("one")}
                aria-pressed={mode === "one"}
                disabled={rolling}
                type="button"
              >
                ONE DIE
              </button>
              <button
                className={mode === "two" ? "is-active" : ""}
                onClick={() => chooseMode("two")}
                aria-pressed={mode === "two"}
                disabled={rolling}
                type="button"
              >
                TWO DICE
              </button>
            </div>

            <div className={`dice-table${result?.won ? " is-win" : ""}`}>
              {displayDice.map((_, index) => {
                const landing = landings[index] ?? { x: 0, y: 0 };
                const shadowStyle: ShadowStyle = {
                  "--landing-x": `${landing.x}%`,
                  "--landing-y": `${landing.y}%`,
                  "--roll-delay": index === 1 ? "0.12s" : "0s",
                };

                return (
                  <span
                    className={`dice-ground-shadow${rolling ? " is-rolling" : ""}`}
                    key={`shadow-${index}`}
                    style={shadowStyle}
                    aria-hidden="true"
                  />
                );
              })}
              <div className={`dice-set${rolling ? " is-rolling" : ""}`}>
                {displayDice.map((value, index) => {
                  const motion = motions[index] ?? defaultMotion;
                  const landing = landings[index] ?? { x: 0, y: 0 };
                  const style: DieStyle = {
                    "--landing-x": `${landing.x}%`,
                    "--landing-y": `${landing.y}%`,
                    "--throw-start-x": `${motion.startX}%`,
                    "--throw-start-y": `${motion.startY}%`,
                    "--spin-x": `${motion.spinX}deg`,
                    "--spin-y": `${motion.spinY}deg`,
                    "--spin-z": `${motion.spinZ}deg`,
                  };

                  return (
                    <span
                      className={`die${result?.won ? " is-win" : ""}`}
                      key={`${mode}-${index}`}
                      style={style}
                    >
                      <DiceCube value={value} />
                    </span>
                  );
                })}
              </div>
            </div>

            {showLandings && (
              <div className="dice-landings" aria-hidden="true">
                {landedDice.map((value, index) => (
                  <span
                    key={index}
                    className={`dice-landing${value !== null ? " is-landed" : ""}${
                      result?.won ? " is-win" : ""
                    }`}
                  >
                    <span className="dice-landing-label">DIE {index + 1}</span>
                    <span className="dice-landing-value">{value ?? "–"}</span>
                  </span>
                ))}
              </div>
            )}

            <p
              className={`dice-result${result?.won ? " is-win" : ""}`}
              role="status"
              aria-live="polite"
            >
              {result?.won ? (
                <>
                  <strong>JACKPOT — ×{result.multiplier}</strong>
                  {`${result.gameName}: ${formatChips(result.previous ?? 0)} → ${formatChips(
                    result.next ?? 0,
                  )} chips`}
                </>
              ) : (
                resultLabel
              )}
            </p>

            <button
              className="open-button dice-roll-button"
              onClick={roll}
              disabled={rolling}
              type="button"
            >
              {rolling ? "ROLLING..." : result ? "ROLL AGAIN" : "ROLL THE DICE"} <ArrowIcon />
            </button>
          </section>

          <aside className="dice-side-panel">
            <section className="dice-info-panel">
              <span className="odds-heading">HOW IT WORKS</span>
              <p>
                Roll a 6 with one die to double a random game's chips. Roll double six with two dice
                to multiply a random game's chips by 5.
              </p>
              <p>Every roll is free. The bonus is added straight to that game's chip balance.</p>
            </section>

            <section className="dice-balance-panel">
              <div className="dice-panel-heading">
                <span className="odds-heading">GAME BALANCES</span>
                <span className="dice-panel-note">LIVE</span>
              </div>
              <ul className="dice-balance-list">
                {balances.map(({ target, balance }) => (
                  <li key={target.id} className={winnerGameId === target.id ? "is-winner" : ""}>
                    <span>{target.name}</span>
                    <strong>{balance.toLocaleString("en-US")}</strong>
                  </li>
                ))}
              </ul>
            </section>

            <section className="dice-history-panel">
              <div className="dice-panel-heading">
                <span className="odds-heading">RECENT ROLLS</span>
                <span className="dice-panel-note">{history.length}</span>
              </div>
              {history.length === 0 ? (
                <p className="dice-empty">No rolls yet.</p>
              ) : (
                <ul className="dice-history-list">
                  {history.map((entry) => (
                    <li key={entry.id}>
                      <span className="dice-history-mode">
                        {entry.mode === "one" ? "1 DIE" : "2 DICE"}
                      </span>
                      <span className="dice-history-faces">
                        {entry.dice.map((value, index) => (
                          <span className="dice-history-die" key={index}>
                            <DiceFace value={value} />
                          </span>
                        ))}
                      </span>
                      <span className={entry.won ? "dice-history-win" : "dice-history-loss"}>
                        {entry.won ? `×${entry.multiplier} ${entry.gameName}` : "—"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>

        <p className="game-page-footnote">VIRTUAL CHIPS ONLY · NO CASH VALUE · FOR FUN</p>
      </section>
    </main>
  );
}
