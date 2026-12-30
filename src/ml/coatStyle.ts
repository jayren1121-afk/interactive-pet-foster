import { BREEDS, breedById } from "../data/breeds";
import type { CoatColorId, CoatLook, CoatSize, FurLength, Species } from "../types";

export const COAT_COLORS: { id: CoatColorId; label: string; hex: string }[] = [
  { id: "black", label: "Black", hex: "#2c2c2c" },
  { id: "white", label: "White", hex: "#f3efe6" },
  { id: "brown", label: "Brown", hex: "#8b5a32" },
  { id: "chocolate", label: "Chocolate", hex: "#5c3a24" },
  { id: "cream", label: "Cream", hex: "#e4d0ae" },
  { id: "golden", label: "Golden", hex: "#d2a24c" },
  { id: "orange", label: "Orange", hex: "#d0782c" },
  { id: "gray", label: "Gray", hex: "#8a8e96" },
  { id: "tan", label: "Tan", hex: "#c49a62" },
];

interface BreedProfile {
  id: string;
  sizes: CoatSize[];
  furs: FurLength[];
  colors: CoatColorId[];
  mixed?: boolean;
}

const PROFILES: BreedProfile[] = [
  { id: "dog_01_mixed_breed", sizes: ["small", "medium", "large"], furs: ["short", "medium", "long"], colors: ["brown", "white", "black", "tan", "cream", "gray", "chocolate"], mixed: true },
  { id: "dog_02_poodle", sizes: ["small", "medium"], furs: ["medium", "long"], colors: ["cream", "brown", "black", "white", "golden", "gray"] },
  { id: "dog_03_shih_tzu", sizes: ["small"], furs: ["long", "medium"], colors: ["white", "brown", "cream", "golden", "black"] },
  { id: "dog_04_labrador", sizes: ["medium", "large"], furs: ["short"], colors: ["golden", "cream", "black", "chocolate", "brown"] },
  { id: "dog_05_golden_retriever", sizes: ["large", "medium"], furs: ["medium", "long"], colors: ["golden", "cream", "brown"] },
  { id: "dog_06_beagle", sizes: ["small", "medium"], furs: ["short"], colors: ["brown", "white", "black", "tan"] },
  { id: "dog_07_chihuahua", sizes: ["small"], furs: ["short", "medium"], colors: ["cream", "tan", "white", "black", "chocolate"] },
  { id: "dog_08_pomeranian", sizes: ["small"], furs: ["long", "medium"], colors: ["orange", "cream", "black", "white", "brown"] },
  { id: "dog_09_german_shepherd", sizes: ["large"], furs: ["medium", "short"], colors: ["black", "tan", "brown", "golden"] },
  { id: "dog_10_husky", sizes: ["large", "medium"], furs: ["medium", "long"], colors: ["gray", "white", "black", "cream"] },
  { id: "cat_01_domestic_short_hair", sizes: ["small", "medium", "large"], furs: ["short", "medium"], colors: ["orange", "black", "white", "brown", "gray", "cream", "tan"], mixed: true },
  { id: "cat_02_domestic_long_hair", sizes: ["small", "medium", "large"], furs: ["medium", "long"], colors: ["orange", "cream", "white", "brown", "gray", "black"], mixed: true },
  { id: "cat_03_siamese", sizes: ["small", "medium"], furs: ["short"], colors: ["cream", "chocolate", "brown", "white"] },
  { id: "cat_04_persian", sizes: ["small", "medium"], furs: ["long"], colors: ["white", "cream", "gray", "black", "orange"] },
  { id: "cat_05_british_shorthair", sizes: ["medium", "large"], furs: ["short"], colors: ["gray", "cream", "white", "black"] },
  { id: "cat_06_american_shorthair", sizes: ["medium"], furs: ["short"], colors: ["gray", "white", "brown", "black", "cream"] },
  { id: "cat_07_ragdoll", sizes: ["medium", "large"], furs: ["long", "medium"], colors: ["white", "cream", "brown", "chocolate", "gray"] },
  { id: "cat_08_scottish_fold", sizes: ["small", "medium"], furs: ["short", "medium"], colors: ["cream", "orange", "white", "gray", "brown"] },
];

export interface LookInput {
  species: Species;
  size: CoatSize;
  furLength: FurLength;
  colors: CoatColorId[];
}

export interface AssignedLook {
  breedId: string;
  breedEn: string;
  mixed: boolean;
  coat: CoatLook;
  rankedBreedIds: string[];
}

export function colorHex(id: CoatColorId): string {
  return COAT_COLORS.find((color) => color.id === id)?.hex ?? "#8b5a32";
}

export function nearestColorId(hex: string): CoatColorId {
  const rgb = hexToRgb(hex);
  let best: CoatColorId = "brown";
  let bestDist = Number.POSITIVE_INFINITY;
  for (const color of COAT_COLORS) {
    const other = hexToRgb(color.hex);
    const dist = (rgb[0] - other[0]) ** 2 + (rgb[1] - other[1]) ** 2 + (rgb[2] - other[2]) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = color.id;
    }
  }
  return best;
}

export function mergePhotoColors(selected: CoatColorId[], photoHexes: string[]): CoatColorId[] {
  const next = [...selected];
  for (const hex of photoHexes) {
    const id = nearestColorId(hex);
    if (!next.includes(id)) next.push(id);
  }
  return next.slice(0, 3);
}

function profileFor(breedId: string): BreedProfile {
  return PROFILES.find((profile) => profile.id === breedId) ?? PROFILES[0];
}

function scoreBreed(profile: BreedProfile, input: LookInput): number {
  let score = profile.mixed ? 0.7 : 0;
  if (profile.sizes.includes(input.size)) score += 3;
  if (profile.furs.includes(input.furLength)) score += 3.2;
  const colors = input.colors.length ? input.colors : (["brown"] as CoatColorId[]);
  for (const color of colors) {
    if (profile.colors.includes(color)) score += 2.4;
  }
  if (colors.length >= 2 && profile.colors.includes(colors[0]) && profile.colors.includes(colors[1])) score += 1.1;
  return score;
}

export function rankBreeds(input: LookInput): string[] {
  return BREEDS.filter((breed) => breed.species === input.species)
    .map((breed) => ({ id: breed.id, score: scoreBreed(profileFor(breed.id), input) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .map((row) => row.id);
}

export function coatFromColors(colors: CoatColorId[], size: CoatSize, furLength: FurLength): CoatLook {
  const ids = colors.length ? colors.slice(0, 3) : (["brown"] as CoatColorId[]);
  const primary = colorHex(ids[0]);
  const secondary = colorHex(ids[1] ?? ids[0]);
  return {
    primary,
    secondary,
    pattern: ids.length > 1 && ids[0] !== ids[1] ? "bicolor" : "solid",
    size,
    furLength,
    colors: ids,
  };
}

export function assignLook(input: LookInput, reroll = 0, overrideBreedId?: string | null): AssignedLook {
  const rankedBreedIds = rankBreeds(input);
  const fallback = input.species === "dog" ? "dog_01_mixed_breed" : "cat_01_domestic_short_hair";
  const picked = overrideBreedId && rankedBreedIds.includes(overrideBreedId)
    ? overrideBreedId
    : rankedBreedIds[Math.abs(reroll) % rankedBreedIds.length] ?? fallback;
  const breed = breedById(picked);
  return {
    breedId: breed.id,
    breedEn: breed.nameEn,
    mixed: breed.mixed,
    coat: coatFromColors(input.colors, input.size, input.furLength),
    rankedBreedIds,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const raw = hex.replace("#", "");
  const value = raw.length === 3 ? raw.split("").map((ch) => ch + ch).join("") : raw.padEnd(6, "0");
  return [
    Number.parseInt(value.slice(0, 2), 16) || 0,
    Number.parseInt(value.slice(2, 4), 16) || 0,
    Number.parseInt(value.slice(4, 6), 16) || 0,
  ];
}
