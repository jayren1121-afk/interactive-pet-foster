import type { AlbumState, FosterSession, Lang, QuizAnswers, ShelterPet } from "./types";

const KEY = "furever-v1";

export interface PersistShape {
  lang: Lang;
  quiz: QuizAnswers | null;
  customPets: ShelterPet[];
  session: FosterSession | null;
  album: AlbumState;
}

const EMPTY: PersistShape = {
  lang: "en",
  quiz: null,
  customPets: [],
  session: null,
  album: { stamps: [] },
};

export function loadState(): PersistShape {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY, album: { stamps: [] } };
    const parsed = JSON.parse(raw) as PersistShape;
    return {
      ...EMPTY,
      ...parsed,
      customPets: parsed.customPets ?? [],
      album: parsed.album ?? { stamps: [] },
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
    farewellSeen: false,
  };
}
