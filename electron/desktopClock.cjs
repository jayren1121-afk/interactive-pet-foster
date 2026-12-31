const fs = require("fs");
const path = require("path");

function clockFile(userData) {
  return path.join(userData, "desktop-foster-clock.json");
}

function freshClock(now = Date.now()) {
  return {
    day: 1,
    maxDays: 5,
    startedAt: now,
    cansGifted: 0,
    pets: 0,
    feeds: 0,
    plays: 0,
    pendingReset: false,
  };
}

function asCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

function normalizeClock(raw, now = Date.now()) {
  const base = freshClock(now);
  if (!raw || typeof raw !== "object") return base;
  const maxDays = Math.max(5, asCount(raw.maxDays) || 5);
  const day = Math.max(1, asCount(raw.day) || 1);
  return {
    day,
    maxDays,
    startedAt: Number.isFinite(Number(raw.startedAt)) ? Number(raw.startedAt) : now,
    cansGifted: asCount(raw.cansGifted),
    pets: asCount(raw.pets),
    feeds: asCount(raw.feeds),
    plays: asCount(raw.plays),
    pendingReset: Boolean(raw.pendingReset),
  };
}

function sessionScore(session) {
  const maxDays = Math.max(5, asCount(session?.maxDays) || 5);
  const day = Math.max(1, asCount(session?.day) || 1);
  return maxDays * 1000 + day;
}

function furthestSession(sessions) {
  const live = (Array.isArray(sessions) ? sessions : []).filter((session) => session && !session.graduated);
  if (!live.length) return null;
  return live.reduce((best, session) => (sessionScore(session) > sessionScore(best) ? session : best));
}

function migrateClockFromSessions(sessions, now = Date.now()) {
  const live = (Array.isArray(sessions) ? sessions : []).filter((session) => session && !session.graduated);
  const furthest = furthestSession(live);
  if (!furthest) return freshClock(now);
  return normalizeClock({
    day: furthest.day,
    maxDays: furthest.maxDays ?? 5,
    startedAt: furthest.startedAt || now,
    cansGifted: furthest.cansGifted,
    pets: live.reduce((sum, session) => sum + asCount(session.pets), 0),
    feeds: live.reduce((sum, session) => sum + asCount(session.feeds), 0),
    plays: live.reduce((sum, session) => sum + asCount(session.plays), 0),
    pendingReset: false,
  }, now);
}

function clockAtMilestone(clock) {
  const live = normalizeClock(clock);
  return !live.pendingReset && live.day >= live.maxDays;
}

function extendClock(clock) {
  const live = normalizeClock(clock);
  const nextMax = live.maxDays + 5;
  return {
    ...live,
    day: live.maxDays + 1,
    maxDays: nextMax,
    cansGifted: live.cansGifted + 1,
    pendingReset: false,
  };
}

function applySimulateDay5Clock(clock, enabled) {
  const live = normalizeClock(clock);
  if (!enabled || live.pendingReset) return live;
  if (live.day >= live.maxDays) return live;
  return { ...live, day: live.maxDays };
}

function markClockPendingReset(clock) {
  return { ...normalizeClock(clock), pendingReset: true };
}

function resetClockAfterRest(clock, cooling, now = Date.now()) {
  const live = normalizeClock(clock, now);
  if (live.pendingReset && !cooling) return freshClock(now);
  return live;
}

function addClockInteraction(clock, kind) {
  const live = normalizeClock(clock);
  return {
    ...live,
    pets: live.pets + (kind === "pet" ? 1 : 0),
    feeds: live.feeds + (kind === "feed" || kind === "treat" ? 1 : 0),
    plays: live.plays + (kind === "ball" || kind === "play" ? 1 : 0),
  };
}

function readClockFile(userData) {
  try {
    return normalizeClock(JSON.parse(fs.readFileSync(clockFile(userData), "utf8")));
  } catch {
    return null;
  }
}

function writeClockFile(userData, clock) {
  const clean = normalizeClock(clock);
  fs.mkdirSync(userData, { recursive: true });
  fs.writeFileSync(clockFile(userData), JSON.stringify(clean, null, 2));
  return clean;
}

function ensureClockFile(userData, sessions, now = Date.now()) {
  const existing = readClockFile(userData);
  if (existing) return existing;
  return writeClockFile(userData, migrateClockFromSessions(sessions, now));
}

module.exports = {
  clockFile,
  freshClock,
  normalizeClock,
  furthestSession,
  migrateClockFromSessions,
  clockAtMilestone,
  extendClock,
  applySimulateDay5Clock,
  markClockPendingReset,
  resetClockAfterRest,
  addClockInteraction,
  readClockFile,
  writeClockFile,
  ensureClockFile,
};
