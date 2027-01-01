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
  inspectDropPaths,
  confirmWindowBounds,
  petDropHitRect,
  pointInDropHit,
  normalizeDropPaths,
  DROP_PAD_PX,
  pickDropEffect,
  scaleRect,
  cursorHitsDropRect,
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
const cjk = path.join(dir, "桌面照片.png");
fs.writeFileSync(cjk, "png");
assert.deepStrictEqual(uniqueExistingPaths([cjk]), [cjk]);
assert.deepStrictEqual(inspectDropPaths([cjk, path.join(dir, "missing-桌面.png")]).existing, [cjk]);
assert.strictEqual(inspectDropPaths([path.join(dir, "missing-桌面.png")]).missing.length, 1);
const confirm = confirmWindowBounds(
  { x: 100, y: 200, width: 380, height: 460 },
  { x: 0, y: 0, width: 1536, height: 864 },
);
assert.strictEqual(confirm.width, 240);
assert.strictEqual(confirm.height, 118);
assert.ok(confirm.x >= 100 + 380);
assert.ok(confirm.y >= 0);
const leftConfirm = confirmWindowBounds(
  { x: 1300, y: 200, width: 380, height: 460 },
  { x: 0, y: 0, width: 1536, height: 864 },
);
assert.ok(leftConfirm.x + leftConfirm.width <= 1300);
assert.deepStrictEqual(normalizeDropPaths([" C:\\\\a.png ", "", null, "C:\\\\b.png"]), ["C:\\\\a.png", "C:\\\\b.png"]);

const petBounds = { x: 100, y: 200, width: 380, height: 460 };
const hit = petDropHitRect(petBounds);
assert.strictEqual(DROP_PAD_PX, 24);
assert.strictEqual(hit.width, 180);
assert.strictEqual(hit.height, 180);
assert.strictEqual(hit.x, 100 + 190 - 90);
assert.strictEqual(hit.y, 200 + 460 - 36 + 24 - 180);
assert.strictEqual(pointInDropHit(100 + 190, 200 + 460 - 36 - 54, petBounds), true);
assert.strictEqual(pointInDropHit(hit.x + 2, hit.y + 2, petBounds), true);
assert.strictEqual(pointInDropHit(hit.x - 1, hit.y + 10, petBounds), false);
assert.strictEqual(pointInDropHit(100 + 10, 200 + 10, petBounds), false);

assert.strictEqual(pickDropEffect("all"), "copy");
assert.strictEqual(pickDropEffect("copyMove"), "copy");
assert.strictEqual(pickDropEffect("copy"), "copy");
assert.strictEqual(pickDropEffect("move"), "move");
assert.strictEqual(pickDropEffect("link"), "link");
assert.strictEqual(pickDropEffect("none"), "none");
assert.strictEqual(pickDropEffect(""), "copy");

const physical = scaleRect({ x: 982, y: 526, width: 172, height: 172 }, 1.25);
assert.deepStrictEqual(physical, { x: 1228, y: 658, width: 215, height: 215 });
const hitCx = hit.x + hit.width / 2;
const hitCy = hit.y + hit.height / 2;
assert.strictEqual(cursorHitsDropRect({ x: hitCx, y: hitCy }, hit, 1.25), true);
assert.strictEqual(cursorHitsDropRect({ x: hitCx * 1.25, y: hitCy * 1.25 }, hit, 1.25), true);
assert.strictEqual(cursorHitsDropRect({ x: hit.x + hit.width + 20, y: hit.y + hit.height + 20 }, hit, 1.25), true);
assert.strictEqual(cursorHitsDropRect({ x: 10, y: 10 }, hit, 1.25), false);

const dropHtml = fs.readFileSync(path.join(__dirname, "dropTarget.html"), "utf8");
assert.ok(dropHtml.includes("rgba(0, 0, 0, 0.004)"));
assert.ok(!dropHtml.includes("rgba(255, 255, 255, 0.04)"));
assert.ok(!dropHtml.includes("cursor: grab"));
assert.ok(!dropHtml.includes("cursor: copy"));
const mainSrc = fs.readFileSync(path.join(__dirname, "main.cjs"), "utf8");
assert.ok(mainSrc.includes('backgroundColor: "#01000000"'));
assert.ok(!mainSrc.includes("#0Affffff"));
assert.ok(mainSrc.includes("roundedCorners: false"));

console.log("desktop helper filter, throttle, and count checks passed");
