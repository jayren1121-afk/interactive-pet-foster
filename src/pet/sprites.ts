import type { Pose } from "../types";

export function spriteUrl(breedId: string, pose: Pose): string {
  return `${import.meta.env.BASE_URL}sprites/${breedId}/${pose}.png`;
}

export const POSES: Pose[] = ["sit", "walk", "happy", "sleep"];
