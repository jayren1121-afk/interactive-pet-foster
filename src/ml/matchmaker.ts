import { modelWeights, scoreUrgency, urgencyBand } from "./urgency";
import type { MatchResult, QuizAnswers, ShelterPet, TraitVector } from "../types";

const TRAIT_KEYS = modelWeights.compatibility.trait_keys as (keyof TraitVector)[];

export function quizToTraits(answers: QuizAnswers): TraitVector {
  const energy =
    (answers.activity === "adventure" ? 0.9 : answers.activity === "walks" ? 0.58 : 0.28) * 0.7 +
    (answers.rhythm === "early" ? 0.62 : answers.rhythm === "night" ? 0.5 : 0.55) * 0.3;
  const affection =
    answers.affection === "velcro" ? 0.9 : answers.affection === "balanced" ? 0.62 : 0.32;
  const calm =
    answers.activity === "couch" ? 0.82 : answers.activity === "walks" ? 0.55 : 0.28;
  const independence =
    answers.affection === "space" ? 0.84 : answers.affection === "balanced" ? 0.5 : 0.22;
  const play =
    answers.activity === "adventure" ? 0.88 : answers.activity === "walks" ? 0.6 : 0.3;
  const shyness = answers.affection === "space" ? 0.55 : 0.3;
  const spaceBoost = answers.space === "yard" ? 0.08 : answers.space === "apartment" ? -0.06 : 0;
  return {
    energy: clamp(energy + spaceBoost),
    affection,
    calm: clamp(calm - spaceBoost),
    independence,
    play: clamp(play + spaceBoost),
    shyness,
  };
}

function clamp(v: number): number {
  return Math.max(0.05, Math.min(0.98, v));
}

function vec(traits: TraitVector): number[] {
  return TRAIT_KEYS.map((k) => traits[k]);
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / (Math.sqrt(na) * Math.sqrt(nb));
}

function reasons(pet: ShelterPet, answers: QuizAnswers, compat: number, urgency: number): string[] {
  const lines: string[] = [];
  if (compat >= 0.9) lines.push("Trait vectors line up closely with your quiz.");
  if (answers.activity === "couch" && pet.traits.calm > 0.7) {
    lines.push("A calmer pace matches sofa-and-window days.");
  }
  if (answers.activity === "adventure" && pet.traits.energy > 0.7) {
    lines.push("High energy fits a home that actually goes outside.");
  }
  if (answers.affection === "velcro" && pet.traits.affection > 0.75) {
    lines.push("This pet wants the velcro kind of company.");
  }
  if (answers.space === "apartment" && pet.traits.energy < 0.55) {
    lines.push("Apartment-scale energy — easier indoor foster.");
  }
  if (pet.ageMonths >= 84) lines.push("Senior listing — urgency model raises shelter priority.");
  if (pet.mixed) lines.push("Mixed / domestic breed, historically slower to leave the kennel.");
  if (pet.daysWaiting >= 60) lines.push(`Already waiting ${pet.daysWaiting} days.`);
  if (urgencyBand(urgency) === "high") lines.push("High shelter priority on the blended urgency score.");
  if (lines.length === 0) lines.push("Balanced compatibility with a fair shelter-priority blend.");
  return lines;
}

export function matchPets(answers: QuizAnswers, roster: ShelterPet[]): MatchResult[] {
  const user = quizToTraits(answers);
  const blend = modelWeights.compatibility.urgency_blend;
  const penalty = modelWeights.compatibility.species_mismatch_penalty;

  const scored = roster.map((pet) => {
    const compatibility = cosine(vec(user), vec(pet.traits));
    const urgency = scoreUrgency(pet).blended;
    let score = (1 - blend) * compatibility + blend * urgency;
    if (answers.species !== "either" && answers.species !== pet.species) {
      score -= penalty;
    }
    return {
      pet,
      compatibility,
      urgency,
      score,
      percent: Math.round(Math.max(0, Math.min(0.99, score)) * 100),
      reasons: reasons(pet, answers, compatibility, urgency),
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}

export function formatMatchLine(result: MatchResult): string {
  const band = urgencyBand(result.urgency);
  const priority =
    band === "high" ? "High Shelter Priority" : band === "medium" ? "Shelter Priority" : "Steady listing";
  return `${result.percent}% Soulmate Match · ${priority}`;
}
