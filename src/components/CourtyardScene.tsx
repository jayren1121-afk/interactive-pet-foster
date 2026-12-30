import { useEffect, useRef, useState } from "react";
import { courtyardImageUrl, type CourtyardStyle } from "../courtyard";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import { poseFor } from "../pet/behavior";
import { personalityOf } from "../pet/personality";
import PetSprite from "./PetSprite";
import {
  decideWander,
  personalityChaseSpeed,
  personalityWalkSpeed,
  reachedBall,
  resumeWander,
  startWander,
  stepChase,
  stepWander,
  type WanderPose,
} from "../pet/wander";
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

interface Props {
  pets: ShelterPet[];
  style: CourtyardStyle;
  ball?: { x: number; y: number } | null;
  chaserId?: string | null;
  happyId?: string | null;
  onCatch?: () => void;
}

export default function CourtyardScene({ pets, style, ball = null, chaserId = null, happyId = null, onCatch }: Props) {
  const [critters, setCritters] = useState<Critter[]>(() => makeCritters(pets));
  const ballRef = useRef(ball);
  const chaserRef = useRef(chaserId);
  const caughtRef = useRef(false);
  const onCatchRef = useRef(onCatch);
  const happyRef = useRef(happyId);
  ballRef.current = ball;
  chaserRef.current = chaserId;
  onCatchRef.current = onCatch;
  happyRef.current = happyId;

  useEffect(() => {
    setCritters(makeCritters(pets));
  }, [pets]);

  useEffect(() => {
    caughtRef.current = false;
  }, [ball?.x, ball?.y, chaserId]);

  useEffect(() => {
    if (!pets.length) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const stamp = Date.now();
      const liveBall = ballRef.current;
      const chaser = chaserRef.current;
      setCritters((list) =>
        list.map((critter) => {
          if (liveBall && chaser === critter.pet.id) {
            const moved = stepChase(critter, liveBall.x, liveBall.y, dt, personalityChaseSpeed(critter.pet));
            if (!caughtRef.current && reachedBall(moved, liveBall.x, liveBall.y)) {
              caughtRef.current = true;
              queueMicrotask(() => onCatchRef.current?.());
              return { ...critter, ...moved, state: "happy", nextAt: stamp + 1200 };
            }
            return { ...critter, ...moved };
          }
          if (happyRef.current === critter.pet.id) {
            return { ...critter, state: "happy", nextAt: stamp + 900 };
          }
          if (critter.state === "happy" && stamp < critter.nextAt) return critter;
          const pose = !Number.isFinite(critter.nextAt)
            ? { ...critter, ...resumeWander(critter, critter.x, critter.y) }
            : critter;
          const decided = decideWander(pose, pose.pet, stamp);
          const moved = stepWander(decided, dt, personalityWalkSpeed(critter.pet));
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
            data-personality={personalityOf(c.pet)}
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
            <PetSprite
              breedId={c.pet.breedId}
              pose={pose}
              coat={c.pet.custom ? c.pet.coat : null}
              className={`pixel yard-critter ${c.state === "sleep" ? "sleeping" : ""}`}
              style={{ width: size, height: size, transform: `scaleX(${c.facing})` }}
            />
            {c.pet.custom && (
              <span className="yard-critter-name" data-testid={`preview-name-${c.pet.id}`}>{petName(c.pet)}</span>
            )}
            {c.state === "happy" && (
              <span className="heart" style={{ left: size * 0.55, top: 8 }}>♥</span>
            )}
          </span>
        );
      })}
    </div>
  );
}
