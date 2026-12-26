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

function reasons(pet: ShelterPet, answers: QuizAnswers, compat: number, urgency: number): { en: string[]; zh: string[] } {
  const en: string[] = [];
  const zh: string[] = [];
  if (compat >= 0.9) {
    en.push("Trait vectors line up closely with your quiz.");
    zh.push("特質向量和你的問卷很接近。");
  }
  if (answers.activity === "couch" && pet.traits.calm > 0.7) {
    en.push("A calmer pace matches sofa-and-window days.");
    zh.push("比較沉穩的節奏，適合沙發與窗邊的日子。");
  }
  if (answers.activity === "adventure" && pet.traits.energy > 0.7) {
    en.push("High energy fits a home that actually goes outside.");
    zh.push("高活力適合真的會出門的家。");
  }
  if (answers.affection === "velcro" && pet.traits.affection > 0.75) {
    en.push("This pet wants the velcro kind of company.");
    zh.push("這位毛孩想要黏踢踢的陪伴。");
  }
  if (answers.space === "apartment" && pet.traits.energy < 0.55) {
    en.push("Apartment-scale energy — easier indoor foster.");
    zh.push("公寓尺度的活力，室內寄宿比較輕鬆。");
  }
  if (pet.ageMonths >= 84) {
    en.push("Senior listing — urgency model raises shelter priority.");
    zh.push("高齡刊登——急迫模型提高收容優先。");
  }
  if (pet.mixed) {
    en.push("Mixed / domestic breed, historically slower to leave the kennel.");
    zh.push("米克斯／家貓家犬，歷史上較慢離開犬舍貓舍。");
  }
  if (pet.daysWaiting >= 60) {
    en.push(`Already waiting ${pet.daysWaiting} days.`);
    zh.push(`已經等待 ${pet.daysWaiting} 天。`);
  }
  if (urgencyBand(urgency) === "high") {
    en.push("High shelter priority on the blended urgency score.");
    zh.push("綜合急迫分數屬於高收容優先。");
  }
  if (en.length === 0) {
    en.push("Balanced compatibility with a fair shelter-priority blend.");
    zh.push("契合度均衡，收容優先也合理。");
  }
  return { en, zh };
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
    const why = reasons(pet, answers, compatibility, urgency);
    return {
      pet,
      compatibility,
      urgency,
      score,
      percent: Math.round(Math.max(0, Math.min(0.99, score)) * 100),
      reasonsEn: why.en,
      reasonsZh: why.zh,
    };
  });

  return scored.sort((a, b) => b.score - a.score);
}

export function formatMatchLine(result: MatchResult, lang: "en" | "zh"): string {
  const band = urgencyBand(result.urgency);
  const priority =
    band === "high"
      ? lang === "zh" ? "高收容優先" : "High Shelter Priority"
      : band === "medium"
        ? lang === "zh" ? "收容優先" : "Shelter Priority"
        : lang === "zh" ? "穩定刊登" : "Steady listing";
  const soul = lang === "zh" ? "靈魂契合" : "Soulmate Match";
  return `${result.percent}% ${soul} · ${priority}`;
}
