import { useCallback, useEffect, useRef, useState } from "react";
import { usePersistentBalance } from "../shared/usePersistentBalance";
import { generateCrashPoint } from "./engine/crashPoint";
import { formatMultiplier, multiplierAtElapsed } from "./engine/multiplier";
import "./CrashGamePage.css";

const crashChipValues = [5, 10, 25, 50, 100, 250, 500, 1000];
const startingBalance = 1000;
const balanceStorageKey = "playroom.balance.crash.v1";
const gameName = "SKY CRASH";

type Phase = "idle" | "running" | "crashed" | "cashed";

type RoundRecord = {
  id: number;
  bet: number;
  crashPoint: number;
  cashoutAt: number | null;
  payout: number;
  net: number;
};

function formatChipValue(value: number): string {
  return value >= 1000 ? `${value / 1000}K` : String(value);
}

function playTone(
  context: AudioContext,
  frequency: number,
  startAt: number,
  duration: number,
  volume: number,
  type: OscillatorType,
) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startAt);
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(startAt);
  oscillator.stop(startAt + duration);
}

function ArrowIcon() {
  return <span aria-hidden="true">↗</span>;
}

export default function CrashGamePage({ onClose }: { onClose: () => void }) {
  const [balance, setBalance] = usePersistentBalance(balanceStorageKey, startingBalance);
  const [bet, setBet] = useState(10);
  const [autoCashout, setAutoCashout] = useState<number | "">("");
  const [phase, setPhase] = useState<Phase>("idle");
  const [multiplier, setMultiplier] = useState(1);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);
  const [cashedOutAt, setCashedOutAt] = useState<number | null>(null);
  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const closeButton = useRef<HTMLButtonElement>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const rafId = useRef<number | undefined>(undefined);
  const startedAt = useRef(0);
  const crashPointRef = useRef(1);
  const phaseRef = useRef<Phase>("idle");
  const betRef = useRef(10);
  const autoCashoutRef = useRef<number | "">("");
  const nextHistoryId = useRef(0);

  useEffect(() => {
    closeButton.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (rafId.current !== undefined) window.cancelAnimationFrame(rafId.current);
      if (audioContext.current && audioContext.current.state !== "closed") {
        void audioContext.current.close();
      }
    };
  }, [onClose]);

  useEffect(() => {
    betRef.current = bet;
  }, [bet]);
  useEffect(() => {
    autoCashoutRef.current = autoCashout;
  }, [autoCashout]);

  const ensureAudio = useCallback(() => {
    if (!soundEnabled) return null;
    audioContext.current ??= new window.AudioContext();
    void audioContext.current.resume();
    return audioContext.current;
  }, [soundEnabled]);

  const playLaunch = useCallback(() => {
    const context = ensureAudio();
    if (!context) return;
    const t = context.currentTime + 0.01;
    playTone(context, 330, t, 0.12, 0.03, "sine");
    playTone(context, 440, t + 0.05, 0.14, 0.025, "sine");
  }, [ensureAudio]);

  const playCashout = useCallback(() => {
    const context = ensureAudio();
    if (!context) return;
    const t = context.currentTime + 0.01;
    [523, 659, 784, 988].forEach((freq, i) => {
      playTone(context, freq, t + i * 0.05, 0.28, 0.03, "sine");
    });
  }, [ensureAudio]);

  const playCrash = useCallback(() => {
    const context = ensureAudio();
    if (!context) return;
    const t = context.currentTime + 0.01;
    playTone(context, 180, t, 0.25, 0.04, "sawtooth");
    playTone(context, 120, t + 0.04, 0.35, 0.035, "triangle");
  }, [ensureAudio]);

  const recordRound = useCallback((round: Omit<RoundRecord, "id">) => {
    const id = nextHistoryId.current;
    nextHistoryId.current += 1;
    setHistory((current) => [{ id, ...round }, ...current].slice(0, 20));
  }, []);

  const finishRound = useCallback(
    (result: "crashed" | "cashed", cashoutAt: number | null, point: number) => {
      if (phaseRef.current !== "running") return;
      if (rafId.current !== undefined) {
        window.cancelAnimationFrame(rafId.current);
        rafId.current = undefined;
      }
      phaseRef.current = result;
      setPhase(result);
      setCrashPoint(point);

      const roundBet = betRef.current;
      if (result === "cashed" && cashoutAt !== null) {
        const payout = Math.floor(roundBet * cashoutAt);
        setCashedOutAt(cashoutAt);
        setMultiplier(cashoutAt);
        setBalance((current) => current + payout);
        playCashout();
        recordRound({
          bet: roundBet,
          crashPoint: point,
          cashoutAt,
          payout,
          net: payout - roundBet,
        });
      } else {
        setCashedOutAt(null);
        setMultiplier(point);
        playCrash();
        recordRound({
          bet: roundBet,
          crashPoint: point,
          cashoutAt: null,
          payout: 0,
          net: -roundBet,
        });
      }
    },
    [playCashout, playCrash, recordRound, setBalance],
  );

  const finishRoundRef = useRef(finishRound);
  useEffect(() => {
    finishRoundRef.current = finishRound;
  }, [finishRound]);

  const cashOut = useCallback(() => {
    if (phaseRef.current !== "running") return;
    const elapsed = performance.now() - startedAt.current;
    const current = Math.min(crashPointRef.current, multiplierAtElapsed(elapsed));
    // If we've already reached/passed crash point, it's a crash.
    if (current >= crashPointRef.current) {
      finishRoundRef.current("crashed", null, crashPointRef.current);
      return;
    }
    // Round to cents for payout/display consistency.
    const cashoutValue = Math.floor(current * 100) / 100;
    finishRoundRef.current("cashed", Math.max(1, cashoutValue), crashPointRef.current);
  }, []);

  const cashOutRef = useRef(cashOut);
  useEffect(() => {
    cashOutRef.current = cashOut;
  }, [cashOut]);

  const startRound = useCallback(() => {
    if (phaseRef.current === "running") return;
    const roundBet = betRef.current;
    if (balance < roundBet || roundBet <= 0) return;

    const point = generateCrashPoint();
    crashPointRef.current = point;
    startedAt.current = performance.now();
    phaseRef.current = "running";
    setCrashPoint(point);
    setCashedOutAt(null);
    setMultiplier(1);
    setPhase("running");
    setBalance((current) => current - roundBet);
    playLaunch();

    const tick = () => {
      if (phaseRef.current !== "running") return;
      const elapsed = performance.now() - startedAt.current;
      const current = multiplierAtElapsed(elapsed);

      const auto = autoCashoutRef.current;
      if (typeof auto === "number" && auto >= 1.01 && auto < crashPointRef.current && current >= auto) {
        finishRoundRef.current("cashed", auto, crashPointRef.current);
        return;
      }

      if (current >= crashPointRef.current) {
        finishRoundRef.current("crashed", null, crashPointRef.current);
        return;
      }

      setMultiplier(current);
      rafId.current = window.requestAnimationFrame(tick);
    };

    rafId.current = window.requestAnimationFrame(tick);
  }, [balance, playLaunch, setBalance]);

  function changeBet(value: number) {
    if (phase === "running") return;
    setBet(value);
  }

  function resetBalance() {
    if (phase === "running") return;
    setBalance(startingBalance);
    setBet(10);
    setHistory([]);
    setCrashPoint(null);
    setCashedOutAt(null);
    setMultiplier(1);
    setPhase("idle");
  }

  const canStart = phase !== "running" && balance >= bet && bet > 0;
  const potentialPayout = Math.floor(bet * multiplier);
  const lastRecord = history[0];
  const statusText = (() => {
    if (phase === "running") {
      return "The multiplier is climbing. Cash out before it crashes.";
    }
    if (phase === "cashed" && cashedOutAt !== null) {
      return `Cashed out at ${formatMultiplier(cashedOutAt)} for +${(Math.floor(betRef.current * cashedOutAt) - betRef.current).toLocaleString()} chips.`;
    }
    if (phase === "crashed" && crashPoint !== null) {
      return `Crashed at ${formatMultiplier(crashPoint)}. Round over.`;
    }
    return "Set your bet, then launch. Cash out before the crash.";
  })();

  // Auto-cashout input validation display value
  const autoValue = autoCashout === "" ? "" : String(autoCashout);

  return (
    <main className="game-page crash-page">
      <header className="game-page-header">
        <button className="back-button" onClick={onClose} ref={closeButton} type="button">
          <span aria-hidden="true">←</span> ALL GAMES
        </button>
        <span className="game-page-brand">PLAYROOM</span>
        <span className="game-page-badge">
          <span className="live-dot" /> FREE PLAY
        </span>
      </header>

      <section className="crash-content" aria-labelledby="crash-title">
        <div className="game-page-heading">
          <div className="modal-topline">
            <span className="live-dot" /> CRASH · VIRTUAL CHIPS ONLY
          </div>
          <h1 id="crash-title">{gameName}</h1>
          <p className="modal-intro">Ride the multiplier. Cash out before it breaks.</p>
        </div>

        <div className="crash-layout">
          <section className="crash-board-panel" aria-label="Crash game">
            <button
              className="crash-sound-toggle"
              onClick={() => setSoundEnabled((enabled) => !enabled)}
              aria-pressed={soundEnabled}
              type="button"
            >
              <span aria-hidden="true">{soundEnabled ? "♪" : "×"}</span> SOUND{" "}
              {soundEnabled ? "ON" : "OFF"}
            </button>

            <div className="crash-balance-bar">
              <span>YOUR VIRTUAL CHIPS</span>
              <strong>{balance.toLocaleString()}</strong>
            </div>
            <div className="crash-status-strip">
              <span>
                BET: <strong>{bet.toLocaleString()}</strong>
              </span>
              <span>
                MULTIPLIER: <strong>{formatMultiplier(multiplier)}</strong>
              </span>
              <span>
                POTENTIAL: <strong>{potentialPayout.toLocaleString()}</strong>
              </span>
            </div>

            <div className={`crash-stage phase-${phase}`} aria-live="polite">
              <div className="crash-stage-grid" aria-hidden="true" />
              <div className="crash-stage-glow" aria-hidden="true" />
              <div className="crash-graph" aria-hidden="true">
                <CrashGraph multiplier={multiplier} phase={phase} />
              </div>
              <div className="crash-readout">
                <p className={`crash-multiplier ${phase === "crashed" ? "is-crashed" : ""} ${phase === "cashed" ? "is-cashed" : ""}`}>
                  {formatMultiplier(phase === "crashed" && crashPoint ? crashPoint : multiplier)}
                </p>
                <p className="crash-readout-label">
                  {phase === "running"
                    ? "CLIMBING"
                    : phase === "crashed"
                      ? "CRASHED"
                      : phase === "cashed"
                        ? "CASHED OUT"
                        : "READY"}
                </p>
              </div>
              {phase === "cashed" && cashedOutAt !== null && (
                <p className="crash-result-banner win">
                  +{(Math.floor(bet * cashedOutAt) - bet).toLocaleString()} chips
                </p>
              )}
              {phase === "crashed" && (
                <p className="crash-result-banner loss">-{bet.toLocaleString()} chips</p>
              )}
            </div>

            <div className="crash-action-row">
              {phase !== "running" ? (
                <button
                  className="open-button crash-action-button"
                  onClick={startRound}
                  disabled={!canStart}
                  type="button"
                >
                  LAUNCH
                  <ArrowIcon />
                </button>
              ) : (
                <button
                  className="open-button crash-action-button crash-cashout-button"
                  onClick={() => cashOutRef.current()}
                  type="button"
                >
                  CASH OUT {formatMultiplier(multiplier)}
                  <span aria-hidden="true">●</span>
                </button>
              )}
            </div>

            <p className="crash-status-note" role="status">
              {statusText}
            </p>
            {balance < bet && phase !== "running" && (
              <button className="crash-reset-button" onClick={resetBalance} type="button">
                RESET TO 1,000 CHIPS
              </button>
            )}
          </section>

          <aside className="crash-side-panel">
            <section className="crash-panel" aria-label="Bet settings">
              <div className="crash-panel-heading">
                <span className="odds-heading">BUILD YOUR ROUND</span>
                <span className="crash-free-note">VIRTUAL CHIPS ONLY</span>
              </div>

              <div className="crash-chip-group" aria-label="Chip value">
                {crashChipValues.map((value) => (
                  <button
                    className={`crash-chip ${bet === value ? "is-selected" : ""}`}
                    key={value}
                    onClick={() => changeBet(value)}
                    aria-pressed={bet === value}
                    disabled={phase === "running" || value > balance}
                    type="button"
                  >
                    {formatChipValue(value)}
                  </button>
                ))}
              </div>

              <label className="crash-auto-row">
                <span className="crash-auto-label">AUTO CASH OUT</span>
                <div className="crash-auto-input-wrap">
                  <input
                    className="crash-auto-input"
                    type="number"
                    min="1.01"
                    step="0.1"
                    placeholder="Off"
                    value={autoValue}
                    disabled={phase === "running"}
                    onChange={(event) => {
                      const raw = event.target.value;
                      if (raw === "") {
                        setAutoCashout("");
                        return;
                      }
                      const next = Number(raw);
                      if (Number.isFinite(next)) setAutoCashout(next);
                    }}
                    aria-label="Auto cash out multiplier"
                  />
                  <span className="crash-auto-suffix">×</span>
                </div>
              </label>

              <p className="crash-math">
                The crash point is set the moment you launch. Every round is
                independent, with a <strong>97% RTP</strong> distribution: low
                crashes happen often, big multipliers are rare. Auto cash out
                only wins if the round reaches your target before crashing.
              </p>
            </section>

            <section className="crash-panel crash-stats-grid" aria-label="Your stats">
              <div>
                <span>WINS</span>
                <strong>{history.filter((item) => item.cashoutAt !== null).length}</strong>
              </div>
              <div>
                <span>CRASHES</span>
                <strong>{history.filter((item) => item.cashoutAt === null).length}</strong>
              </div>
              <div>
                <span>ROUNDS</span>
                <strong>{history.length}</strong>
              </div>
            </section>

            <section className="crash-panel" aria-labelledby="crash-history-title">
              <div className="crash-panel-heading">
                <span className="odds-heading" id="crash-history-title">
                  ROUND HISTORY
                </span>
                {history.length > 0 && <span className="crash-history-count">{history.length} TOTAL</span>}
              </div>
              {history.length === 0 ? (
                <p className="crash-empty-history">Your rounds will show up here.</p>
              ) : (
                <ol className="crash-history-list">
                  {history.map((round) => (
                    <li key={round.id}>
                      <span className={`crash-history-point ${round.crashPoint >= 2 ? "is-good" : ""} ${round.cashoutAt === null ? "is-bust" : ""}`}>
                        {formatMultiplier(round.crashPoint)}
                      </span>
                      <span className={round.net >= 0 ? "crash-history-win" : "crash-history-loss"}>
                        {round.net > 0
                          ? `+${round.net.toLocaleString()}`
                          : round.net < 0
                            ? `−${Math.abs(round.net).toLocaleString()}`
                            : "0"}{" "}
                        chips
                      </span>
                    </li>
                  ))}
                </ol>
              )}
              <p className="crash-tip">
                {lastRecord?.cashoutAt
                  ? `Last round: cashed out at ${formatMultiplier(lastRecord.cashoutAt)} before ${formatMultiplier(lastRecord.crashPoint)}.`
                  : "Tip: lower targets hit more often, but every round is a fresh random draw."}
              </p>
            </section>
          </aside>
        </div>

        <p className="game-page-footnote">
          ALL CHIPS ARE VIRTUAL · NO MONEY · NO PRIZES · JUST FOR FUN
        </p>
      </section>
    </main>
  );
}

function CrashGraph({ multiplier, phase }: { multiplier: number; phase: Phase }) {
  // Build a simple curve from 1.00x to current multiplier.
  const points = 48;
  const maxX = 100;
  const maxY = 100;
  const end = Math.max(1.0001, multiplier);
  // Show up to a bit above current multiplier for context.
  const viewMax = Math.max(2, end * 1.15);
  const coords: string[] = [];
  for (let i = 0; i <= points; i += 1) {
    const t = i / points;
    // Map t to a multiplier value along the growth curve up to `end`.
    const m = 1 + (end - 1) * Math.pow(t, 1.7);
    const x = t * maxX;
    const y = maxY - ((m - 1) / (viewMax - 1)) * (maxY - 8) - 4;
    coords.push(`${x.toFixed(2)},${Math.max(2, Math.min(maxY - 2, y)).toFixed(2)}`);
  }
  const last = coords[coords.length - 1] ?? "100,96";
  const [lx, ly] = last.split(",").map(Number);
  const area = `0,${maxY} ${coords.join(" ")} ${maxX},${maxY}`;
  const stroke = phase === "crashed" ? "#ff6b6b" : phase === "cashed" ? "#4bd9a5" : "#38aaff";
  const fill = phase === "crashed" ? "#ff6b6b" : phase === "cashed" ? "#4bd9a5" : "#38aaff";

  return (
    <svg className="crash-graph-svg" viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="Multiplier graph">
      <defs>
        <linearGradient id="crashArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fill} stopOpacity="0.35" />
          <stop offset="100%" stopColor={fill} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={area} fill="url(#crashArea)" />
      <polyline points={coords.join(" ")} fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="2.2" fill={stroke} vectorEffect="non-scaling-stroke" />
      <circle cx={lx} cy={ly} r="5" fill={stroke} opacity="0.18" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
