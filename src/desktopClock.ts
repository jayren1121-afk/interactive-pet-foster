import type { FosterSession } from "./types";
import { desktopBridge } from "./desktopLaunch";
import { wantsSimulateDay5 } from "./storage";

export interface DesktopFosterClock {
  day: number;
  maxDays: number;
  startedAt: number;
  cansGifted: number;
  pets: number;
  feeds: number;
  plays: number;
  pendingReset: boolean;
}

const CLOCK_KEY = "furever-desktop-clock";

function asCount(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function freshDesktopClock(now = Date.now()): DesktopFosterClock {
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

export function normalizeDesktopClock(raw: Partial<DesktopFosterClock> | null | undefined, now = Date.now()): DesktopFosterClock {
  const base = freshDesktopClock(now);
  if (!raw || typeof raw !== "object") return base;
  return {
    day: Math.max(1, asCount(raw.day) || 1),
    maxDays: Math.max(5, asCount(raw.maxDays) || 5),
    startedAt: Number.isFinite(Number(raw.startedAt)) ? Number(raw.startedAt) : now,
    cansGifted: asCount(raw.cansGifted),
    pets: asCount(raw.pets),
    feeds: asCount(raw.feeds),
    plays: asCount(raw.plays),
    pendingReset: Boolean(raw.pendingReset),
  };
}

function sessionScore(session: FosterSession): number {
  const maxDays = Math.max(5, asCount(session.maxDays) || 5);
  const day = Math.max(1, asCount(session.day) || 1);
  return maxDays * 1000 + day;
}

export function migrateDesktopClock(sessions: FosterSession[], now = Date.now()): DesktopFosterClock {
  const live = sessions.filter((session) => session && !session.graduated);
  if (!live.length) return freshDesktopClock(now);
  const furthest = live.reduce((best, session) => (sessionScore(session) > sessionScore(best) ? session : best));
  return normalizeDesktopClock({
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

export function desktopClockAtMilestone(clock: DesktopFosterClock): boolean {
  const live = normalizeDesktopClock(clock);
  return !live.pendingReset && live.day >= live.maxDays;
}

export function extendDesktopClock(clock: DesktopFosterClock): DesktopFosterClock {
  const live = normalizeDesktopClock(clock);
  return {
    ...live,
    day: live.maxDays + 1,
    maxDays: live.maxDays + 5,
    cansGifted: live.cansGifted + 1,
    pendingReset: false,
  };
}

export function applySimulateDay5Clock(clock: DesktopFosterClock, enabled = wantsSimulateDay5()): DesktopFosterClock {
  const live = normalizeDesktopClock(clock);
  if (!enabled || live.pendingReset) return live;
  if (live.day >= live.maxDays) return live;
  return { ...live, day: live.maxDays };
}

export function markDesktopClockPendingReset(clock: DesktopFosterClock): DesktopFosterClock {
  return { ...normalizeDesktopClock(clock), pendingReset: true };
}

export function resetDesktopClockAfterRest(clock: DesktopFosterClock, cooling: boolean, now = Date.now()): DesktopFosterClock {
  const live = normalizeDesktopClock(clock, now);
  if (live.pendingReset && !cooling) return freshDesktopClock(now);
  return live;
}

export function addDesktopClockInteraction(clock: DesktopFosterClock, kind: "pet" | "feed" | "ball" | "treat" | "play"): DesktopFosterClock {
  const live = normalizeDesktopClock(clock);
  return {
    ...live,
    pets: live.pets + (kind === "pet" ? 1 : 0),
    feeds: live.feeds + (kind === "feed" || kind === "treat" ? 1 : 0),
    plays: live.plays + (kind === "ball" || kind === "play" ? 1 : 0),
  };
}

export function loadLocalDesktopClock(): DesktopFosterClock | null {
  try {
    const raw = localStorage.getItem(CLOCK_KEY);
    if (!raw) return null;
    return normalizeDesktopClock(JSON.parse(raw) as DesktopFosterClock);
  } catch {
    return null;
  }
}

export function saveLocalDesktopClock(clock: DesktopFosterClock): DesktopFosterClock {
  const clean = normalizeDesktopClock(clock);
  localStorage.setItem(CLOCK_KEY, JSON.stringify(clean));
  return clean;
}

export function ensureLocalDesktopClock(sessions: FosterSession[], cooling = false, allowReset = false): DesktopFosterClock {
  const existing = loadLocalDesktopClock();
  const migrated = existing ?? migrateDesktopClock(sessions);
  const resumed = allowReset ? resetDesktopClockAfterRest(migrated, cooling) : migrated;
  const ready = applySimulateDay5Clock(resumed);
  return saveLocalDesktopClock(ready);
}

export async function syncDesktopClock(sessions: FosterSession[], cooling = false, allowReset = false): Promise<DesktopFosterClock> {
  const local = ensureLocalDesktopClock(sessions, cooling, allowReset);
  const bridge = desktopBridge();
  if (!bridge?.getDesktopClock) return local;
  try {
    const remote = await bridge.getDesktopClock(sessions);
    if (remote) {
      const resumed = allowReset ? resetDesktopClockAfterRest(normalizeDesktopClock(remote), cooling) : normalizeDesktopClock(remote);
      const ready = applySimulateDay5Clock(resumed);
      saveLocalDesktopClock(ready);
      if (ready.day !== remote.day || ready.pendingReset !== remote.pendingReset || ready.maxDays !== remote.maxDays) {
        await bridge.saveDesktopClock?.(ready);
      }
      return ready;
    }
  } catch {
    // Keep the local clock when the desktop helper cannot report it.
  }
  await bridge.saveDesktopClock?.(local);
  return local;
}

export async function persistDesktopClock(clock: DesktopFosterClock): Promise<DesktopFosterClock> {
  const clean = saveLocalDesktopClock(clock);
  try {
    await desktopBridge()?.saveDesktopClock?.(clean);
  } catch {
    // Local persistence still keeps the stay continuous in the browser preview.
  }
  return clean;
}
