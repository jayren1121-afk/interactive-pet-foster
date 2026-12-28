const assert = require("assert");
const {
  WIN_W,
  WIN_H,
  workAreaLimits,
  clampPetPosition,
  stepPetWalk,
  bottomCenterPosition,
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

console.log("pet bounds clamp and bounce checks passed");
