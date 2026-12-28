const assert = require("assert");
const {
  WIN_W,
  WIN_H,
  PET_ANCHOR_X,
  PET_ANCHOR_Y,
  CATCH_RADIUS_PX,
  workAreaLimits,
  clampPetPosition,
  stepPetWalk,
  bottomCenterPosition,
  clampScreenTarget,
  petSpriteCenter,
  petWindowTargetForScreenPoint,
  desktopChaseSpeed,
  desktopRoamSpeed,
  pickDesktopRoamTarget,
  stepPetToward,
} = require("./petBounds.cjs");

function assertInside(pos, workArea) {
  const limits = workAreaLimits(workArea);
  assert.ok(pos.x >= limits.minX, `x ${pos.x} < minX ${limits.minX}`);
  assert.ok(pos.x <= limits.maxX, `x ${pos.x} > maxX ${limits.maxX}`);
  assert.ok(pos.y >= limits.minY, `y ${pos.y} < minY ${limits.minY}`);
  assert.ok(pos.y <= limits.maxY, `y ${pos.y} > maxY ${limits.maxY}`);
  assert.strictEqual(pos.width, WIN_W);
  assert.strictEqual(pos.height, WIN_H);
}

function walkUntilEdge(workArea, facing, steps = 4000) {
  let x = workArea.x + Math.round(workArea.width / 2);
  let y = workArea.y + workArea.height - WIN_H;
  let dir = facing;
  for (let i = 0; i < steps; i += 1) {
    const stepped = stepPetWalk(x, y, dir, dir * 7, workArea);
    assertInside(stepped, workArea);
    if (stepped.hitLeft) assert.strictEqual(stepped.facing, 1);
    if (stepped.hitRight) assert.strictEqual(stepped.facing, -1);
    x = stepped.x;
    y = stepped.y;
    dir = stepped.facing;
  }
  return { x, y, dir };
}

const displays = [
  { name: "1920x1080", workArea: { x: 0, y: 0, width: 1920, height: 1080 } },
  { name: "1280x800", workArea: { x: 0, y: 0, width: 1280, height: 800 } },
  { name: "150dpi-1280x720", workArea: { x: 0, y: 0, width: 1280, height: 720 } },
  { name: "offset-secondary", workArea: { x: 1920, y: 40, width: 1280, height: 720 } },
];

for (const display of displays) {
  const { workArea } = display;
  const limits = workAreaLimits(workArea);

  const tooFarLeft = clampPetPosition(workArea.x - 400, workArea.y - 80, workArea);
  assertInside(tooFarLeft, workArea);
  assert.strictEqual(tooFarLeft.x, limits.minX);
  assert.strictEqual(tooFarLeft.hitLeft, true);

  const tooFarRight = clampPetPosition(workArea.x + workArea.width + 400, workArea.y + workArea.height + 80, workArea);
  assertInside(tooFarRight, workArea);
  assert.strictEqual(tooFarRight.x, limits.maxX);
  assert.strictEqual(tooFarRight.hitRight, true);

  const leftHit = stepPetWalk(limits.minX + 3, limits.maxY, -1, -20, workArea);
  assertInside(leftHit, workArea);
  assert.strictEqual(leftHit.x, limits.minX);
  assert.strictEqual(leftHit.facing, 1);

  const rightHit = stepPetWalk(limits.maxX - 3, limits.maxY, 1, 20, workArea);
  assertInside(rightHit, workArea);
  assert.strictEqual(rightHit.x, limits.maxX);
  assert.strictEqual(rightHit.facing, -1);

  walkUntilEdge(workArea, -1);
  walkUntilEdge(workArea, 1);

  const spawned = bottomCenterPosition(workArea);
  assertInside(spawned, workArea);
  assert.strictEqual(spawned.y, limits.maxY);
}

function assertTargetWindow(screenX, screenY, workArea) {
  const placed = petWindowTargetForScreenPoint(screenX, screenY, workArea);
  const limits = workAreaLimits(workArea);
  assert.ok(placed.x >= limits.minX, `target window x ${placed.x} < minX ${limits.minX}`);
  assert.ok(placed.x <= limits.maxX, `target window x ${placed.x} > maxX ${limits.maxX}`);
  assert.ok(placed.y >= limits.minY, `target window y ${placed.y} < minY ${limits.minY}`);
  assert.ok(placed.y <= limits.maxY, `target window y ${placed.y} > maxY ${limits.maxY}`);
  assert.strictEqual(placed.width, WIN_W);
  assert.strictEqual(placed.height, WIN_H);
  assert.ok(placed.targetX >= workArea.x && placed.targetX <= workArea.x + workArea.width);
  assert.ok(placed.targetY >= workArea.y && placed.targetY <= workArea.y + workArea.height);
  const sprite = petSpriteCenter(placed.x, placed.y);
  assert.strictEqual(sprite.x, placed.spriteX);
  assert.strictEqual(sprite.y, placed.spriteY);
  return placed;
}

const targetDisplays = [
  { name: "1920x1080", workArea: { x: 0, y: 0, width: 1920, height: 1080 } },
  { name: "150dpi-1280x720", workArea: { x: 0, y: 0, width: 1280, height: 720 } },
  { name: "125dpi-1536x864", workArea: { x: 0, y: 0, width: 1536, height: 864 } },
  { name: "offset-secondary", workArea: { x: 1920, y: 40, width: 1280, height: 720 } },
];

for (const display of targetDisplays) {
  const { workArea } = display;
  const clicks = [
    { name: "top-left", x: workArea.x - 40, y: workArea.y - 30 },
    { name: "bottom-right", x: workArea.x + workArea.width + 50, y: workArea.y + workArea.height + 40 },
    { name: "center", x: workArea.x + Math.round(workArea.width / 2), y: workArea.y + Math.round(workArea.height / 2) },
  ];
  for (const click of clicks) {
    const placed = assertTargetWindow(click.x, click.y, workArea);
    const clampedClick = clampScreenTarget(click.x, click.y, workArea);
    assert.strictEqual(placed.targetX, clampedClick.x);
    assert.strictEqual(placed.targetY, clampedClick.y);
    const desiredX = placed.targetX - PET_ANCHOR_X;
    const desiredY = placed.targetY - PET_ANCHOR_Y;
    const expected = clampPetPosition(desiredX, desiredY, workArea);
    assert.strictEqual(placed.x, expected.x, `${display.name} ${click.name} window x`);
    assert.strictEqual(placed.y, expected.y, `${display.name} ${click.name} window y`);
  }

  const center = petWindowTargetForScreenPoint(
    workArea.x + Math.round(workArea.width / 2),
    workArea.y + Math.round(workArea.height * 0.72),
    workArea,
  );
  assert.ok(center.reachable, `${display.name} lower-center click should be reachable`);
  assert.ok(center.distance <= CATCH_RADIUS_PX);

  const top = petWindowTargetForScreenPoint(workArea.x + 8, workArea.y + 8, workArea);
  assert.ok(top.y === workAreaLimits(workArea).minY, `${display.name} top click clamps the pet window`);
  assert.ok(top.distance >= center.distance);
}

assert.ok(desktopChaseSpeed("playful", true) > desktopChaseSpeed("quiet", true));
assert.ok(desktopChaseSpeed("shy", true) > desktopChaseSpeed("quiet", true));
assert.ok(desktopRoamSpeed("playful", true) > desktopRoamSpeed("quiet", true));

for (const display of displays) {
  const { workArea } = display;
  const limits = workAreaLimits(workArea);
  const startX = Math.round((limits.minX + limits.maxX) / 2);
  const startY = limits.maxY;
  let seed = 0.17;
  const random = () => {
    seed = (seed * 7.13) % 1;
    return seed;
  };
  const seen = { left: false, right: false, top: false, bottom: false };
  for (let i = 0; i < 24; i += 1) {
    const target = pickDesktopRoamTarget(startX, startY, workArea, WIN_W, WIN_H, random);
    assert.ok(target.x >= limits.minX && target.x <= limits.maxX, `${display.name} roam target x`);
    assert.ok(target.y >= limits.minY && target.y <= limits.maxY, `${display.name} roam target y`);
    if (target.x <= limits.minX + (limits.maxX - limits.minX) * 0.2) seen.left = true;
    if (target.x >= limits.minX + (limits.maxX - limits.minX) * 0.8) seen.right = true;
    if (target.y <= limits.minY + (limits.maxY - limits.minY) * 0.2) seen.top = true;
    if (target.y >= limits.minY + (limits.maxY - limits.minY) * 0.8) seen.bottom = true;
  }
  assert.ok(seen.left && seen.right && seen.top && seen.bottom, `${display.name} roam targets span the workArea`);

  const far = { x: limits.minX, y: limits.minY };
  let x = limits.maxX;
  let y = limits.maxY;
  for (let i = 0; i < 800; i += 1) {
    const stepped = stepPetToward(x, y, far.x, far.y, 18, workArea);
    assertInside(stepped, workArea);
    x = stepped.x;
    y = stepped.y;
    if (stepped.arrived) break;
  }
  assert.strictEqual(x, limits.minX, `${display.name} roam reaches left edge`);
  assert.strictEqual(y, limits.minY, `${display.name} roam reaches top edge`);
}

console.log("pet bounds clamp and bounce checks passed");
console.log("desktop target coordinate conversion and clamp checks passed");
