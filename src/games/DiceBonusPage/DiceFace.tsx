import type { CSSProperties } from "react";
import "./DiceFace.css";

const PIP_LAYOUT: Record<number, readonly number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export default function DiceFace({ value }: { value: number }) {
  const pips = new Set(PIP_LAYOUT[value] ?? []);

  return (
    <span className="dice-face" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <span
          key={index}
          className={pips.has(index) ? "dice-face-cell is-pip" : "dice-face-cell"}
        />
      ))}
    </span>
  );
}

// Rotations that bring each labeled die face to the front.
const CUBE_ORIENTATION: Record<number, { x: number; y: number; z: number }> = {
  1: { x: 0, y: 0, z: 0 },
  2: { x: 0, y: -90, z: 0 },
  3: { x: -90, y: 0, z: 0 },
  4: { x: 90, y: 0, z: 0 },
  5: { x: 0, y: 90, z: 0 },
  6: { x: 0, y: 180, z: 0 },
};

type CubeStyle = CSSProperties & {
  "--settle-x": string;
  "--settle-y": string;
  "--settle-z": string;
};

export function DiceCube({ value }: { value: number }) {
  const orientation = CUBE_ORIENTATION[value] ?? CUBE_ORIENTATION[1];
  const style: CubeStyle = {
    "--settle-x": `${orientation.x - 10}deg`,
    "--settle-y": `${orientation.y - 5}deg`,
    "--settle-z": `${orientation.z}deg`,
  };

  return (
    <span className="die-cube" style={style} aria-hidden="true">
      <span className="die-cube-face die-cube-front">
        <DiceFace value={1} />
      </span>
      <span className="die-cube-face die-cube-right">
        <DiceFace value={2} />
      </span>
      <span className="die-cube-face die-cube-top">
        <DiceFace value={3} />
      </span>
      <span className="die-cube-face die-cube-bottom">
        <DiceFace value={4} />
      </span>
      <span className="die-cube-face die-cube-left">
        <DiceFace value={5} />
      </span>
      <span className="die-cube-face die-cube-back">
        <DiceFace value={6} />
      </span>
    </span>
  );
}
