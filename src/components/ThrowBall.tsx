interface BallProps {
  x: number;
  y: number;
  held?: boolean;
  bouncing?: boolean;
}

function BallArt() {
  return (
    <svg className="throw-ball-art" viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#f4d35e" stroke="#c48a1a" strokeWidth="2" />
      <path d="M8 10c4 3 4 9 0 12" fill="none" stroke="#fff8dc" strokeWidth="2" />
      <path d="M24 10c-4 3-4 9 0 12" fill="none" stroke="#fff8dc" strokeWidth="2" />
      <circle cx="12" cy="12" r="2.2" fill="#fff6c8" />
    </svg>
  );
}

export function HeldBall({ x, y }: { x: number; y: number }) {
  return (
    <div className="throw-ball held" data-testid="held-ball" style={{ left: x, top: y }}>
      <span className="throw-ball-shadow" />
      <BallArt />
    </div>
  );
}

export function GroundBall({ x, y, bouncing = false }: BallProps) {
  return (
    <div
      className={`throw-ball ground ${bouncing ? "bounce" : ""}`}
      data-testid="ground-ball"
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      style={{ left: `${x}%`, bottom: `${y}%` }}
    >
      <span className="throw-ball-shadow" />
      <BallArt />
    </div>
  );
}

export function CatchSparkle({ x, y }: { x: number; y: number }) {
  return (
    <div className="catch-sparkle" data-testid="catch-sparkle" style={{ left: `${x}%`, bottom: `${y}%` }}>
      ♥ ✦ ♥
    </div>
  );
}
