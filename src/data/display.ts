import type { ShelterPet } from "../types";
import { breedById, breedLabel } from "./breeds";

export function petName(pet: ShelterPet): string {
  return pet.name;
}

export function petCity(pet: ShelterPet): string {
  return pet.city;
}

export function petShelter(pet: ShelterPet): string {
  return pet.shelter;
}

export function petStory(pet: ShelterPet): string {
  return pet.storyEn;
}

export function petBreed(pet: ShelterPet): string {
  try {
    return breedLabel(breedById(pet.breedId));
  } catch {
    return pet.breedEn;
  }
}
