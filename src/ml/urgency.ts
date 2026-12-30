import weights from "./modelWeights.json";
import type { ShelterPet } from "../types";

export interface UrgencyBreakdown {
  probability: number;
  blended: number;
  features: Record<string, number>;
  contributions: { feature: string; value: number; contribution: number }[];
}

function featureMap(pet: ShelterPet): Record<string, number> {
  const desc = pet.storyEn;
  return {
    age_months: pet.ageMonths,
    is_dog: pet.species === "dog" ? 1 : 0,
    is_mixed: pet.mixed ? 1 : 0,
    vaccinated_yes: pet.vaccinated ? 1 : 0,
    dewormed_yes: pet.dewormed ? 1 : 0,
    sterilized_yes: pet.sterilized ? 1 : 0,
    health_issue: pet.health >= 2 ? 1 : 0,
    serious_injury: pet.health >= 3 ? 1 : 0,
    fee: pet.fee,
    photo_amt: pet.photoAmt,
    video_amt: pet.videoAmt,
    quantity: 1,
    senior: pet.ageMonths >= 84 ? 1 : 0,
    young: pet.ageMonths <= 4 ? 1 : 0,
    desc_len: desc.length,
    maturity_large: pet.coat
      ? (pet.coat.size === "large" ? 1 : 0)
      : pet.species === "dog" && ["dog_04_labrador", "dog_05_golden_retriever", "dog_09_german_shepherd", "dog_10_husky"].includes(pet.breedId) ? 1 : 0,
    fur_long: pet.coat
      ? (pet.coat.furLength === "long" || pet.coat.furLength === "medium" ? 1 : 0)
      : ["dog_02_poodle", "dog_03_shih_tzu", "dog_08_pomeranian", "cat_02_domestic_long_hair", "cat_04_persian", "cat_07_ragdoll"].includes(pet.breedId) ? 1 : 0,
  };
}

function sigmoid(z: number): number {
  if (z > 20) return 1;
  if (z < -20) return 0;
  return 1 / (1 + Math.exp(-z));
}

export function scoreUrgency(pet: ShelterPet): UrgencyBreakdown {
  const model = weights.urgency_model;
  const features = featureMap(pet);
  let z = model.intercept;
  const contributions: UrgencyBreakdown["contributions"] = [];

  model.features.forEach((name, i) => {
    const raw = features[name] ?? 0;
    const scaled = (raw - model.mean[i]) / (model.scale[i] || 1);
    const contribution = model.coef[i] * scaled;
    z += contribution;
    contributions.push({ feature: name, value: raw, contribution });
  });

  const probability = sigmoid(z);
  const wait = Math.min(pet.daysWaiting / weights.urgency_blend.days_waiting_cap, 1);
  const blended =
    weights.urgency_blend.model_weight * probability +
    weights.urgency_blend.days_waiting_weight * wait;

  contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));

  return { probability, blended, features, contributions };
}

export function urgencyBand(score: number): "high" | "medium" | "low" {
  if (score >= 0.58) return "high";
  if (score >= 0.42) return "medium";
  return "low";
}

export { weights as modelWeights };
