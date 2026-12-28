import { LOCALE } from "../i18n";
import type { FosterSession, PetState, Pose, ShelterPet } from "../types";

export interface BehaviorMind {
  state: PetState;
  facing: 1 | -1;
  x: number;
  parked: boolean;
  bubble: string | null;
  lastTick: number;
  lastInteract: number;
  recentPats: number[];
}

const STATES: PetState[] = ["sit", "walk", "happy", "sleep", "hide", "chase"];

export function poseFor(state: PetState): Pose {
  if (state === "walk" || state === "chase") return "walk";
  if (state === "happy") return "happy";
  if (state === "sleep") return "sleep";
  return "sit";
}

export function initialMind(): BehaviorMind {
  return {
    state: "sit",
    facing: 1,
    x: 46,
    parked: false,
    bubble: null,
    lastTick: Date.now(),
    lastInteract: Date.now(),
    recentPats: [],
  };
}

function softmaxPick(weights: Record<PetState, number>, rng = Math.random): PetState {
  const vals = STATES.map((s) => Math.max(0.001, weights[s]));
  const sum = vals.reduce((a, b) => a + b, 0);
  let r = rng() * sum;
  for (let i = 0; i < STATES.length; i++) {
    r -= vals[i];
    if (r <= 0) return STATES[i];
  }
  return "sit";
}

export function markovWeights(pet: ShelterPet, session: FosterSession, mind: BehaviorMind): Record<PetState, number> {
  const traits = pet.traits;
  const day = session.day;
  const trust = session.trust / 100;
  const hour = new Date().getHours();
  const night = hour >= 22 || hour < 7;
  const senior = pet.ageMonths >= 84;
  const shyWarm = traits.shyness * Math.max(0, 1 - (day - 1) / 4) * (1 - trust * 0.7);
  const habitBoost = habitAffinity(session);

  const w: Record<PetState, number> = {
    sit: 0.28 + traits.calm * 0.2,
    walk: 0.12 + traits.energy * 0.35 + (pet.species === "dog" ? 0.08 : 0),
    happy: 0.08 + traits.affection * 0.18 + trust * 0.2 + habitBoost,
    sleep: 0.1 + (senior ? 0.35 : 0) + (night ? 0.28 : 0) + (session.energy < 30 ? 0.2 : 0),
    hide: 0.04 + shyWarm * 0.7,
    chase: 0.04 + traits.play * 0.22 + traits.energy * 0.12 - shyWarm * 0.2,
  };

  if (mind.parked) {
    w.walk *= 0.15;
    w.chase *= 0.1;
    w.sit += 0.3;
  }
  if (session.hunger > 70) {
    w.sit += 0.1;
    w.happy *= 0.7;
  }
  return w;
}

function habitAffinity(session: FosterSession): number {
  if (session.habits.length < 3) return 0;
  const hour = new Date().getHours();
  const near = session.habits.filter((h) => Math.abs(h.hour - hour) <= 1).length;
  return Math.min(0.25, near * 0.04);
}

const BUBBLES_EN: Record<string, string[]> = {
  sit: ["Just watching the room.", "Is this my spot now?", "I can sit. I am sitting."],
  walk: ["Sniff patrol.", "Left, then right, then you.", "The floor is interesting."],
  happy: ["That pat landed perfectly.", "Heart acquired.", "Again? Yes again."],
  sleep: ["Zzz... kennel dreams.", "Five more minutes of sun.", "Do not move the warm square."],
  hide: ["I am a very small shadow.", "Day {day}. Still learning you.", "Soft voice, please."],
  chase: ["Cursor! Cursor!", "I can catch that.", "Play is a kind of hello."],
  hungry: ["Is it treat o'clock?", "My bowl looks philosophical."],
  night: ["The lamp is nice.", "Night shift nap soon."],
  milestone: ["Day {day} is here — a can of food would let me stay 5 more days."],
};

const BUBBLES_ZH: Record<string, string[]> = {
  sit: ["我在看這個房間。", "這裡現在是我的位置了嗎？", "我會坐下。我正在坐下。"],
  walk: ["嗅聞巡邏中。", "先左邊，再右邊，然後是你。", "地板好有趣。"],
  happy: ["這一摸摸剛剛好。", "愛心收到了。", "再一次？好，再一次。"],
  sleep: ["呼呼……在做犬舍的夢。", "再曬五分鐘太陽。", "不要移動那塊暖暖的地板。"],
  hide: ["我是一小片影子。", "第 {day} 天，我還在認識你。", "請用溫柔的聲音。"],
  chase: ["游標！游標！", "我抓得到。", "玩耍也是一種打招呼。"],
  hungry: ["現在是零食時間了嗎？", "我的碗看起來好哲學。"],
  night: ["這盞燈真好。", "夜班午睡快開始了。"],
  milestone: ["第 {day} 天到了——請我吃一個罐罐，我就能再多待 5 天。"],
};

function bubbles(): Record<string, string[]> {
  return LOCALE === "zh" ? BUBBLES_ZH : BUBBLES_EN;
}

export function pickBubble(pet: ShelterPet, session: FosterSession, state: PetState): string {
  const table = bubbles();
  if (!session.graduated && session.day >= session.maxDays && Math.random() < 0.55) {
    return table.milestone[0].replace("{day}", String(session.maxDays));
  }
  if (session.hunger > 72 && Math.random() < 0.5) return pick(table.hungry);
  const hour = new Date().getHours();
  if ((hour >= 22 || hour < 7) && Math.random() < 0.4) return pick(table.night);
  const line = pick(table[state] ?? table.sit);
  return line.replace("{day}", String(session.day)).replace("{name}", pet.name);
}

function pick(list: string[]): string {
  return list[Math.floor(Math.random() * list.length)];
}

export function tickMind(
  mind: BehaviorMind,
  pet: ShelterPet,
  session: FosterSession,
  cursorX: number | null,
): BehaviorMind {
  const next = { ...mind, recentPats: mind.recentPats.filter((stamp) => Date.now() - stamp < 8000) };
  const weights = markovWeights(pet, session, next);
  next.state = softmaxPick(weights);

  if (next.state === "hide") {
    next.x = next.facing === 1 ? 8 : 88;
  } else if (next.state === "chase" && cursorX != null && !next.parked) {
    next.facing = cursorX >= next.x ? 1 : -1;
    next.x = clamp(next.x + next.facing * (6 + pet.traits.energy * 8), 6, 90);
  } else if (next.state === "walk" && !next.parked) {
    if (Math.random() < 0.35) next.facing = next.facing === 1 ? -1 : 1;
    next.x = clamp(next.x + next.facing * (4 + pet.traits.energy * 7), 8, 88);
    if (next.x <= 10 || next.x >= 86) next.facing = next.facing === 1 ? -1 : 1;
  }

  if (Math.random() < 0.42) {
    next.bubble = pickBubble(pet, session, next.state);
  } else if (Math.random() < 0.35) {
    next.bubble = null;
  }
  next.lastTick = Date.now();
  return next;
}

export function applyInteraction(
  mind: BehaviorMind,
  kind: "pet" | "feed" | "play",
): { mind: BehaviorMind; accepted: boolean } {
  const now = Date.now();
  const recent = mind.recentPats.filter((stamp) => now - stamp < 1500);
  if (kind === "pet" && recent.length >= 4) {
    return { mind: { ...mind, recentPats: recent }, accepted: false };
  }
  const next: BehaviorMind = {
    ...mind,
    state: "happy",
    lastInteract: now,
    recentPats: kind === "pet" ? [...recent, now] : mind.recentPats,
    bubble: null,
    parked: kind === "play" ? false : mind.parked,
  };
  return { mind: next, accepted: true };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function dayCaption(day: number, maxDays: number): string {
  if (LOCALE === "zh") {
    if (day >= maxDays) return `第 ${day} 天 · 下一章開始前，先溫柔停一下。`;
    if (day === 1) return "第 1 天 · 新的氣味。請溫柔一點。";
    if (day === 2) return "第 2 天 · 日常開始有了形狀。";
    if (day === 3) return "第 3 天 · 信任慢慢出現。";
    if (day === 4) return "第 4 天 · 幾乎像家人了。";
    if (day % 5 === 1) return `第 ${day} 天 · 一個新的罐罐，再五個溫暖的日子。`;
    if (day % 5 === 0) return `第 ${day} 天 · 差不多該一起做決定了。`;
    return `第 ${day} 天 · 我還在這裡，還在學你的腳步聲。`;
  }
  if (day >= maxDays) return `Day ${day} · A warm pause before the next chapter.`;
  if (day === 1) return "Day 1 · New smells. Stay gentle.";
  if (day === 2) return "Day 2 · Routines start to stick.";
  if (day === 3) return "Day 3 · Trust is showing.";
  if (day === 4) return "Day 4 · Almost family.";
  if (day % 5 === 1) return `Day ${day} · A fresh can of food, and five more cozy days.`;
  if (day % 5 === 0) return `Day ${day} · Almost time to decide together.`;
  return `Day ${day} · Still here, still learning your footsteps.`;
}
