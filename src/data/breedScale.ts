/** Courtyard sprite size in CSS pixels, keyed by breed. Mixed breed is the 86px baseline. */
export const BREED_SIZE_PX: Record<string, number> = {
  dog_09_german_shepherd: 116,
  dog_05_golden_retriever: 110,
  dog_10_husky: 108,
  dog_04_labrador: 107,
  dog_01_mixed_breed: 86,
  dog_06_beagle: 76,
  dog_02_poodle: 67,
  dog_03_shih_tzu: 64,
  dog_08_pomeranian: 60,
  dog_07_chihuahua: 55,
  cat_07_ragdoll: 71,
  cat_05_british_shorthair: 67,
  cat_04_persian: 65,
  cat_06_american_shorthair: 65,
  cat_02_domestic_long_hair: 65,
  cat_01_domestic_short_hair: 62,
  cat_03_siamese: 62,
  cat_08_scottish_fold: 60,
};

export const BREED_SCALE: Record<string, number> = {
  dog_09_german_shepherd: 1.34,
  dog_05_golden_retriever: 1.28,
  dog_10_husky: 1.25,
  dog_04_labrador: 1.24,
  dog_01_mixed_breed: 1.0,
  dog_06_beagle: 0.88,
  dog_02_poodle: 0.78,
  dog_03_shih_tzu: 0.74,
  dog_08_pomeranian: 0.7,
  dog_07_chihuahua: 0.64,
  cat_07_ragdoll: 0.82,
  cat_05_british_shorthair: 0.78,
  cat_04_persian: 0.76,
  cat_06_american_shorthair: 0.75,
  cat_02_domestic_long_hair: 0.75,
  cat_01_domestic_short_hair: 0.72,
  cat_03_siamese: 0.72,
  cat_08_scottish_fold: 0.7,
};

export const BASE_PET_PX = 86;

export function breedSpriteSize(breedId: string, base = BASE_PET_PX): number {
  if (base === BASE_PET_PX && BREED_SIZE_PX[breedId]) return BREED_SIZE_PX[breedId];
  return Math.round(base * (BREED_SCALE[breedId] ?? 1));
}
