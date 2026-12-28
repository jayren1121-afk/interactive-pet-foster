export type Species = "dog" | "cat";
export type Pose = "sit" | "walk" | "happy" | "sleep";
export type TabId = "quiz" | "foster" | "shelter" | "lab";
export type PetState = "sit" | "walk" | "happy" | "sleep" | "hide" | "chase";
export type SpeciesPref = "dog" | "cat" | "either";
export type PersonalityChip = "playful" | "gentle" | "quiet" | "shy" | "cuddly" | "steady";
export type RhythmPref = "early" | "night" | "flex";

export interface AdoptPrefs {
  species: SpeciesPref;
  personalities: PersonalityChip[];
  rhythm: RhythmPref;
}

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
  species: Species;
  breedId: string;
  breedEn: string;
  ageMonths: number;
  gender: "male" | "female";
  city: string;
  shelter: string;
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
  reasons: string[];
}

export interface HabitLog {
  hour: number;
  kind: "pet" | "feed" | "play" | "can";
  at: number;
}

export interface FosterSession {
  petId: string;
  day: number;
  maxDays: number;
  cansGifted: number;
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
  milestoneSeen: boolean;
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
