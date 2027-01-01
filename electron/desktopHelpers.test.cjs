const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const {
  HELPER_THROTTLE_MS,
  isPartialDownload,
  isCompletedDownloadName,
  shouldThrottle,
  downloadSizeStable,
  trashCornerPoint,
  countDirEntries,
  uniqueExistingPaths,
  petDropHitRect,
  pointInDropHit,
  normalizeDropPaths,
  DROP_PAD_PX,
} = require("./desktopHelpers.cjs");

assert.strictEqual(isPartialDownload("photo.crdownload"), true);
assert.strictEqual(isPartialDownload("movie.part"), true);
assert.strictEqual(isPartialDownload("setup.tmp"), true);
assert.strictEqual(isPartialDownload("archive.opdownload"), true);
assert.strictEqual(isPartialDownload(".hidden"), true);
assert.strictEqual(isCompletedDownloadName("report.pdf"), true);
assert.strictEqual(isCompletedDownloadName("notes.TXT"), true);
assert.strictEqual(isPartialDownload("file.CRDOWNLOAD"), true);

const now = 1_700_000_000_000;
assert.strictEqual(shouldThrottle(0, now), false);
assert.strictEqual(shouldThrottle(now - 1000, now), true);
assert.strictEqual(shouldThrottle(now - HELPER_THROTTLE_MS, now), false);
assert.strictEqual(shouldThrottle(now - 5000, now, 30000), true);

assert.strictEqual(downloadSizeStable(1200, 1200), true);
assert.strictEqual(downloadSizeStable(1200, 1800), false);
assert.strictEqual(downloadSizeStable(undefined, 10), false);

const corner = trashCornerPoint({ x: 100, y: 50, width: 400, height: 300 });
assert.strictEqual(corner.x, 464);
assert.strictEqual(corner.y, 322);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pet-helpers-"));
fs.writeFileSync(path.join(dir, "desktop.ini"), "x");
fs.writeFileSync(path.join(dir, "one.txt"), "a");
fs.writeFileSync(path.join(dir, "two.txt"), "b");
assert.strictEqual(countDirEntries(dir), 2);
assert.strictEqual(countDirEntries(path.join(dir, "missing")), null);

const keep = path.join(dir, "one.txt");
assert.deepStrictEqual(uniqueExistingPaths([keep, keep, path.join(dir, "gone.txt"), ""]), [keep]);
assert.deepStrictEqual(normalizeDropPaths([" C:\\\\a.png ", "", null, "C:\\\\b.png"]), ["C:\\\\a.png", "C:\\\\b.png"]);

const petBounds = { x: 100, y: 200, width: 380, height: 460 };
const hit = petDropHitRect(petBounds);
assert.strictEqual(DROP_PAD_PX, 20);
assert.strictEqual(hit.width, 172);
assert.strictEqual(hit.height, 172);
assert.strictEqual(hit.x, 100 + 190 - 86);
assert.strictEqual(hit.y, 200 + 460 - 36 + 20 - 172);
assert.strictEqual(pointInDropHit(100 + 190, 200 + 460 - 36 - 54, petBounds), true);
assert.strictEqual(pointInDropHit(hit.x + 2, hit.y + 2, petBounds), true);
assert.strictEqual(pointInDropHit(hit.x - 1, hit.y + 10, petBounds), false);
assert.strictEqual(pointInDropHit(100 + 10, 200 + 10, petBounds), false);

console.log("desktop helper filter, throttle, and count checks passed");
