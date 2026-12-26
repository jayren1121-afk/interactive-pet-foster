import type { TraitVector } from "../types";

const LEXICON: Record<keyof TraitVector, string[]> = {
  shyness: [
    "shy", "timid", "scared", "nervous", "fearful", "hide", "hiding", "skittish", "withdrawn",
    "害羞", "怕生", "膽小", "躲", "緊張", "害怕",
  ],
  energy: [
    "energetic", "playful", "zoom", "zoomies", "active", "run", "fetch", "hyper", "bouncy",
    "活潑", "好動", "精力", "奔跑", "放電", "愛玩",
  ],
  affection: [
    "affectionate", "cuddly", "clingy", "lap", "loves people", "friendly", "sweet", "velcro", "purr",
    "親人", "撒嬌", "黏", "愛抱", "溫柔", "呼嚕",
  ],
  calm: [
    "calm", "gentle", "quiet", "senior", "mellow", "peaceful", "laid-back", "nap", "dignified",
    "溫和", "安靜", "沉穩", "高齡", "午睡", "乖",
  ],
  independence: [
    "independent", "aloof", "space", "solo", "confident",
    "獨立", "自己玩", "空間",
  ],
  play: [
    "play", "toy", "chase", "game", "curious", "ball",
    "玩具", "追逐", "好奇", "遊戲",
  ],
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

export function traitLabels(traits: TraitVector, lang: "en" | "zh"): string[] {
  const pairs: [keyof TraitVector, string, string][] = [
    ["shyness", "Shy / warming up", "害羞／慢熟"],
    ["energy", "Energetic", "活力"],
    ["affection", "Affectionate", "親人"],
    ["calm", "Calm", "沉穩"],
    ["independence", "Independent", "獨立"],
    ["play", "Playful", "愛玩"],
  ];
  return pairs
    .filter(([k]) => traits[k] >= 0.58)
    .map(([, en, zh]) => (lang === "zh" ? zh : en));
}
