const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const HELPER_THROTTLE_MS = 30000;
const DOWNLOAD_STABLE_MS = 800;
const DROP_PAD_PX = 24;
const DROP_SPRITE_PX = 132;
const DROP_BOTTOM_INSET_PX = 36;
const PARTIAL_DOWNLOAD_EXTS = [".crdownload", ".part", ".tmp", ".opdownload", ".partial", ".download"];

function isPartialDownload(fileName) {
  const name = String(fileName || "").trim().toLowerCase();
  if (!name || name.startsWith(".")) return true;
  return PARTIAL_DOWNLOAD_EXTS.some((ext) => name.endsWith(ext));
}

function isCompletedDownloadName(fileName) {
  return !isPartialDownload(fileName);
}

function shouldThrottle(lastAt, now = Date.now(), windowMs = HELPER_THROTTLE_MS) {
  const last = Number(lastAt) || 0;
  return last > 0 && now - last < windowMs;
}

function downloadSizeStable(previousSize, nextSize) {
  const prev = Number(previousSize);
  const next = Number(nextSize);
  return Number.isFinite(prev) && Number.isFinite(next) && prev >= 0 && prev === next;
}

function trashCornerPoint(areaRect) {
  if (!areaRect) return { x: 0, y: 0 };
  return {
    x: Math.round(areaRect.x + areaRect.width - 36),
    y: Math.round(areaRect.y + areaRect.height - 28),
  };
}

function countDirEntries(dirPath) {
  try {
    return fs.readdirSync(dirPath).filter((name) => name.toLowerCase() !== "desktop.ini").length;
  } catch {
    return null;
  }
}

function currentUserSid() {
  if (process.platform !== "win32") return null;
  try {
    const out = execFileSync("whoami", ["/user", "/fo", "csv", "/nh"], {
      encoding: "utf8",
      windowsHide: true,
    });
    const match = String(out).match(/S-1-[0-9-]+/i);
    return match ? match[0] : null;
  } catch {
    return null;
  }
}

function recycleBinDir() {
  if (process.platform !== "win32") return null;
  const drive = process.env.SystemDrive || "C:";
  const root = path.join(`${drive}\\`, "$Recycle.Bin");
  const sid = currentUserSid();
  if (sid) {
    const own = path.join(root, sid);
    if (fs.existsSync(own)) return own;
  }
  try {
    const entries = fs.readdirSync(root, { withFileTypes: true });
    const sidDir = entries.find((entry) => entry.isDirectory() && /^S-1-/i.test(entry.name));
    return sidDir ? path.join(root, sidDir.name) : null;
  } catch {
    return null;
  }
}

function recycleItemCount(dirPath = recycleBinDir()) {
  if (!dirPath) return null;
  return countDirEntries(dirPath);
}

function petDropHitRect(bounds, spriteSize = DROP_SPRITE_PX, pad = DROP_PAD_PX) {
  const winX = Number(bounds?.x) || 0;
  const winY = Number(bounds?.y) || 0;
  const winW = Number(bounds?.width) || 380;
  const winH = Number(bounds?.height) || 460;
  const size = Math.max(72, Number(spriteSize) || DROP_SPRITE_PX);
  const padPx = Math.max(0, Number(pad) || 0);
  const width = Math.round(size + padPx * 2);
  const height = Math.round(size + padPx * 2);
  const centerX = winX + winW / 2;
  const spriteBottom = winY + winH - DROP_BOTTOM_INSET_PX;
  return {
    x: Math.round(centerX - width / 2),
    y: Math.round(spriteBottom + padPx - height),
    width,
    height,
  };
}

function pointInDropHit(x, y, bounds, spriteSize, pad) {
  const rect = petDropHitRect(bounds, spriteSize, pad);
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function pickDropEffect(effectAllowed) {
  const allowed = String(effectAllowed || "all").trim().toLowerCase();
  if (allowed === "none") return "none";
  if (!allowed || allowed === "all" || allowed === "uninitialized" || allowed.includes("copy")) return "copy";
  if (allowed.includes("move")) return "move";
  if (allowed.includes("link")) return "link";
  return "copy";
}

function scaleRect(rect, scaleFactor) {
  const scale = Number(scaleFactor) > 0 ? Number(scaleFactor) : 1;
  return {
    x: Math.round((Number(rect?.x) || 0) * scale),
    y: Math.round((Number(rect?.y) || 0) * scale),
    width: Math.round((Number(rect?.width) || 0) * scale),
    height: Math.round((Number(rect?.height) || 0) * scale),
  };
}

function cursorHitsDropRect(cursor, dropRect, scaleFactor) {
  const x = Number(cursor?.x);
  const y = Number(cursor?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !dropRect) return false;
  const inside = (px, py, rect) => (
    px >= rect.x && px <= rect.x + rect.width && py >= rect.y && py <= rect.y + rect.height
  );
  if (inside(x, y, dropRect)) return true;
  const scale = Number(scaleFactor) > 0 ? Number(scaleFactor) : 1;
  if (scale === 1) return false;
  if (inside(x / scale, y / scale, dropRect)) return true;
  const physical = scaleRect(dropRect, scale);
  return inside(x, y, physical);
}

function normalizeDropPaths(paths) {
  return (Array.isArray(paths) ? paths : [])
    .map((item) => String(item || "").trim())
    .filter(Boolean);
}

function uniqueExistingPaths(paths) {
  const seen = new Set();
  const next = [];
  for (const raw of Array.isArray(paths) ? paths : []) {
    const item = String(raw || "").trim();
    if (!item || seen.has(item)) continue;
    seen.add(item);
    try {
      if (fs.existsSync(item)) next.push(item);
    } catch {
      // Skip paths the process cannot inspect.
    }
  }
  return next;
}

module.exports = {
  HELPER_THROTTLE_MS,
  DOWNLOAD_STABLE_MS,
  PARTIAL_DOWNLOAD_EXTS,
  isPartialDownload,
  isCompletedDownloadName,
  shouldThrottle,
  downloadSizeStable,
  trashCornerPoint,
  countDirEntries,
  recycleBinDir,
  recycleItemCount,
  uniqueExistingPaths,
  DROP_PAD_PX,
  DROP_SPRITE_PX,
  petDropHitRect,
  pointInDropHit,
  normalizeDropPaths,
  pickDropEffect,
  scaleRect,
  cursorHitsDropRect,
};
