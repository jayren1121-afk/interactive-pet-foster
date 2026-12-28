import type { FosterSession, PersonalityChip, ShelterPet, TraitVector } from "../types";

export type PersonalityKind = PersonalityChip;

export function bondScore(session: FosterSession | null | undefined): number {
  if (!session) return 0;
  return session.pets + session.feeds + session.plays;
}

export function shyWarmedUp(session: FosterSession | null | undefined): boolean {
  return bondScore(session) >= 3;
}

export function primaryPersonality(traits: TraitVector): PersonalityKind {
  if (traits.shyness >= 0.62) return "shy";
  if (traits.play >= 0.75 || traits.energy >= 0.82) return "playful";
  if (traits.calm >= 0.8 && traits.energy <= 0.4) return "quiet";
  if (traits.independence >= 0.65 && traits.calm >= 0.65) return "quiet";
  if (traits.affection >= 0.84 && traits.independence <= 0.4) return "cuddly";
  if (traits.affection >= 0.68) return "gentle";
  return "steady";
}

export function personalityOf(pet: ShelterPet): PersonalityKind {
  return primaryPersonality(pet.traits);
}

export function walkSpeedFor(pet: ShelterPet, session?: FosterSession | null): number {
  const kind = personalityOf(pet);
  if (kind === "playful") return 16;
  if (kind === "quiet") return 7;
  if (kind === "shy") return shyWarmedUp(session) ? 12 : 6.5;
  if (kind === "steady") return 10;
  if (kind === "cuddly" || kind === "gentle") return 9.5;
  return 11;
}

export function chaseSpeedFor(pet: ShelterPet, session?: FosterSession | null): number {
  const kind = personalityOf(pet);
  if (kind === "playful") return 38;
  if (kind === "quiet") return 14;
  if (kind === "shy") return shyWarmedUp(session) ? 30 : 12;
  if (kind === "steady") return 24;
  if (kind === "cuddly" || kind === "gentle") return 22;
  return 28;
}

export function wanderDelayFor(pet: ShelterPet): number {
  const kind = personalityOf(pet);
  if (kind === "playful") return 1100 + Math.random() * 1400;
  if (kind === "quiet") return 3200 + Math.random() * 2800;
  if (kind === "shy") return 2400 + Math.random() * 2200;
  if (kind === "steady") return 2400 + Math.random() * 1800;
  return 2000 + Math.random() * 2400;
}

export function wanderWeightsFor(pet: ShelterPet): Record<"walk" | "sit" | "happy" | "sleep", number> {
  const kind = personalityOf(pet);
  if (kind === "playful") return { walk: 0.72, sit: 0.1, happy: 0.14, sleep: 0.04 };
  if (kind === "quiet") return { walk: 0.22, sit: 0.28, happy: 0.08, sleep: 0.42 };
  if (kind === "shy") return { walk: 0.28, sit: 0.4, happy: 0.08, sleep: 0.24 };
  if (kind === "cuddly" || kind === "gentle") return { walk: 0.38, sit: 0.22, happy: 0.3, sleep: 0.1 };
  return { walk: 0.4, sit: 0.32, happy: 0.12, sleep: 0.16 };
}

export function prefersCenterPath(pet: ShelterPet): boolean {
  const kind = personalityOf(pet);
  return kind === "cuddly" || kind === "gentle";
}

export function shyHesitateMs(pet: ShelterPet, session?: FosterSession | null): number {
  if (personalityOf(pet) !== "shy" || shyWarmedUp(session)) return 0;
  return 900;
}

export function emptyTraitCounts(): TraitVector {
  return { energy: 0, affection: 0, calm: 0, independence: 0, play: 0, shyness: 0 };
}
