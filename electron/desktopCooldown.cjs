const fs = require("fs");
const path = require("path");

const COOLDOWN_MS = 72 * 60 * 60 * 1000;

function cooldownFile(userData) {
  return path.join(userData, "desktop-leave-cooldown.json");
}

function readCooldown(userData, now = Date.now()) {
  try {
    const parsed = JSON.parse(fs.readFileSync(cooldownFile(userData), "utf8"));
    const until = Number(parsed?.until);
    if (!Number.isFinite(until) || until <= now) return null;
    return { until, petId: parsed.petId || "" };
  } catch {
    return null;
  }
}

function writeCooldown(userData, until = Date.now() + COOLDOWN_MS, petId = "") {
  fs.mkdirSync(userData, { recursive: true });
  const next = { until: Number(until), petId: petId || "" };
  fs.writeFileSync(cooldownFile(userData), JSON.stringify(next));
  return next;
}

function startCooldown(userData, petId = "", now = Date.now()) {
  const current = readCooldown(userData, now);
  const until = now + COOLDOWN_MS;
  if (current && current.until >= until) return current;
  return writeCooldown(userData, until, petId);
}

function remainingMs(record, now = Date.now()) {
  if (!record) return 0;
  return Math.max(0, Number(record.until) - now);
}

function formatRemain(ms) {
  const totalHours = Math.max(0, Math.ceil(ms / (60 * 60 * 1000)));
  return { days: Math.floor(totalHours / 24), hours: totalHours % 24 };
}

function canSummon(userData, now = Date.now()) {
  return remainingMs(readCooldown(userData, now), now) <= 0;
}

module.exports = {
  COOLDOWN_MS,
  cooldownFile,
  readCooldown,
  writeCooldown,
  startCooldown,
  remainingMs,
  formatRemain,
  canSummon,
};
