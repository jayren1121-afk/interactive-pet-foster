import type { Species } from "../types";

export interface BreedInfo {
  id: string;
  species: Species;
  nameEn: string;
  mixed: boolean;
}

export const BREEDS: BreedInfo[] = [
  { id: "dog_01_mixed_breed", species: "dog", nameEn: "Mixed Breed", mixed: true },
  { id: "dog_02_poodle", species: "dog", nameEn: "Poodle", mixed: false },
  { id: "dog_03_shih_tzu", species: "dog", nameEn: "Shih Tzu", mixed: false },
  { id: "dog_04_labrador", species: "dog", nameEn: "Labrador Retriever", mixed: false },
  { id: "dog_05_golden_retriever", species: "dog", nameEn: "Golden Retriever", mixed: false },
  { id: "dog_06_beagle", species: "dog", nameEn: "Beagle", mixed: false },
  { id: "dog_07_chihuahua", species: "dog", nameEn: "Chihuahua", mixed: false },
  { id: "dog_08_pomeranian", species: "dog", nameEn: "Pomeranian", mixed: false },
  { id: "dog_09_german_shepherd", species: "dog", nameEn: "German Shepherd", mixed: false },
  { id: "dog_10_husky", species: "dog", nameEn: "Siberian Husky", mixed: false },
  { id: "cat_01_domestic_short_hair", species: "cat", nameEn: "Domestic Short Hair", mixed: true },
  { id: "cat_02_domestic_long_hair", species: "cat", nameEn: "Domestic Medium / Long Hair", mixed: true },
  { id: "cat_03_siamese", species: "cat", nameEn: "Siamese", mixed: false },
  { id: "cat_04_persian", species: "cat", nameEn: "Persian", mixed: false },
  { id: "cat_05_british_shorthair", species: "cat", nameEn: "British Shorthair", mixed: false },
  { id: "cat_06_american_shorthair", species: "cat", nameEn: "American Shorthair", mixed: false },
  { id: "cat_07_ragdoll", species: "cat", nameEn: "Ragdoll", mixed: false },
  { id: "cat_08_scottish_fold", species: "cat", nameEn: "Scottish Fold", mixed: false },
];

export function breedById(id: string): BreedInfo {
  const found = BREEDS.find((b) => b.id === id);
  if (!found) throw new Error(`Unknown breed ${id}`);
  return found;
}

export function breedLabel(breed: BreedInfo): string {
  return breed.nameEn;
}
