import { t } from "./i18n";
import type { AdoptPrefs, AlbumState, FosterSession, QuizAnswers, ShelterPet } from "./types";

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

export const DESKTOP_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const DESKTOP_COOLDOWN_KEY = "furever-desktop-cooldown";

export interface DesktopCooldown {
  petId: string;
  at: number;
}

export function loadDesktopCooldown(): DesktopCooldown | null {
  try {
    const raw = localStorage.getItem(DESKTOP_COOLDOWN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DesktopCooldown;
    if (!parsed?.petId || !parsed.at) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDesktopCooldown(petId: string, at = Date.now()): DesktopCooldown {
  const next = { petId, at };
  localStorage.setItem(DESKTOP_COOLDOWN_KEY, JSON.stringify(next));
  return next;
}

export function desktopCooldownRemaining(cooldown: DesktopCooldown | null, now = Date.now()): number {
  if (!cooldown) return 0;
  return Math.max(0, cooldown.at + DESKTOP_COOLDOWN_MS - now);
}
