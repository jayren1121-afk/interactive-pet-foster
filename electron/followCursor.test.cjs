const assert = require("assert");
const { resolveRoamArea } = require("./roamArea.cjs");
const {
  FOLLOW_STOP_PX,
  FOLLOW_RESUME_PX,
  CURSOR_POLL_MS,
  CHASE_COOLDOWN_MIN_MS,
  CHASE_COOLDOWN_MAX_MS,
  cursorChaseChance,
  shouldStartCursorChase,
  followCursorStep,
  followTargetPoint,
  pointInRect,
  nextChaseCooldownMs,
} = require("./followCursor.cjs");

assert.ok(CURSOR_POLL_MS >= 100 && CURSOR_POLL_MS <= 200, "cursor poll stays around 5-10 Hz");
assert.ok(FOLLOW_STOP_PX >= 60 && FOLLOW_STOP_PX <= 90);
assert.ok(FOLLOW_RESUME_PX >= FOLLOW_STOP_PX);
assert.ok(cursorChaseChance("playful") > cursorChaseChance("steady"));
assert.ok(cursorChaseChance("steady") > cursorChaseChance("quiet"));
assert.ok(cursorChaseChance("quiet") > cursorChaseChance("shy", false));
assert.ok(cursorChaseChance("shy", true) > cursorChaseChance("shy", false));

const cooldown = nextChaseCooldownMs(() => 0.5);
assert.ok(cooldown >= CHASE_COOLDOWN_MIN_MS && cooldown <= CHASE_COOLDOWN_MAX_MS);

const workArea = { x: 0, y: 0, width: 1920, height: 1080 };
const roam = resolveRoamArea({ preset: "left" }, workArea);
const inside = { x: roam.rect.x + 40, y: roam.rect.y + 40 };
const outside = { x: roam.rect.x + roam.rect.width + 80, y: roam.rect.y + 40 };
assert.strictEqual(pointInRect(inside.x, inside.y, roam.rect), true);
assert.strictEqual(pointInRect(outside.x, outside.y, roam.rect), false);

assert.strictEqual(shouldStartCursorChase({
  cursor: outside,
  previousCursor: { x: outside.x - 20, y: outside.y },
  areaRect: roam.rect,
  personality: "playful",
  random: () => 0,
}), false, "cursor outside the roaming area never triggers a chase");

assert.strictEqual(shouldStartCursorChase({
  cursor: inside,
  previousCursor: { x: inside.x - 20, y: inside.y },
  areaRect: roam.rect,
  personality: "playful",
  busy: true,
  random: () => 0,
}), false, "busy pet does not start a chase");

assert.strictEqual(shouldStartCursorChase({
  cursor: inside,
  previousCursor: { x: inside.x - 20, y: inside.y },
  areaRect: roam.rect,
  personality: "playful",
  now: 1000,
  nextAllowedAt: 5000,
  random: () => 0,
}), false, "cooldown blocks another chase");

assert.strictEqual(shouldStartCursorChase({
  cursor: inside,
  previousCursor: { x: inside.x - 20, y: inside.y },
  areaRect: roam.rect,
  personality: "playful",
  random: () => 0,
}), true);

const target = followTargetPoint(outside, roam.rect);
assert.ok(pointInRect(target.x, target.y, roam.rect), "outside cursor maps to the nearest in-area point");

let winX = roam.limits.minX;
let winY = roam.limits.maxY;
let holding = false;
for (let i = 0; i < 240; i += 1) {
  const stepped = followCursorStep({
    winX,
    winY,
    cursor: outside,
    areaRect: roam.rect,
    limits: roam.limits,
    personality: "playful",
    dt: 0.125,
    holding,
  });
  assert.ok(stepped.x >= roam.limits.minX && stepped.x <= roam.limits.maxX);
  assert.ok(stepped.y >= roam.limits.minY && stepped.y <= roam.limits.maxY);
  winX = stepped.x;
  winY = stepped.y;
  holding = stepped.holding;
  if (holding) break;
}
assert.ok(holding, "pet stops near the in-area cursor target");

console.log("cursor chase chance, area, and clamp checks passed");
