import type { PetState, ShelterPet } from "../types";

export const WALK_ZONE = { minX: 10, maxX: 88, minY: 6, maxY: 22 };
export const WALK_SPEED = 11;

export type WanderAction = "walk" | "sit" | "happy" | "sleep";

export interface WanderPose {
  state: PetState;
  facing: 1 | -1;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  nextAt: number;
  dragging: boolean;
}

export function nextWanderDelay(): number {
  return 2200 + Math.random() * 3300;
}

export function pickWanderAction(pet: ShelterPet): WanderAction {
  const energy = pet.traits.energy;
  const calm = pet.traits.calm;
  const affection = pet.traits.affection;
  const weights: Record<WanderAction, number> = {
    walk: 0.45 + (energy - 0.5) * 0.12,
    sit: 0.22 + (calm - 0.5) * 0.08,
    happy: 0.15 + (affection - 0.5) * 0.08,
    sleep: 0.18 + (0.5 - energy) * 0.08,
  };
  const entries = Object.entries(weights) as Array<[WanderAction, number]>;
  const total = entries.reduce((sum, [, weight]) => sum + Math.max(0.04, weight), 0);
  let roll = Math.random() * total;
  for (const [action, weight] of entries) {
    roll -= Math.max(0.04, weight);
    if (roll <= 0) return action;
  }
  return "sit";
}

export function pickWalkTarget(x: number, y: number): { x: number; y: number } {
  for (let i = 0; i < 8; i += 1) {
    const next = {
      x: WALK_ZONE.minX + Math.random() * (WALK_ZONE.maxX - WALK_ZONE.minX),
      y: WALK_ZONE.minY + Math.random() * (WALK_ZONE.maxY - WALK_ZONE.minY),
    };
    if (Math.hypot(next.x - x, next.y - y) >= 12) return next;
  }
  return {
    x: x < 50 ? WALK_ZONE.maxX - 4 : WALK_ZONE.minX + 4,
    y: WALK_ZONE.minY + Math.random() * (WALK_ZONE.maxY - WALK_ZONE.minY),
  };
}

export function startWander(x: number, y: number, delayMs = Math.random() * 1800): WanderPose {
  return {
    state: "sit",
    facing: Math.random() < 0.5 ? 1 : -1,
    x,
    y,
    targetX: x,
    targetY: y,
    nextAt: Date.now() + delayMs,
    dragging: false,
  };
}

export function decideWander(pose: WanderPose, pet: ShelterPet, now = Date.now()): WanderPose {
  if (pose.dragging || now < pose.nextAt) return pose;
  const action = pickWanderAction(pet);
  const next: WanderPose = {
    ...pose,
    state: action,
    nextAt: now + nextWanderDelay(),
  };
  if (action === "walk") {
    const target = pickWalkTarget(pose.x, pose.y);
    next.targetX = target.x;
    next.targetY = target.y;
    next.facing = target.x >= pose.x ? 1 : -1;
  } else {
    next.targetX = pose.x;
    next.targetY = pose.y;
  }
  return next;
}

export function stepWander(pose: WanderPose, dt: number): WanderPose {
  if (pose.dragging || pose.state !== "walk") return pose;
  const dx = pose.targetX - pose.x;
  const dy = pose.targetY - pose.y;
  const dist = Math.hypot(dx, dy);
  const step = WALK_SPEED * dt;
  if (dist <= step || dist < 0.35) {
    return { ...pose, x: pose.targetX, y: pose.targetY, state: "sit" };
  }
  return {
    ...pose,
    x: pose.x + (dx / dist) * step,
    y: pose.y + (dy / dist) * step,
    facing: dx >= 0 ? 1 : -1,
  };
}

export function pauseWander(pose: WanderPose): WanderPose {
  return { ...pose, dragging: true, state: pose.state === "walk" ? "sit" : pose.state };
}

export function resumeWander(pose: WanderPose, x: number, y: number): WanderPose {
  return {
    ...pose,
    dragging: false,
    x,
    y,
    targetX: x,
    targetY: y,
    nextAt: Date.now() + nextWanderDelay(),
  };
}
