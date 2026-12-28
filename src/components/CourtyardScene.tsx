import { useEffect, useRef, useState } from "react";
import { courtyardImageUrl, type CourtyardStyle } from "../courtyard";
import { breedSpriteSize } from "../data/breedScale";
import { poseFor } from "../pet/behavior";
import { spriteUrl } from "../pet/sprites";
import { decideWander, startWander, stepWander, type WanderPose } from "../pet/wander";
import type { ShelterPet } from "../types";

interface Critter extends WanderPose {
  pet: ShelterPet;
}

const START: Array<{ x: number; y: number }> = [
  { x: 14, y: 8 },
  { x: 28, y: 12 },
  { x: 44, y: 7 },
  { x: 60, y: 11 },
  { x: 74, y: 9 },
  { x: 86, y: 13 },
];

function makeCritters(pets: ShelterPet[]): Critter[] {
  return pets.slice(0, 6).map((pet, i) => ({
    pet,
    ...startWander(START[i].x, START[i].y, 300 + i * 280 + Math.random() * 900),
  }));
}

export default function CourtyardScene({ pets, style }: { pets: ShelterPet[]; style: CourtyardStyle }) {
  const [critters, setCritters] = useState<Critter[]>(() => makeCritters(pets));
  const crittersRef = useRef(critters);
  crittersRef.current = critters;

  useEffect(() => {
    setCritters(makeCritters(pets));
  }, [pets]);

  useEffect(() => {
    if (!pets.length) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const stamp = Date.now();
      setCritters((list) =>
        list.map((critter) => {
          const decided = decideWander(critter, critter.pet, stamp);
          const moved = stepWander(decided, dt);
          return { ...critter, ...moved };
        }),
      );
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [pets.length]);

  return (
    <div className="yard-scene" aria-hidden="true">
      <img
        className="yard-bg"
        src={courtyardImageUrl(style)}
        alt=""
        data-testid="courtyard-bg"
        data-style={style}
      />
      {critters.map((c) => {
        const size = breedSpriteSize(c.pet.breedId);
        const pose = poseFor(c.state);
        return (
          <span
            key={c.pet.id}
            className={`yard-critter-wrap ${c.state === "walk" ? "walking" : ""}`}
            data-testid={`preview-pet-${c.pet.id}`}
            data-state={c.state}
            data-facing={c.facing}
            data-x={c.x.toFixed(2)}
            data-y={c.y.toFixed(2)}
            style={{
              left: `calc(${c.x}% - ${size / 2}px)`,
              bottom: `${c.y}%`,
              width: size,
              height: size,
            }}
          >
            <img
              className={`pixel yard-critter ${c.state === "sleep" ? "sleeping" : ""}`}
              src={spriteUrl(c.pet.breedId, pose)}
              alt=""
              style={{ width: size, height: size, transform: `scaleX(${c.facing})` }}
            />
          </span>
        );
      })}
    </div>
  );
}
