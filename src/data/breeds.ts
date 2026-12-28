import { LOCALE } from "../i18n";
import type { Species } from "../types";

export interface BreedInfo {
  id: string;
  species: Species;
  nameEn: string;
  nameZh: string;
  mixed: boolean;
}

export const BREEDS: BreedInfo[] = [
  { id: "dog_01_mixed_breed", species: "dog", nameEn: "Mixed Breed", nameZh: "米克斯", mixed: true },
  { id: "dog_02_poodle", species: "dog", nameEn: "Poodle", nameZh: "貴賓犬", mixed: false },
  { id: "dog_03_shih_tzu", species: "dog", nameEn: "Shih Tzu", nameZh: "西施犬", mixed: false },
  { id: "dog_04_labrador", species: "dog", nameEn: "Labrador Retriever", nameZh: "拉布拉多", mixed: false },
  { id: "dog_05_golden_retriever", species: "dog", nameEn: "Golden Retriever", nameZh: "黃金獵犬", mixed: false },
  { id: "dog_06_beagle", species: "dog", nameEn: "Beagle", nameZh: "米格魯", mixed: false },
  { id: "dog_07_chihuahua", species: "dog", nameEn: "Chihuahua", nameZh: "吉娃娃", mixed: false },
  { id: "dog_08_pomeranian", species: "dog", nameEn: "Pomeranian", nameZh: "博美犬", mixed: false },
  { id: "dog_09_german_shepherd", species: "dog", nameEn: "German Shepherd", nameZh: "德國牧羊犬", mixed: false },
  { id: "dog_10_husky", species: "dog", nameEn: "Siberian Husky", nameZh: "哈士奇", mixed: false },
  { id: "cat_01_domestic_short_hair", species: "cat", nameEn: "Domestic Short Hair", nameZh: "米克斯短毛貓", mixed: true },
  { id: "cat_02_domestic_long_hair", species: "cat", nameEn: "Domestic Medium / Long Hair", nameZh: "米克斯長毛貓", mixed: true },
  { id: "cat_03_siamese", species: "cat", nameEn: "Siamese", nameZh: "暹羅貓", mixed: false },
  { id: "cat_04_persian", species: "cat", nameEn: "Persian", nameZh: "波斯貓", mixed: false },
  { id: "cat_05_british_shorthair", species: "cat", nameEn: "British Shorthair", nameZh: "英國短毛貓", mixed: false },
  { id: "cat_06_american_shorthair", species: "cat", nameEn: "American Shorthair", nameZh: "美國短毛貓", mixed: false },
  { id: "cat_07_ragdoll", species: "cat", nameEn: "Ragdoll", nameZh: "布偶貓", mixed: false },
  { id: "cat_08_scottish_fold", species: "cat", nameEn: "Scottish Fold", nameZh: "蘇格蘭摺耳貓", mixed: false },
];

export function breedById(id: string): BreedInfo {
  const found = BREEDS.find((b) => b.id === id);
  if (!found) throw new Error(`Unknown breed ${id}`);
  return found;
}

export function breedLabel(breed: BreedInfo): string {
  return LOCALE === "zh" ? breed.nameZh : breed.nameEn;
}
