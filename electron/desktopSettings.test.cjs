const assert = require("assert");
const { sanitize, DEFAULTS } = require("./desktopSettings.cjs");

assert.strictEqual(DEFAULTS.helperTrashDrop, true);
assert.strictEqual(DEFAULTS.helperRecycleReact, true);
assert.strictEqual(DEFAULTS.helperDownloadParcel, true);

const fresh = sanitize({});
assert.strictEqual(fresh.helperTrashDrop, true);
assert.strictEqual(fresh.helperRecycleReact, true);
assert.strictEqual(fresh.helperDownloadParcel, true);
assert.strictEqual(fresh.trashDropConfirmed, false);

const custom = sanitize({
  roamPreset: "left",
  helperTrashDrop: false,
  helperRecycleReact: false,
  helperDownloadParcel: true,
  trashDropConfirmed: true,
});
assert.strictEqual(custom.roamPreset, "left");
assert.strictEqual(custom.helperTrashDrop, false);
assert.strictEqual(custom.helperRecycleReact, false);
assert.strictEqual(custom.helperDownloadParcel, true);
assert.strictEqual(custom.trashDropConfirmed, true);

console.log("desktop helper settings checks passed");
