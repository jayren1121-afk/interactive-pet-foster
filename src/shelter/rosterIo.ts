import { BREEDS } from "../data/breeds";
import type { ShelterPet } from "../types";

const BREED_IDS = new Set(BREEDS.map((breed) => breed.id));

export function downloadRoster(pets: ShelterPet[]): void {
  const blob = new Blob([JSON.stringify({ version: 1, pets }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "shelter-roster.json";
  link.click();
  URL.revokeObjectURL(url);
}

export function parseRosterJson(text: string): ShelterPet[] {
  const parsed = JSON.parse(text) as { pets?: unknown } | unknown[];
  const list = Array.isArray(parsed) ? parsed : parsed.pets;
  if (!Array.isArray(list)) throw new Error("Roster file must contain a pets list.");
  return list.map(normalizeImportedPet).filter((pet): pet is ShelterPet => Boolean(pet));
}

function normalizeImportedPet(value: unknown): ShelterPet | null {
  if (!value || typeof value !== "object") return null;
  const pet = value as Partial<ShelterPet>;
  if (!pet.id || !pet.name || (pet.species !== "dog" && pet.species !== "cat")) return null;
  if (!pet.breedId || !BREED_IDS.has(pet.breedId)) return null;
  if (!pet.traits) return null;
  return {
    id: String(pet.id),
    name: String(pet.name).trim(),
    species: pet.species,
    breedId: pet.breedId,
    breedEn: pet.breedEn ?? pet.breedId,
    ageMonths: Number(pet.ageMonths) || 24,
    gender: pet.gender === "male" ? "male" : "female",
    city: pet.city ?? "",
    shelter: pet.shelter ?? "Shelter Back Office",
    vaccinated: pet.vaccinated ?? true,
    dewormed: pet.dewormed ?? true,
    sterilized: pet.sterilized ?? false,
    health: pet.health === 2 || pet.health === 3 ? pet.health : 1,
    fee: Number(pet.fee) || 0,
    photoAmt: Number(pet.photoAmt) || 0,
    videoAmt: Number(pet.videoAmt) || 0,
    daysWaiting: Number(pet.daysWaiting) || 1,
    mixed: Boolean(pet.mixed),
    storyEn: pet.storyEn ?? "",
    traits: pet.traits,
    custom: true,
    coat: pet.coat,
  };
}

export function mergeCustomPets(current: ShelterPet[], incoming: ShelterPet[]): ShelterPet[] {
  const byId = new Map(current.map((pet) => [pet.id, pet]));
  for (const pet of incoming) byId.set(pet.id, { ...pet, custom: true });
  return [...byId.values()];
}
