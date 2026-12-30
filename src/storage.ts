import { t } from "./i18n";
import { emptyTraitCounts } from "./pet/personality";
import type { AdoptPrefs, AlbumState, FosterSession, QuizAnswers, ShelterPet, TraitVector } from "./types";

const KEY = "furever-v2";

export interface PersistShape {
  quiz: QuizAnswers | null;
  adoptPrefs: AdoptPrefs | null;
  customPets: ShelterPet[];
  adoptedPets: FosterSession[];
  focusedPetId: string | null;
  desktopPetId: string | null;
  album: AlbumState;
}

const EMPTY: PersistShape = {
  quiz: null,
  adoptPrefs: null,
  customPets: [],
  adoptedPets: [],
  focusedPetId: null,
  desktopPetId: null,
  album: { stamps: [] },
};

export function loadState(): PersistShape {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem("furever-v1");
    if (!raw) return { ...EMPTY, album: { stamps: [] } };
    const parsed = JSON.parse(raw) as PersistShape & { session?: FosterSession | null };
    const migrated = parsed.adoptedPets?.length
      ? parsed.adoptedPets.map(normalizeSession)
      : parsed.session
        ? [normalizeSession(parsed.session)]
        : [];
    const adoptedPets = migrated.filter((session) => !session.graduated);
    const focusedPetId = adoptedPets.some((session) => session.petId === parsed.focusedPetId)
      ? parsed.focusedPetId ?? null
      : adoptedPets[0]?.petId ?? null;
    const desktopPetId = adoptedPets.some((session) => session.petId === parsed.desktopPetId)
      ? parsed.desktopPetId ?? null
      : null;
    return {
      ...EMPTY,
      ...parsed,
      customPets: parsed.customPets ?? [],
      adoptPrefs: parsed.adoptPrefs ?? null,
      album: parsed.album ?? { stamps: [] },
      adoptedPets,
      focusedPetId,
      desktopPetId,
    };
  } catch {
    return { ...EMPTY, album: { stamps: [] } };
  }
}

export function saveState(state: PersistShape): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}

export function newSession(petId: string): FosterSession {
  return {
    petId,
    day: 1,
    maxDays: 5,
    cansGifted: 0,
    trust: 12,
    hunger: 40,
    energy: 70,
    startedAt: Date.now(),
    pets: 0,
    feeds: 0,
    plays: 0,
    memories: [],
    habits: [],
    graduated: false,
    donated: false,
    milestoneSeen: false,
  };
}

export function normalizeSession(session: FosterSession): FosterSession {
  return {
    ...newSession(session.petId),
    ...session,
    maxDays: session.maxDays ?? 5,
    cansGifted: session.cansGifted ?? 0,
    milestoneSeen: session.milestoneSeen ?? false,
  };
}

export function atMilestone(session: FosterSession): boolean {
  return !session.graduated && session.day >= session.maxDays;
}

export function extendStay(session: FosterSession, petName: string): FosterSession {
  const nextMax = session.maxDays + 5;
  return {
    ...session,
    day: session.maxDays + 1,
    maxDays: nextMax,
    cansGifted: session.cansGifted + 1,
    donated: true,
    hunger: 0,
    trust: Math.min(100, session.trust + 14),
    energy: Math.min(100, session.energy + 12),
    milestoneSeen: false,
    memories: [
      ...session.memories,
      t("memoryCan", { name: petName, max: nextMax }),
    ].slice(-16),
    habits: [...session.habits, { hour: new Date().getHours(), kind: "can" as const, at: Date.now() }].slice(-40),
  };
}

export function sessionForPet(adoptedPets: FosterSession[], petId: string | null): FosterSession | null {
  if (!petId) return null;
  return adoptedPets.find((session) => session.petId === petId) ?? null;
}

export const DESKTOP_LEAVE_COOLDOWN_MS = 72 * 60 * 60 * 1000;
const DESKTOP_LEAVE_COOLDOWN_KEY = "furever-desktop-leave-cooldown";
const LEGACY_DESKTOP_COOLDOWN_KEY = "furever-desktop-cooldown";
const SIMULATE_DAY5_KEY = "furever-simulate-day5";

export interface DesktopLeaveCooldown {
  until: number;
  petId?: string;
}

export function clearLegacyDesktopSwitchCooldown(): void {
  try {
    localStorage.removeItem(LEGACY_DESKTOP_COOLDOWN_KEY);
  } catch {
    // Ignore storage access errors in restricted contexts.
  }
}

export function loadDesktopLeaveCooldown(): DesktopLeaveCooldown | null {
  clearLegacyDesktopSwitchCooldown();
  try {
    const raw = localStorage.getItem(DESKTOP_LEAVE_COOLDOWN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesktopLeaveCooldown;
    const until = Number(parsed?.until);
    if (!Number.isFinite(until) || until <= Date.now()) {
      localStorage.removeItem(DESKTOP_LEAVE_COOLDOWN_KEY);
      return null;
    }
    return { until, petId: parsed.petId };
  } catch {
    return null;
  }
}

export function saveDesktopLeaveCooldown(until: number, petId?: string): DesktopLeaveCooldown {
  const next = { until, petId };
  localStorage.setItem(DESKTOP_LEAVE_COOLDOWN_KEY, JSON.stringify(next));
  return next;
}

export function startDesktopLeaveCooldown(petId?: string, now = Date.now()): DesktopLeaveCooldown {
  const current = loadDesktopLeaveCooldown();
  const until = now + DESKTOP_LEAVE_COOLDOWN_MS;
  if (current && current.until >= until) return current;
  return saveDesktopLeaveCooldown(until, petId);
}

export function clearDesktopLeaveCooldown(): void {
  localStorage.removeItem(DESKTOP_LEAVE_COOLDOWN_KEY);
}

export function desktopLeaveRemaining(cooldown: DesktopLeaveCooldown | null = loadDesktopLeaveCooldown(), now = Date.now()): number {
  if (!cooldown) return 0;
  return Math.max(0, cooldown.until - now);
}

export function formatDesktopLeaveRemain(ms: number): { days: number; hours: number } {
  const totalHours = Math.max(0, Math.ceil(ms / (60 * 60 * 1000)));
  return { days: Math.floor(totalHours / 24), hours: totalHours % 24 };
}

export function wantsSimulateDay5(search = typeof window === "undefined" ? "" : window.location.search): boolean {
  try {
    const params = new URLSearchParams(search);
    if (params.get("simulateDay5") === "1") return true;
    return localStorage.getItem(SIMULATE_DAY5_KEY) === "1";
  } catch {
    return false;
  }
}

export function applySimulateDay5(session: FosterSession): FosterSession {
  if (!wantsSimulateDay5()) return session;
  if (!session.graduated && session.day >= session.maxDays) return session;
  return {
    ...session,
    day: Math.max(session.day, session.maxDays),
    graduated: false,
    milestoneSeen: true,
  };
}

const PREF_LEARN_KEY = "furever-pref-learn";
const DESKTOP_NAMES_KEY = "furever-desktop-names";
const TRAIT_KEYS: (keyof TraitVector)[] = ["energy", "affection", "calm", "independence", "play", "shyness"];

export interface PrefLearnState {
  counts: TraitVector;
  total: number;
}

export function loadPrefLearn(): PrefLearnState {
  try {
    const raw = localStorage.getItem(PREF_LEARN_KEY);
    if (!raw) return { counts: emptyTraitCounts(), total: 0 };
    const parsed = JSON.parse(raw) as PrefLearnState;
    return {
      counts: { ...emptyTraitCounts(), ...parsed.counts },
      total: parsed.total ?? 0,
    };
  } catch {
    return { counts: emptyTraitCounts(), total: 0 };
  }
}

export function recordTraitInteraction(traits: TraitVector, weight = 1): PrefLearnState {
  const current = loadPrefLearn();
  const counts = { ...current.counts };
  TRAIT_KEYS.forEach((key) => {
    counts[key] += traits[key] * weight;
  });
  const next = { counts, total: current.total + weight };
  localStorage.setItem(PREF_LEARN_KEY, JSON.stringify(next));
  return next;
}

export function learnedTraitVector(): TraitVector | null {
  const learned = loadPrefLearn();
  if (learned.total < 1) return null;
  const next = emptyTraitCounts();
  TRAIT_KEYS.forEach((key) => {
    next[key] = Math.max(0.05, Math.min(0.98, learned.counts[key] / learned.total));
  });
  return next;
}

export function learnedBlendWeight(): number {
  const total = loadPrefLearn().total;
  if (total < 1) return 0;
  return Math.min(0.48, total / (total + 6));
}

export function loadCustomName(petId: string): string | null {
  try {
    const raw = localStorage.getItem(DESKTOP_NAMES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, string>;
    const name = parsed?.[petId]?.trim();
    return name || null;
  } catch {
    return null;
  }
}

export function saveCustomName(petId: string, name: string): string {
  const trimmed = name.trim().slice(0, 12);
  if (!trimmed) return "";
  let parsed: Record<string, string> = {};
  try {
    parsed = JSON.parse(localStorage.getItem(DESKTOP_NAMES_KEY) ?? "{}") as Record<string, string>;
  } catch {
    parsed = {};
  }
  parsed[petId] = trimmed;
  localStorage.setItem(DESKTOP_NAMES_KEY, JSON.stringify(parsed));
  return trimmed;
}
