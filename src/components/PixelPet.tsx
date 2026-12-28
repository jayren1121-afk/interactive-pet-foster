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
  dragEnabled?: boolean;
  personality?: string;
  onPat: () => void;
  onDrag: (x: number, y?: number) => void;
  onDragStart?: () => void;
  onDragEnd?: (x: number, y?: number) => void;
}

export default function PixelPet({
  breedId, state, facing, x, y, size = 128, bubble = null, widget, ambient, selected, testId, dragEnabled = true, personality, onPat, onDrag, onDragStart, onDragEnd,
}: Props) {
  const pose = poseFor(state);
  const [hearts, setHearts] = useState<number[]>([]);
  const drag = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const moved = useRef(false);
  const latest = useRef({ x, y });
  latest.current = { x, y };

  useEffect(() => {
    if (state === "happy") {
      const stamp = Date.now();
      const count = personality === "cuddly" || personality === "gentle" ? 3 : 1;
      const ids = Array.from({ length: count }, (_, i) => stamp + i);
      setHearts((h) => [...h.slice(-4), ...ids]);
      const timer = window.setTimeout(() => setHearts((h) => h.filter((n) => !ids.includes(n))), 1100);
      return () => window.clearTimeout(timer);
    }
  }, [state, personality]);

  const cls = [
    "pixel-pet",
    ambient ? "ambient" : "",
    state === "sit" || state === "hide" ? "bob" : "",
    state === "walk" || state === "chase" ? "walking" : "",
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
        <div className="bubble widget-bubble">
          {bubble}
        </div>
      )}
      <div
        className={cls}
        data-testid={testId}
        data-selected={selected ? "true" : "false"}
        data-state={state}
        data-personality={personality ?? ""}
        data-facing={facing}
        data-x={x.toFixed(2)}
        data-y={y == null ? "" : y.toFixed(2)}
        style={{
          left: `calc(${x}% - ${size / 2}px)`,
          bottom: y == null ? bottom : `${y}%`,
          width: size,
          height: size,
        }}
        onPointerDown={(e) => {
          if (ambient || widget || !dragEnabled) return;
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { startX: e.clientX, startY: e.clientY, originX: x, originY: y ?? 8 };
          moved.current = false;
          onDragStart?.();
        }}
        onPointerMove={(e) => {
          if (!drag.current || ambient || widget || !dragEnabled) return;
          const stage = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
          const dx = e.clientX - drag.current.startX;
          const dy = e.clientY - drag.current.startY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved.current = true;
          const nextX = drag.current.originX + (dx / stage.width) * 100;
          const nextY = drag.current.originY - (dy / stage.height) * 100;
          const clampedX = Math.max(6, Math.min(90, nextX));
          const clampedY = Math.max(4, Math.min(30, nextY));
          latest.current = { x: clampedX, y: clampedY };
          onDrag(clampedX, clampedY);
        }}
        onPointerUp={() => {
          if (widget) return;
          if (!dragEnabled) return;
          if (!moved.current) onPat();
          if (drag.current) onDragEnd?.(latest.current.x, latest.current.y);
          drag.current = null;
        }}
      >
        <img
          className="pixel"
          src={spriteUrl(breedId, pose)}
          alt=""
          draggable={false}
          style={{ width: size, height: size, transform: `scaleX(${facing})` }}
        />
        {hearts.map((id, i) => (
          <span key={id} className="heart" style={{ left: size * 0.55 + i * 8, top: 8 }}>
            ♥
          </span>
        ))}
        {state === "sleep" && (
          <span className="zzz" style={{ left: size * 0.68, top: 10 }}>
            {LOCALE === "zh" ? "呼呼" : "Zzz"}
          </span>
        )}
      </div>
    </>
  );
}
