interface HeldProps {
  x: number;
  y: number;
  stroking?: boolean;
}

function CanArt() {
  return (
    <svg className="food-can-art" viewBox="0 0 36 36" aria-hidden="true">
      <ellipse cx="18" cy="9" rx="11" ry="4.2" fill="#f3d7a4" stroke="#b9782d" strokeWidth="1.6" />
      <path d="M7 9.2v15.2c0 2.6 4.9 4.6 11 4.6s11-2 11-4.6V9.2" fill="#e8b15a" stroke="#b9782d" strokeWidth="1.6" />
      <ellipse cx="18" cy="24.4" rx="11" ry="4.2" fill="#f0c57a" stroke="#b9782d" strokeWidth="1.6" />
      <rect x="10.5" y="13.2" width="15" height="9.2" rx="2" fill="#fff6e4" stroke="#c4653d" strokeWidth="1.2" />
      <circle cx="15.2" cy="17.6" r="1.5" fill="#c4653d" />
      <circle cx="20.8" cy="17.6" r="1.5" fill="#c4653d" />
      <path d="M16.2 20.4c1.2 1.1 2.4 1.1 3.6 0" fill="none" stroke="#c4653d" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M24.5 7.2c2.4-2.8 6.2-1.4 5.2 1.6" fill="none" stroke="#d9d3c8" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

function HandArt() {
  return (
    <svg className="pet-hand-art" viewBox="0 0 48 48" aria-hidden="true">
      <path
        d="M18 22.5c0-4.8 1.2-9.8 3.4-9.8 1.8 0 2.3 3.4 2.4 6.4.2-4.6 1.2-8.8 3.3-8.8 2 0 2.4 3.8 2.5 7 .3-3.8 1.4-6.8 3.3-6.8 2 0 2.3 3.6 2.2 6.8.5-2.8 1.7-4.8 3.3-4.6 1.8.2 2.2 3.2 1.8 6.6-.3 2.6-1.2 5.2-2.4 7.2-1.6 2.6-4.2 4.4-7.4 4.4h-4.2c-3.8 0-6.8-2.2-8.2-5.4-1.2-2.8-.8-6.2.8-8.4.8-1.1 2.2-1.2 3.2-.2.8.8 1 2.2.8 3.6z"
        fill="#f6d2b0"
        stroke="#c4845a"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M20.5 28.5c1.6 1.4 4.8 1.6 7.2.2" fill="none" stroke="#e2b08a" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function HeldHand({ x, y, stroking = false }: HeldProps) {
  return (
    <div
      className={`pet-hand held ${stroking ? "stroking" : ""}`}
      data-testid="pet-hand"
      style={{ left: x, top: y }}
    >
      <HandArt />
    </div>
  );
}

export function HeldCan({ x, y }: { x: number; y: number }) {
  return (
    <div className="food-can held" data-testid="held-can" style={{ left: x, top: y }}>
      <span className="food-can-shadow" />
      <CanArt />
    </div>
  );
}

export function GroundCan({ x, y, bouncing = false }: { x: number; y: number; bouncing?: boolean }) {
  return (
    <div
      className={`food-can ground ${bouncing ? "bounce" : ""}`}
      data-testid="ground-can"
      data-x={x.toFixed(2)}
      data-y={y.toFixed(2)}
      style={{ left: `${x}%`, bottom: `${y}%` }}
    >
      <span className="food-can-shadow" />
      <CanArt />
    </div>
  );
}
