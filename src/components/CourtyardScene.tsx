import { useEffect, useState } from "react";
import { courtyardImageUrl, type CourtyardStyle } from "../courtyard";
import { breedSpriteSize } from "../data/breedScale";
import { spriteUrl } from "../pet/sprites";
import type { Pose, ShelterPet } from "../types";

interface Critter {
  pet: ShelterPet;
  x: number;
  y: number;
  facing: 1 | -1;
  pose: Pose;
}

const START: Array<Pick<Critter, "x" | "y" | "facing" | "pose">> = [
  { x: 12, y: 8, facing: 1, pose: "sit" },
  { x: 26, y: 11, facing: -1, pose: "walk" },
  { x: 44, y: 7, facing: 1, pose: "sleep" },
  { x: 60, y: 10, facing: -1, pose: "sit" },
  { x: 76, y: 8, facing: 1, pose: "walk" },
  { x: 88, y: 12, facing: -1, pose: "happy" },
];

export default function CourtyardScene({ pets, style }: { pets: ShelterPet[]; style: CourtyardStyle }) {
  const [critters, setCritters] = useState<Critter[]>(() =>
    pets.slice(0, 6).map((pet, i) => ({ pet, ...START[i] })),
  );

  useEffect(() => {
    setCritters(pets.slice(0, 6).map((pet, i) => ({ pet, ...START[i] })));
  }, [pets]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setCritters((list) =>
        list.map((c) => {
          const roll = Math.random();
          if (roll < 0.28) {
            const facing: 1 | -1 = Math.random() < 0.5 ? 1 : -1;
            return {
              ...c,
              facing,
              pose: "walk",
              x: Math.max(8, Math.min(90, c.x + facing * (4 + Math.random() * 6))),
              y: Math.max(5, Math.min(22, c.y + (Math.random() * 3 - 1.5))),
            };
          }
          if (roll < 0.48) return { ...c, pose: "sleep" };
          if (roll < 0.68) return { ...c, pose: "sit" };
          if (roll < 0.82) return { ...c, pose: "happy" };
          return c;
        }),
      );
    }, 2200);
    return () => window.clearInterval(id);
  }, []);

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
        return (
          <span
            key={c.pet.id}
            className="yard-critter-wrap"
            style={{
              left: `calc(${c.x}% - ${size / 2}px)`,
              bottom: `${c.y}%`,
              width: size,
              height: size,
            }}
          >
            <img
              className={`pixel yard-critter ${c.pose === "walk" ? "bob" : ""} ${c.pose === "sleep" ? "sleeping" : ""}`}
              src={spriteUrl(c.pet.breedId, c.pose)}
              alt=""
              style={{ width: size, height: size, transform: `scaleX(${c.facing})` }}
            />
          </span>
        );
      })}
    </div>
  );
}
