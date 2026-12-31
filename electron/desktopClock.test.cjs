const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  freshClock,
  migrateClockFromSessions,
  clockAtMilestone,
  extendClock,
  applySimulateDay5Clock,
  markClockPendingReset,
  resetClockAfterRest,
  addClockInteraction,
  writeClockFile,
  readClockFile,
  ensureClockFile,
} = require("./desktopClock.cjs");

const now = 1_700_000_000_000;
const sessions = [
  { petId: "kopi", day: 3, maxDays: 5, pets: 4, feeds: 1, plays: 2, startedAt: now - 1000 },
  { petId: "mochi", day: 1, maxDays: 5, pets: 1, feeds: 0, plays: 0, startedAt: now },
];

const migrated = migrateClockFromSessions(sessions, now);
assert.strictEqual(migrated.day, 3, "migration keeps the furthest desktop day");
assert.strictEqual(migrated.maxDays, 5);
assert.strictEqual(migrated.pets, 5);
assert.strictEqual(migrated.plays, 2);
assert.strictEqual(clockAtMilestone(migrated), false);

const switched = migrated;
assert.strictEqual(switched.day, 3, "switching pets does not refresh the shared day");

const day5 = applySimulateDay5Clock({ ...switched, day: 3 }, true);
assert.strictEqual(day5.day, 5);
assert.strictEqual(clockAtMilestone(day5), true);

const extended = extendClock(day5);
assert.strictEqual(extended.day, 6);
assert.strictEqual(extended.maxDays, 10);
assert.strictEqual(extended.cansGifted, 1);
assert.strictEqual(clockAtMilestone(extended), false);

const later = applySimulateDay5Clock(extended, true);
assert.strictEqual(later.day, 10);
assert.strictEqual(clockAtMilestone(later), true);

const pending = markClockPendingReset(day5);
assert.strictEqual(pending.pendingReset, true);
assert.strictEqual(clockAtMilestone(pending), false);
assert.deepStrictEqual(resetClockAfterRest(pending, true, now + 10), pending);
const restarted = resetClockAfterRest(pending, false, now + 20);
assert.strictEqual(restarted.day, 1);
assert.strictEqual(restarted.maxDays, 5);
assert.strictEqual(restarted.pendingReset, false);

const interacted = addClockInteraction(freshClock(now), "ball");
assert.strictEqual(interacted.plays, 1);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pet-clock-"));
assert.strictEqual(readClockFile(dir), null);
const saved = writeClockFile(dir, migrated);
assert.strictEqual(readClockFile(dir).day, 3);
assert.strictEqual(saved.day, 3);
const ensured = ensureClockFile(dir, [{ petId: "mochi", day: 1, maxDays: 5 }]);
assert.strictEqual(ensured.day, 3, "restart keeps the persisted shared clock");

const freshDir = fs.mkdtempSync(path.join(os.tmpdir(), "pet-clock-new-"));
const created = ensureClockFile(freshDir, sessions, now);
assert.strictEqual(created.day, 3);

console.log("shared desktop foster clock checks passed");
