const assert = require("assert");
const { WIN_W, WIN_H } = require("./petBounds.cjs");
const {
  MIN_CUSTOM_W,
  MIN_CUSTOM_H,
  resolveRoamArea,
  clampWindowToLimits,
  customRectFromDrag,
  presetRect,
} = require("./roamArea.cjs");

const displays = [
  { name: "1920x1080", workArea: { x: 0, y: 0, width: 1920, height: 1080 } },
  { name: "150dpi-1280x720", workArea: { x: 0, y: 0, width: 1280, height: 720 } },
  { name: "offset-secondary", workArea: { x: 1920, y: 40, width: 1280, height: 720 } },
];

for (const display of displays) {
  const { workArea } = display;
  const full = resolveRoamArea({ preset: "full" }, workArea);
  assert.strictEqual(full.fallback, false, `${display.name} full screen stays valid`);
  const clamped = clampWindowToLimits(workArea.x - 400, workArea.y - 80, full.limits);
  assert.ok(clamped.x >= full.limits.minX && clamped.x <= full.limits.maxX);
  assert.ok(clamped.y >= full.limits.minY && clamped.y <= full.limits.maxY);

  for (const preset of ["bottom", "left", "right"]) {
    const resolved = resolveRoamArea({ preset }, workArea);
    assert.strictEqual(resolved.preset, preset, `${display.name} ${preset} remains selected`);
    const inside = clampWindowToLimits(workArea.x + 20, workArea.y + 20, resolved.limits);
    assert.ok(inside.x >= resolved.limits.minX && inside.x <= resolved.limits.maxX, `${display.name} ${preset} x`);
    assert.ok(inside.y >= resolved.limits.minY && inside.y <= resolved.limits.maxY, `${display.name} ${preset} y`);
    const far = clampWindowToLimits(workArea.x + workArea.width + 200, workArea.y + workArea.height + 200, resolved.limits);
    assert.strictEqual(far.x, resolved.limits.maxX);
    assert.strictEqual(far.y, resolved.limits.maxY);
  }

  const bottom = presetRect("bottom", workArea);
  assert.ok(bottom.height >= Math.min(workArea.height, WIN_H), `${display.name} bottom strip fits the pet window`);
}

const workArea = { x: 0, y: 0, width: 1920, height: 1080 };
const tooSmall = resolveRoamArea({
  preset: "custom",
  custom: { x: 40, y: 40, width: 80, height: 80 },
}, workArea);
assert.strictEqual(tooSmall.preset, "full");
assert.strictEqual(tooSmall.fallback, true);

const offscreen = resolveRoamArea({
  preset: "custom",
  custom: { x: 8000, y: 8000, width: 600, height: 600 },
}, workArea);
assert.strictEqual(offscreen.preset, "full");
assert.strictEqual(offscreen.fallback, true);

const drawn = customRectFromDrag({ x: 100, y: 120 }, { x: 100 + MIN_CUSTOM_W + 20, y: 120 + MIN_CUSTOM_H + 20 }, workArea);
assert.ok(drawn);
assert.ok(drawn.width >= MIN_CUSTOM_W);
assert.ok(drawn.height >= MIN_CUSTOM_H);

const tiny = customRectFromDrag({ x: 100, y: 120 }, { x: 140, y: 150 }, workArea);
assert.strictEqual(tiny, null);

const custom = resolveRoamArea({ preset: "custom", custom: drawn }, workArea);
assert.strictEqual(custom.preset, "custom");
const outside = clampWindowToLimits(0, 0, custom.limits);
assert.ok(outside.x >= custom.limits.minX);
assert.ok(outside.y >= custom.limits.minY);
assert.ok(outside.x + WIN_W <= drawn.x + drawn.width + 1);
assert.ok(outside.y + WIN_H <= drawn.y + drawn.height + 1);

console.log("roaming area clamp checks passed");
