export type Lang = "en" | "zh";
export type Species = "dog" | "cat";
export type Pose = "sit" | "walk" | "happy" | "sleep";
export type TabId = "quiz" | "foster" | "shelter" | "lab";
export type PetState = "sit" | "walk" | "happy" | "sleep" | "hide" | "chase";
export type SpeciesPref = "dog" | "cat" | "either";

export interface TraitVector {
  energy: number;
  affection: number;
  calm: number;
  independence: number;
  play: number;
  shyness: number;
}

export interface ShelterPet {
  id: string;
  name: string;
  nameZh: string;
  species: Species;
  breedId: string;
  breedEn: string;
  breedZh: string;
  ageMonths: number;
  gender: "male" | "female";
  city: string;
  cityZh: string;
  shelter: string;
  shelterZh: string;
  vaccinated: boolean;
  dewormed: boolean;
  sterilized: boolean;
  health: 1 | 2 | 3;
  fee: number;
  photoAmt: number;
  videoAmt: number;
  daysWaiting: number;
  mixed: boolean;
  storyEn: string;
  storyZh: string;
  traits: TraitVector;
  custom?: boolean;
}

export interface QuizAnswers {
  rhythm: "early" | "night" | "flex";
  activity: "couch" | "walks" | "adventure";
  affection: "space" | "balanced" | "velcro";
  space: "apartment" | "house" | "yard";
  species: SpeciesPref;
}

export interface MatchResult {
  pet: ShelterPet;
  compatibility: number;
  urgency: number;
  score: number;
  percent: number;
  reasonsEn: string[];
  reasonsZh: string[];
}

export interface HabitLog {
  hour: number;
  kind: "pet" | "feed" | "play";
  at: number;
}

export interface FosterSession {
  petId: string;
  day: number;
  trust: number;
  hunger: number;
  energy: number;
  startedAt: number;
  pets: number;
  feeds: number;
  plays: number;
  memories: string[];
  habits: HabitLog[];
  graduated: boolean;
  donated: boolean;
  farewellSeen: boolean;
}

export interface AlbumState {
  stamps: string[];
}

export interface BehaviorSnapshot {
  state: PetState;
  pose: Pose;
  facing: 1 | -1;
  x: number;
  bubble: string | null;
  trust: number;
  day: number;
  markov: Record<PetState, number>;
}
