import { t } from "../i18n";
import type { TraitVector } from "../types";

const LEXICON: Record<keyof TraitVector, string[]> = {
  shyness: ["shy", "timid", "scared", "nervous", "fearful", "hide", "hiding", "skittish", "withdrawn", "害羞", "膽小", "怕生", "緊張", "躲", "慢熟"],
  energy: ["energetic", "playful", "zoom", "zoomies", "active", "run", "fetch", "hyper", "bouncy", "活力", "活潑", "精力", "跑", "衝", "好動"],
  affection: ["affectionate", "cuddly", "clingy", "lap", "loves people", "friendly", "sweet", "velcro", "purr", "親人", "撒嬌", "黏", "抱抱", "膝頭", "呼嚕"],
  calm: ["calm", "gentle", "quiet", "senior", "mellow", "peaceful", "laid-back", "nap", "dignified", "沉穩", "溫和", "安靜", "高齡", "午睡", "平靜"],
  independence: ["independent", "aloof", "space", "solo", "confident", "獨立", "自己", "空間", "自信"],
  play: ["play", "toy", "chase", "game", "curious", "ball", "玩", "玩具", "追逐", "好奇", "球"],
};

function countHits(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  return words.reduce((n, w) => n + (lower.includes(w.toLowerCase()) ? 1 : 0), 0);
}

export function extractTraits(story: string, ageMonths: number): TraitVector {
  const hits = {
    energy: countHits(story, LEXICON.energy),
    affection: countHits(story, LEXICON.affection),
    calm: countHits(story, LEXICON.calm),
    independence: countHits(story, LEXICON.independence),
    play: countHits(story, LEXICON.play),
    shyness: countHits(story, LEXICON.shyness),
  };

  const senior = ageMonths >= 84 ? 1 : 0;
  const young = ageMonths <= 8 ? 1 : 0;
  const clamp = (v: number) => Math.max(0.08, Math.min(0.96, v));

  return {
    energy: clamp(0.42 + hits.energy * 0.12 + young * 0.18 - senior * 0.28 - hits.calm * 0.06),
    affection: clamp(0.5 + hits.affection * 0.1 - hits.shyness * 0.04),
    calm: clamp(0.45 + hits.calm * 0.12 + senior * 0.22 - hits.energy * 0.08),
    independence: clamp(0.45 + hits.independence * 0.12 - hits.affection * 0.06),
    play: clamp(0.42 + hits.play * 0.1 + hits.energy * 0.06 + young * 0.12 - senior * 0.2),
    shyness: clamp(0.28 + hits.shyness * 0.14 - hits.affection * 0.05),
  };
}

export function traitLabels(traits: TraitVector): string[] {
  const pairs: [keyof TraitVector, "labelShy" | "labelEnergy" | "labelAffection" | "labelCalm" | "labelIndependent" | "labelPlay"][] = [
    ["shyness", "labelShy"],
    ["energy", "labelEnergy"],
    ["affection", "labelAffection"],
    ["calm", "labelCalm"],
    ["independence", "labelIndependent"],
    ["play", "labelPlay"],
  ];
  return pairs.filter(([k]) => traits[k] >= 0.58).map(([, label]) => t(label));
}
