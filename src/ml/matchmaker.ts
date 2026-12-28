import { t } from "../i18n";
import { learnedBlendWeight, learnedTraitVector } from "../storage";
import { modelWeights, scoreUrgency, urgencyBand } from "./urgency";
import type { AdoptPrefs, MatchResult, QuizAnswers, ShelterPet, TraitVector } from "../types";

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

export function prefsToTraits(prefs: AdoptPrefs): TraitVector {
  const has = (chip: AdoptPrefs["personalities"][number]) => prefs.personalities.includes(chip);
  let energy = 0.5;
  let affection = 0.52;
  let calm = 0.5;
  let independence = 0.46;
  let play = 0.5;
  let shyness = 0.3;

  if (has("playful")) {
    energy += 0.3;
    play += 0.32;
    calm -= 0.14;
  }
  if (has("gentle")) {
    affection += 0.22;
    calm += 0.12;
    shyness -= 0.04;
  }
  if (has("quiet")) {
    independence += 0.3;
    calm += 0.18;
    affection -= 0.12;
    energy -= 0.14;
    play -= 0.1;
  }
  if (has("shy")) {
    shyness += 0.34;
    affection -= 0.04;
    independence += 0.08;
  }
  if (has("cuddly")) {
    affection += 0.3;
    independence -= 0.2;
    shyness -= 0.06;
  }
  if (has("steady")) {
    calm += 0.28;
    energy -= 0.12;
    play -= 0.08;
  }
  if (prefs.rhythm === "early") energy += 0.06;
  if (prefs.rhythm === "night") calm += 0.05;

  return {
    energy: clamp(energy),
    affection: clamp(affection),
    calm: clamp(calm),
    independence: clamp(independence),
    play: clamp(play),
    shyness: clamp(shyness),
  };
}

function vec(traits: TraitVector): number[] {
  return TRAIT_KEYS.map((k) => traits[k]);
}

export function blendLearnedTraits(base: TraitVector): TraitVector {
  const learned = learnedTraitVector();
  const weight = learnedBlendWeight();
  if (!learned || weight <= 0) return base;
  const next = { ...base };
  TRAIT_KEYS.forEach((key) => {
    next[key] = clamp(base[key] * (1 - weight) + learned[key] * weight);
  });
  return next;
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
  if (compat >= 0.9) lines.push(t("reasonCompat"));
  if (answers.activity === "couch" && pet.traits.calm > 0.7) {
    lines.push(t("reasonCalm"));
  }
  if (answers.activity === "adventure" && pet.traits.energy > 0.7) {
    lines.push(t("reasonEnergy"));
  }
  if (answers.affection === "velcro" && pet.traits.affection > 0.75) {
    lines.push(t("reasonVelcro"));
  }
  if (answers.space === "apartment" && pet.traits.energy < 0.55) {
    lines.push(t("reasonApartment"));
  }
  if (pet.ageMonths >= 84) lines.push(t("reasonSenior"));
  if (pet.mixed) lines.push(t("reasonMixed"));
  if (pet.daysWaiting >= 60) lines.push(t("reasonWait", { days: pet.daysWaiting }));
  if (urgencyBand(urgency) === "high") lines.push(t("reasonUrgency"));
  if (lines.length === 0) lines.push(t("reasonBalanced"));
  return lines;
}

function rankPets(
  user: TraitVector,
  species: QuizAnswers["species"],
  roster: ShelterPet[],
  reasonFor: (pet: ShelterPet, compat: number, urgency: number) => string[],
): MatchResult[] {
  const blend = modelWeights.compatibility.urgency_blend;
  const penalty = modelWeights.compatibility.species_mismatch_penalty;

  const scored = roster.map((pet) => {
    const compatibility = cosine(vec(user), vec(pet.traits));
    const urgency = scoreUrgency(pet).blended;
    let score = (1 - blend) * compatibility + blend * urgency;
    if (species !== "either" && species !== pet.species) {
      score -= penalty;
    }
    return {
      pet,
      compatibility,
      urgency,
      score,
      percent: Math.round(Math.max(0, Math.min(0.99, score)) * 100),
      reasons: reasonFor(pet, compatibility, urgency),
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}

export function matchPets(answers: QuizAnswers, roster: ShelterPet[]): MatchResult[] {
  const user = blendLearnedTraits(quizToTraits(answers));
  return rankPets(user, answers.species, roster, (pet, compat, urgency) =>
    reasons(pet, answers, compat, urgency),
  );
}

export function matchPetsFromPrefs(prefs: AdoptPrefs, roster: ShelterPet[]): MatchResult[] {
  const user = blendLearnedTraits(prefsToTraits(prefs));
  return rankPets(user, prefs.species, roster, (pet, compat, urgency) => {
    const lines: string[] = [];
    if (compat >= 0.9) lines.push(t("reasonCompat"));
    if (prefs.personalities.includes("quiet") && pet.traits.calm > 0.7) lines.push(t("reasonCalm"));
    if (prefs.personalities.includes("playful") && pet.traits.energy > 0.7) lines.push(t("reasonEnergy"));
    if ((prefs.personalities.includes("cuddly") || prefs.personalities.includes("gentle")) && pet.traits.affection > 0.75) {
      lines.push(t("reasonVelcro"));
    }
    if (pet.ageMonths >= 84) lines.push(t("reasonSenior"));
    if (pet.mixed) lines.push(t("reasonMixed"));
    if (pet.daysWaiting >= 60) lines.push(t("reasonWait", { days: pet.daysWaiting }));
    if (urgencyBand(urgency) === "high") lines.push(t("reasonUrgency"));
    if (lines.length === 0) lines.push(t("reasonBalanced"));
    return lines;
  });
}

export function formatMatchLine(result: MatchResult): string {
  const band = urgencyBand(result.urgency);
  const priority =
    band === "high" ? t("highPriority") : band === "medium" ? t("mediumPriority") : t("lowPriority");
  return `${result.percent}% ${t("soulmate")} · ${priority}`;
}
