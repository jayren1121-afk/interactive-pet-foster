import { useEffect, useRef, useState } from "react";
import { LOCALE } from "../i18n";
import { poseFor } from "../pet/behavior";
import { spriteUrl } from "../pet/sprites";
import type { PetState } from "../types";

interface Props {
  breedId: string;
  state: PetState;
  facing: 1 | -1;
  x: number;
  y?: number;
  size?: number;
  bubble?: string | null;
  widget?: boolean;
  ambient?: boolean;
  selected?: boolean;
  testId?: string;
  onPat: () => void;
  onDrag: (x: number, y?: number) => void;
}

export default function PixelPet({
  breedId, state, facing, x, y, size = 128, bubble = null, widget, ambient, selected, testId, onPat, onDrag,
}: Props) {
  const pose = poseFor(state);
  const [hearts, setHearts] = useState<number[]>([]);
  const drag = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (state === "happy") {
      const id = Date.now();
      setHearts((h) => [...h.slice(-4), id]);
      const timer = window.setTimeout(() => setHearts((h) => h.filter((n) => n !== id)), 900);
      return () => window.clearTimeout(timer);
    }
  }, [state]);

  const cls = [
    "pixel-pet",
    ambient ? "ambient" : "",
    state === "sit" || state === "hide" ? "bob" : "",
    state === "happy" ? "jump" : "",
    state === "sleep" ? "sleeping" : "",
    state === "hide" ? "hide" : "",
    selected ? "selected" : "",
  ].join(" ");

  const bottom = y == null ? 46 : undefined;

  return (
    <>
      {bubble && !widget && !ambient && <div className="bubble courtyard-bubble">{bubble}</div>}
      {bubble && widget && (
        <div className="bubble" style={{ top: 8, left: 8, right: 8, fontSize: 12 }}>
          {bubble}
        </div>
      )}
      <div
        className={cls}
        data-testid={testId}
        data-selected={selected ? "true" : "false"}
        style={{
          left: `calc(${x}% - ${size / 2}px)`,
          bottom: y == null ? bottom : `${y}%`,
          width: size,
          height: size,
          transform: `scaleX(${facing})`,
        }}
        onPointerDown={(e) => {
          if (ambient) return;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { startX: e.clientX, startY: e.clientY, originX: x, originY: y ?? 8 };
          moved.current = false;
        }}
        onPointerMove={(e) => {
          if (!drag.current || ambient) return;
          const stage = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
          const dx = e.clientX - drag.current.startX;
          const dy = e.clientY - drag.current.startY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved.current = true;
          const nextX = drag.current.originX + (dx / stage.width) * 100;
          const nextY = drag.current.originY - (dy / stage.height) * 100;
          onDrag(Math.max(6, Math.min(90, nextX)), Math.max(4, Math.min(30, nextY)));
        }}
        onPointerUp={() => {
          if (!moved.current) onPat();
          drag.current = null;
        }}
      >
        <img className="pixel" src={spriteUrl(breedId, pose)} alt="" draggable={false} style={{ width: size, height: size }} />
        {hearts.map((id, i) => (
          <span key={id} className="heart" style={{ left: size * 0.55 + i * 8, top: 8, transform: `scaleX(${facing})` }}>
            ♥
          </span>
        ))}
        {state === "sleep" && (
          <span className="zzz" style={{ left: size * 0.68, top: 10, transform: `scaleX(${facing})` }}>
            {LOCALE === "zh" ? "呼呼" : "Zzz"}
          </span>
        )}
      </div>
    </>
  );
}
