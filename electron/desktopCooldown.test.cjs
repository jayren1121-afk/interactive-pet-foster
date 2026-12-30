const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  COOLDOWN_MS,
  startCooldown,
  readCooldown,
  remainingMs,
  formatRemain,
  canSummon,
} = require("./desktopCooldown.cjs");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pet-cooldown-"));
const now = 1_700_000_000_000;

assert.strictEqual(canSummon(dir, now), true);
assert.strictEqual(readCooldown(dir, now), null);

const started = startCooldown(dir, "kopi", now);
assert.strictEqual(started.until, now + COOLDOWN_MS);
assert.strictEqual(COOLDOWN_MS, 72 * 60 * 60 * 1000);
assert.strictEqual(canSummon(dir, now + 1000), false);
assert.ok(remainingMs(readCooldown(dir, now + 1000), now + 1000) > 71 * 60 * 60 * 1000);

const remain = formatRemain(remainingMs(readCooldown(dir, now), now));
assert.strictEqual(remain.days, 3);
assert.strictEqual(remain.hours, 0);

assert.strictEqual(canSummon(dir, now + COOLDOWN_MS + 1), true);
assert.strictEqual(readCooldown(dir, now + COOLDOWN_MS + 1), null);

console.log("desktop leave cooldown checks passed");
