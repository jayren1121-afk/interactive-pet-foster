const WIN_W = 380;
const WIN_H = 460;
const MARGIN = 12;
const PET_SPRITE_SIZE = 108;
const PET_BOTTOM_INSET = 36;
const PET_ANCHOR_X = WIN_W / 2;
const PET_ANCHOR_Y = WIN_H - PET_BOTTOM_INSET - PET_SPRITE_SIZE / 2;
const CATCH_RADIUS_PX = 14;
const CHASE_TIMEOUT_MS = 6000;

function workAreaLimits(workArea, winW = WIN_W, winH = WIN_H) {
  const minX = workArea.x + MARGIN;
  const maxX = Math.max(minX, workArea.x + workArea.width - winW - MARGIN);
  const minY = workArea.y + MARGIN;
  const maxY = Math.max(minY, workArea.y + workArea.height - winH);
  return { minX, maxX, minY, maxY };
}

function clampPetPosition(x, y, workArea, winW = WIN_W, winH = WIN_H) {
  const limits = workAreaLimits(workArea, winW, winH);
  const clampedX = Math.round(Math.max(limits.minX, Math.min(limits.maxX, Number(x) || 0)));
  const clampedY = Math.round(Math.max(limits.minY, Math.min(limits.maxY, Number(y) || 0)));
  return {
    x: clampedX,
    y: clampedY,
    width: winW,
    height: winH,
    hitLeft: clampedX <= limits.minX,
    hitRight: clampedX >= limits.maxX,
    hitTop: clampedY <= limits.minY,
    hitBottom: clampedY >= limits.maxY,
    ...limits,
  };
}

function bounceFacing(facing, hitLeft, hitRight) {
  if (hitLeft && hitRight) return facing === -1 ? 1 : -1;
  if (hitLeft) return 1;
  if (hitRight) return -1;
  return facing === -1 ? -1 : 1;
}

function stepPetWalk(x, y, facing, dx, workArea, winW = WIN_W, winH = WIN_H) {
  const next = clampPetPosition(x + dx, y, workArea, winW, winH);
  return {
    ...next,
    facing: bounceFacing(facing, next.hitLeft, next.hitRight),
  };
}

function bottomCenterPosition(workArea, winW = WIN_W, winH = WIN_H) {
  return clampPetPosition(
    workArea.x + Math.round((workArea.width - winW) / 2),
    workArea.y + workArea.height - winH,
    workArea,
    winW,
    winH,
  );
}

function clampScreenTarget(screenX, screenY, workArea) {
  const minX = workArea.x;
  const maxX = workArea.x + workArea.width;
  const minY = workArea.y;
  const maxY = workArea.y + workArea.height;
  return {
    x: Math.round(Math.max(minX, Math.min(maxX, Number(screenX) || 0))),
    y: Math.round(Math.max(minY, Math.min(maxY, Number(screenY) || 0))),
  };
}

function petSpriteCenter(winX, winY) {
  return {
    x: Math.round(Number(winX) + PET_ANCHOR_X),
    y: Math.round(Number(winY) + PET_ANCHOR_Y),
  };
}

function petWindowTargetForScreenPoint(screenX, screenY, workArea, winW = WIN_W, winH = WIN_H) {
  const target = clampScreenTarget(screenX, screenY, workArea);
  const windowPos = clampPetPosition(target.x - PET_ANCHOR_X, target.y - PET_ANCHOR_Y, workArea, winW, winH);
  const sprite = petSpriteCenter(windowPos.x, windowPos.y);
  const distance = Math.hypot(sprite.x - target.x, sprite.y - target.y);
  return {
    targetX: target.x,
    targetY: target.y,
    x: windowPos.x,
    y: windowPos.y,
    width: windowPos.width,
    height: windowPos.height,
    spriteX: sprite.x,
    spriteY: sprite.y,
    distance,
    reachable: distance <= CATCH_RADIUS_PX,
    hitLeft: windowPos.hitLeft,
    hitRight: windowPos.hitRight,
    hitTop: windowPos.hitTop,
    hitBottom: windowPos.hitBottom,
  };
}

function desktopChaseSpeed(personality, warmed) {
  if (personality === "playful") return 700;
  if (personality === "quiet") return 400;
  if (personality === "shy") return warmed ? 520 : 460;
  if (personality === "cuddly" || personality === "gentle") return 440;
  return 480;
}

function desktopRoamSpeed(personality, warmed) {
  if (personality === "playful") return 240;
  if (personality === "quiet") return 110;
  if (personality === "shy") return warmed ? 170 : 120;
  if (personality === "cuddly" || personality === "gentle") return 150;
  return 165;
}

function pickDesktopRoamTarget(x, y, workArea, winW = WIN_W, winH = WIN_H, random = Math.random) {
  const limits = workAreaLimits(workArea, winW, winH);
  const spanX = Math.max(1, limits.maxX - limits.minX);
  const spanY = Math.max(1, limits.maxY - limits.minY);
  const minDist = Math.max(96, Math.hypot(spanX, spanY) * 0.36);
  for (let i = 0; i < 14; i += 1) {
    const tx = Math.round(limits.minX + random() * spanX);
    const ty = Math.round(limits.minY + random() * spanY);
    if (Math.hypot(tx - x, ty - y) >= minDist) return { x: tx, y: ty };
  }
  return {
    x: x < (limits.minX + limits.maxX) / 2 ? limits.maxX : limits.minX,
    y: y < (limits.minY + limits.maxY) / 2 ? limits.maxY : limits.minY,
  };
}

function stepPetToward(x, y, targetX, targetY, stepPx, workArea, winW = WIN_W, winH = WIN_H) {
  const dx = Number(targetX) - Number(x);
  const dy = Number(targetY) - Number(y);
  const dist = Math.hypot(dx, dy);
  const facing = dx < 0 ? -1 : 1;
  if (dist <= Math.max(Number(stepPx) || 0, 1.5)) {
    const arrived = clampPetPosition(targetX, targetY, workArea, winW, winH);
    return { ...arrived, arrived: true, facing };
  }
  const next = clampPetPosition(
    Number(x) + (dx / dist) * stepPx,
    Number(y) + (dy / dist) * stepPx,
    workArea,
    winW,
    winH,
  );
  return { ...next, arrived: false, facing };
}

module.exports = {
  WIN_W,
  WIN_H,
  MARGIN,
  PET_SPRITE_SIZE,
  PET_ANCHOR_X,
  PET_ANCHOR_Y,
  CATCH_RADIUS_PX,
  CHASE_TIMEOUT_MS,
  workAreaLimits,
  clampPetPosition,
  bounceFacing,
  stepPetWalk,
  bottomCenterPosition,
  clampScreenTarget,
  petSpriteCenter,
  petWindowTargetForScreenPoint,
  desktopChaseSpeed,
  desktopRoamSpeed,
  pickDesktopRoamTarget,
  stepPetToward,
};
