const { PET_ANCHOR_X, PET_ANCHOR_Y, desktopChaseSpeed, desktopRoamSpeed } = require("./petBounds.cjs");
const { clampPointToRect, clampWindowToLimits } = require("./roamArea.cjs");

const FOLLOW_STOP_PX = 75;
const FOLLOW_RESUME_PX = 90;
const CURSOR_POLL_MS = 125;
const CURSOR_MOVE_PX = 6;
const CHASE_BURST_MS = 3800;
const CHASE_COOLDOWN_MIN_MS = 20000;
const CHASE_COOLDOWN_MAX_MS = 40000;

function spriteCenter(winX, winY) {
  return { x: winX + PET_ANCHOR_X, y: winY + PET_ANCHOR_Y };
}

function pointInRect(x, y, rect) {
  if (!rect) return false;
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function cursorChaseChance(personality, warmed = false) {
  if (personality === "playful") return 0.34;
  if (personality === "cuddly" || personality === "gentle") return 0.16;
  if (personality === "steady") return 0.12;
  if (personality === "quiet") return 0.05;
  if (personality === "shy") return warmed ? 0.07 : 0.03;
  return 0.1;
}

function nextChaseCooldownMs(random = Math.random) {
  return Math.round(CHASE_COOLDOWN_MIN_MS + random() * (CHASE_COOLDOWN_MAX_MS - CHASE_COOLDOWN_MIN_MS));
}

function cursorMoved(prev, next, minPx = CURSOR_MOVE_PX) {
  if (!prev || !next) return false;
  return Math.hypot(next.x - prev.x, next.y - prev.y) >= minPx;
}

function shouldStartCursorChase({
  cursor,
  previousCursor,
  areaRect,
  personality = "steady",
  warmed = false,
  now = Date.now(),
  nextAllowedAt = 0,
  busy = false,
  random = Math.random,
}) {
  if (busy) return false;
  if (now < nextAllowedAt) return false;
  if (!pointInRect(cursor.x, cursor.y, areaRect)) return false;
  if (!cursorMoved(previousCursor, cursor)) return false;
  return random() < cursorChaseChance(personality, warmed);
}

function followTargetPoint(cursor, areaRect) {
  return clampPointToRect(cursor.x, cursor.y, areaRect);
}

function followDistance(winX, winY, cursor, areaRect) {
  const sprite = spriteCenter(winX, winY);
  const target = followTargetPoint(cursor, areaRect);
  return Math.hypot(sprite.x - target.x, sprite.y - target.y);
}

function shouldResumeFollow(distance, holding) {
  if (holding) return distance > FOLLOW_RESUME_PX;
  return distance > FOLLOW_STOP_PX;
}

function followCursorStep({
  winX,
  winY,
  cursor,
  areaRect,
  limits,
  personality = "steady",
  warmed = false,
  dt = 0.125,
  holding = false,
}) {
  const targetPoint = followTargetPoint(cursor, areaRect);
  const sprite = spriteCenter(winX, winY);
  const dest = clampWindowToLimits(targetPoint.x - PET_ANCHOR_X, targetPoint.y - PET_ANCHOR_Y, limits);
  const destSprite = spriteCenter(dest.x, dest.y);
  const distance = Math.hypot(sprite.x - destSprite.x, sprite.y - destSprite.y);
  const resume = shouldResumeFollow(distance, holding);
  if (!resume) {
    const parked = clampWindowToLimits(winX, winY, limits);
    return {
      ...parked,
      facing: sprite.x <= destSprite.x ? 1 : -1,
      state: distance <= FOLLOW_STOP_PX ? "happy" : "sit",
      holding: true,
      distance,
      arrived: true,
    };
  }
  const dx = dest.x - winX;
  const dy = dest.y - winY;
  const dist = Math.hypot(dx, dy);
  const speed = Math.max(desktopRoamSpeed(personality, warmed), desktopChaseSpeed(personality, warmed) * 0.42);
  const stepPx = Math.max(1, speed * dt);
  const facing = dx < 0 ? -1 : 1;
  if (dist <= stepPx) {
    return {
      ...dest,
      facing,
      state: "walk",
      holding: false,
      distance,
      arrived: false,
    };
  }
  const next = clampWindowToLimits(
    winX + (dx / dist) * stepPx,
    winY + (dy / dist) * stepPx,
    limits,
  );
  return {
    ...next,
    facing,
    state: "walk",
    holding: false,
    distance,
    arrived: false,
  };
}

module.exports = {
  FOLLOW_STOP_PX,
  FOLLOW_RESUME_PX,
  CURSOR_POLL_MS,
  CURSOR_MOVE_PX,
  CHASE_BURST_MS,
  CHASE_COOLDOWN_MIN_MS,
  CHASE_COOLDOWN_MAX_MS,
  spriteCenter,
  pointInRect,
  cursorChaseChance,
  nextChaseCooldownMs,
  cursorMoved,
  shouldStartCursorChase,
  followTargetPoint,
  followDistance,
  shouldResumeFollow,
  followCursorStep,
};
