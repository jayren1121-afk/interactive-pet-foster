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
  bubble: string | null;
  widget?: boolean;
  onPat: () => void;
  onDrag: (x: number) => void;
}

export default function PixelPet({ breedId, state, facing, x, bubble, widget, onPat, onDrag }: Props) {
  const pose = poseFor(state);
  const [hearts, setHearts] = useState<number[]>([]);
  const drag = useRef<{ startX: number; origin: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (state === "happy") {
      const id = Date.now();
      setHearts((h) => [...h.slice(-4), id]);
      const t = window.setTimeout(() => setHearts((h) => h.filter((n) => n !== id)), 900);
      return () => window.clearTimeout(t);
    }
  }, [state]);

  const cls = [
    "pixel-pet",
    state === "sit" || state === "hide" ? "bob" : "",
    state === "happy" ? "jump" : "",
    state === "sleep" ? "sleeping" : "",
    state === "hide" ? "hide" : "",
  ].join(" ");

  return (
    <>
      {bubble && !widget && <div className="bubble">{bubble}</div>}
      {bubble && widget && (
        <div className="bubble" style={{ top: 8, left: 8, right: 8, fontSize: 12 }}>
          {bubble}
        </div>
      )}
      <div
        className={cls}
        style={{
          left: `calc(${x}% - 64px)`,
          transform: `scaleX(${facing})`,
        }}
        onPointerDown={(e) => {
          (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          drag.current = { startX: e.clientX, origin: x };
          moved.current = false;
        }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const stage = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
          const dx = e.clientX - drag.current.startX;
          if (Math.abs(dx) > 4) moved.current = true;
          const next = drag.current.origin + (dx / stage.width) * 100;
          onDrag(Math.max(6, Math.min(90, next)));
        }}
        onPointerUp={() => {
          if (!moved.current) onPat();
          drag.current = null;
        }}
      >
        <img className="pixel" src={spriteUrl(breedId, pose)} alt="" draggable={false} />
        {hearts.map((id, i) => (
          <span key={id} className="heart" style={{ left: 70 + i * 8, top: 8, transform: `scaleX(${facing})` }}>
            ♥
          </span>
        ))}
        {state === "sleep" && (
          <span className="zzz" style={{ left: 86, top: 10, transform: `scaleX(${facing})` }}>
            {LOCALE === "zh" ? "呼呼" : "Zzz"}
          </span>
        )}
      </div>
    </>
  );
}
