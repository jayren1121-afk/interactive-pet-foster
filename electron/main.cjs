const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell, dialog } = require("electron");
const path = require("path");
const { t } = require("./locale.cjs");
const {
  WIN_W,
  WIN_H,
  PET_ANCHOR_X,
  CATCH_RADIUS_PX,
  CHASE_TIMEOUT_MS,
  bounceFacing,
  petWindowTargetForScreenPoint,
  petSpriteCenter,
  desktopChaseSpeed,
} = require("./petBounds.cjs");
const {
  resolveRoamArea,
  clampWindowToLimits,
  clampPointToRect,
  customRectFromDrag,
} = require("./roamArea.cjs");
const { readSettings, writeSettings } = require("./desktopSettings.cjs");
const {
  readCooldown,
  startCooldown,
  remainingMs,
  formatRemain,
  canSummon,
} = require("./desktopCooldown.cjs");
const {
  ensureClockFile,
  readClockFile,
  writeClockFile,
  normalizeClock,
  freshClock,
  markClockPendingReset,
} = require("./desktopClock.cjs");
const {
  CURSOR_POLL_MS,
  CHASE_BURST_MS,
  shouldStartCursorChase,
  followCursorStep,
  nextChaseCooldownMs,
  pointInRect,
} = require("./followCursor.cjs");
const { createHelperRuntime } = require("./desktopHelperRuntime.cjs");
const { petDropHitRect, normalizeDropPaths, cursorHitsDropRect, scaleRect } = require("./desktopHelpers.cjs");
const { dropDebugFile, appendDropDebug } = require("./dropDebug.cjs");

const isDev = !app.isPackaged;
const WEB_COURTYARD_URL = process.env.WEB_COURTYARD_URL || "https://furever-yard-9x4k2m.pages.dev";
let companionWin = null;
let petWin = null;
let overlayWin = null;
let roamDrawWin = null;
let noticeWin = null;
let tray = null;
let pendingSummon = null;
let chaseTimer = null;
let chaseToken = 0;
let desktopSettings = { roamPreset: "full", customArea: null };
let petBusy = false;
let helperHold = false;
let petPersonality = "steady";
let petWarmed = false;
let cursorTimer = null;
let lastCursor = null;
let cursorChaseUntil = 0;
let cursorChaseHolding = false;
let nextCursorChaseAt = 0;
let walkInTarget = null;
let helperRuntime = null;
let helperWalkToken = 0;
let dropWin = null;
let dropPoll = null;
let dropHovering = false;
let trashConfirmOpen = false;
let dropPointer = null;
let lastFileDropAt = 0;
let lastFileDropKey = "";
let dropReady = false;
let lastDropBoundsKey = "";
let lastDropBoundsLogAt = 0;
let hoverLeaveTimer = null;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
}

function userDataPath() {
  return app.getPath("userData");
}

function indexPath() {
  return path.join(__dirname, "..", "dist", "index.html");
}

function widgetQuery() {
  const query = { widget: "1" };
  if (pendingSummon?.petId) {
    query.pet = pendingSummon.petId;
    if (pendingSummon.name) query.name = pendingSummon.name;
    if (pendingSummon.breedId) query.breed = pendingSummon.breedId;
  }
  return query;
}

function loadApp(win, widget) {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    const url = new URL(process.env.VITE_DEV_SERVER_URL);
    if (widget) {
      const query = widgetQuery();
      Object.entries(query).forEach(([key, value]) => url.searchParams.set(key, value));
    }
    return win.loadURL(url.toString());
  }
  const index = indexPath();
  return widget ? win.loadFile(index, { query: widgetQuery() }) : win.loadFile(index);
}

function findProtocolUrl(argv) {
  for (const arg of argv || []) {
    if (typeof arg !== "string") continue;
    const cleaned = arg.replace(/^"+|"+$/g, "");
    if (cleaned.startsWith("furever://")) return cleaned;
  }
  return null;
}

function parseSummon(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const petId = parsed.searchParams.get("pet");
    if (!petId) return null;
    return {
      petId,
      name: parsed.searchParams.get("name") || "",
      breedId: parsed.searchParams.get("breed") || "",
    };
  } catch {
    return null;
  }
}

function registerProtocol() {
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient("furever", process.execPath, [path.resolve(process.argv[1])]);
    }
  } else {
    app.setAsDefaultProtocolClient("furever");
  }
}

function notifyCompanion(channel, payload) {
  if (companionWin && !companionWin.isDestroyed()) {
    companionWin.webContents.send(channel, payload);
  }
}

function notifyPet(channel, payload) {
  if (petWin && !petWin.isDestroyed()) {
    petWin.webContents.send(channel, payload);
  }
}

function currentCooldown() {
  return readCooldown(userDataPath());
}

function currentClock(sessions) {
  return readClockFile(userDataPath()) || ensureClockFile(userDataPath(), sessions);
}

function beginFreshStayIfRestEnded() {
  if (currentCooldown()) return currentClock();
  const clock = currentClock();
  if (clock?.pendingReset) return saveClock(freshClock());
  return clock;
}

function saveClock(clock) {
  return writeClockFile(userDataPath(), normalizeClock(clock));
}

function showCooldownNotice() {
  const record = currentCooldown();
  const remain = formatRemain(remainingMs(record));
  hidePetWindowOnly();
  if (noticeWin && !noticeWin.isDestroyed()) {
    noticeWin.close();
  }
  noticeWin = new BrowserWindow({
    width: 360,
    height: 180,
    resizable: false,
    minimizable: false,
    maximizable: false,
    title: t("cooldownTitle"),
    backgroundColor: "#fbf4e8",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false },
  });
  noticeWin.loadFile(path.join(__dirname, "cooldownNotice.html"), {
    query: { days: String(remain.days), hours: String(remain.hours) },
  });
  noticeWin.on("closed", () => {
    noticeWin = null;
  });
  notifyCompanion("desktop-leave-cooldown", record || { until: Date.now() });
  notifyCompanion("desktop-pet-hidden");
}

function refuseIfCooling() {
  if (canSummon(userDataPath())) return false;
  showCooldownNotice();
  return true;
}

function createCompanion() {
  if (companionWin) {
    companionWin.show();
    companionWin.focus();
    return;
  }
  companionWin = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 880,
    minHeight: 640,
    title: t("appTitle"),
    backgroundColor: "#fbf4e8",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  loadApp(companionWin, false);
  companionWin.on("closed", () => {
    companionWin = null;
  });
}

function displayWorkArea(win) {
  try {
    if (win && !win.isDestroyed()) {
      const display = screen.getDisplayMatching(win.getBounds());
      if (display?.workArea) return display.workArea;
    }
  } catch {
    // Fall back to the primary display when matching fails.
  }
  return screen.getPrimaryDisplay().workArea;
}

function currentRoam(workArea = displayWorkArea(petWin)) {
  const resolved = resolveRoamArea(
    { preset: desktopSettings.roamPreset, custom: desktopSettings.customArea },
    workArea,
  );
  if (resolved.fallback && desktopSettings.roamPreset !== "full") {
    desktopSettings = writeSettings(userDataPath(), { ...desktopSettings, roamPreset: "full" });
    refreshTray();
    notifyPet("desktop-settings-changed", desktopSettings);
    notifyCompanion("desktop-settings-changed", desktopSettings);
  }
  return resolved;
}

function clampPetToRoam(x, y, workArea = displayWorkArea(petWin)) {
  const roam = currentRoam(workArea);
  return clampWindowToLimits(x, y, roam.limits, WIN_W, WIN_H);
}

function petAnchor() {
  const work = screen.getPrimaryDisplay().workArea;
  const roam = currentRoam(work);
  const pos = clampPetToRoam(
    work.x + Math.round((work.width - WIN_W) / 2),
    work.y + work.height - WIN_H,
    work,
  );
  return {
    width: WIN_W,
    height: WIN_H,
    x: pos.x,
    y: Math.min(roam.limits.maxY, pos.y),
  };
}

function placePetWindow(x, y, facing = 1) {
  if (!petWin || petWin.isDestroyed()) return null;
  const work = displayWorkArea(petWin);
  const clamped = clampPetToRoam(x, y, work);
  petWin.setBounds({
    x: clamped.x,
    y: clamped.y,
    width: WIN_W,
    height: WIN_H,
  });
  syncDropTarget();
  return {
    ...clamped,
    facing: bounceFacing(facing, clamped.hitLeft, clamped.hitRight),
  };
}

function clampPetInPlace() {
  if (!petWin || petWin.isDestroyed()) return null;
  const bounds = petWin.getBounds();
  return placePetWindow(bounds.x, bounds.y);
}

function notifyPetChase(payload) {
  if (petWin && !petWin.isDestroyed()) {
    petWin.webContents.send("desktop-chase", payload);
  }
}

function stopChaseTimer() {
  if (chaseTimer) {
    clearInterval(chaseTimer);
    chaseTimer = null;
  }
}

function closeTargetOverlay() {
  chaseToken += 1;
  stopChaseTimer();
  const win = overlayWin;
  overlayWin = null;
  if (win && !win.isDestroyed()) win.close();
}

function cancelTargetPlacement() {
  const hadOverlay = Boolean(overlayWin);
  closeTargetOverlay();
  if (hadOverlay) notifyPetChase({ phase: "cancelled" });
}

function finishChase(mode) {
  closeTargetOverlay();
  if (petWin && !petWin.isDestroyed()) {
    petWin.show();
    clampPetInPlace();
  }
  notifyPetChase({ phase: "arrived", mode });
}

function roamTargetForScreenPoint(screenX, screenY, workArea) {
  const roam = currentRoam(workArea);
  const point = clampPointToRect(screenX, screenY, roam.rect);
  const placed = petWindowTargetForScreenPoint(point.x, point.y, workArea);
  const windowPos = clampPetToRoam(placed.x, placed.y, workArea);
  const sprite = petSpriteCenter(windowPos.x, windowPos.y);
  const distance = Math.hypot(sprite.x - point.x, sprite.y - point.y);
  return {
    ...placed,
    targetX: point.x,
    targetY: point.y,
    x: windowPos.x,
    y: windowPos.y,
    spriteX: sprite.x,
    spriteY: sprite.y,
    distance,
    reachable: distance <= CATCH_RADIUS_PX,
  };
}

function beginChase(screenX, screenY) {
  if (!overlayWin || overlayWin.isDestroyed() || !petWin || petWin.isDestroyed()) return;
  const meta = overlayWin.chaseMeta || { mode: "ball", personality: "steady", warmed: false };
  const work = displayWorkArea(petWin);
  const dest = roamTargetForScreenPoint(screenX, screenY, work);
  overlayWin.setIgnoreMouseEvents(true, { forward: true });
  overlayWin.webContents.send("desktop-overlay-dropped", {
    x: dest.targetX - work.x,
    y: dest.targetY - work.y,
    mode: meta.mode,
  });

  const speed = desktopChaseSpeed(meta.personality, meta.warmed);
  const hesitate = meta.personality === "shy" && !meta.warmed ? 900 : 0;
  const token = ++chaseToken;
  const started = Date.now();
  let last = started;
  const startBounds = petWin.getBounds();
  const startFacing = startBounds.x + PET_ANCHOR_X <= dest.targetX ? 1 : -1;
  notifyPetChase({
    phase: hesitate ? "waiting" : "running",
    mode: meta.mode,
    facing: startFacing,
  });

  stopChaseTimer();
  chaseTimer = setInterval(() => {
    if (token !== chaseToken || !petWin || petWin.isDestroyed()) {
      stopChaseTimer();
      return;
    }
    const now = Date.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (now - started < hesitate) return;
    if (now - started >= CHASE_TIMEOUT_MS) {
      finishChase(meta.mode);
      return;
    }
    const bounds = petWin.getBounds();
    const sprite = petSpriteCenter(bounds.x, bounds.y);
    const distToTarget = Math.hypot(dest.targetX - sprite.x, dest.targetY - sprite.y);
    const dx = dest.x - bounds.x;
    const dy = dest.y - bounds.y;
    const dist = Math.hypot(dx, dy);
    const facing = dx === 0 ? startFacing : dx > 0 ? 1 : -1;
    if (distToTarget <= CATCH_RADIUS_PX || dist <= 2) {
      placePetWindow(dest.x, dest.y, facing);
      finishChase(meta.mode);
      return;
    }
    const step = Math.min(dist, speed * dt);
    placePetWindow(
      Math.round(bounds.x + (dx / dist) * step),
      Math.round(bounds.y + (dy / dist) * step),
      facing,
    );
    notifyPetChase({ phase: "running", mode: meta.mode, facing });
  }, 16);
}

function startTargetPlacement(mode, meta) {
  if (refuseIfCooling()) return;
  stopCursorChase(false);
  if (!petWin || petWin.isDestroyed()) createPetWindow();
  if (!petWin || petWin.isDestroyed()) return;
  closeTargetOverlay();
  const work = displayWorkArea(petWin);
  const safeMode = mode === "treat" ? "treat" : "ball";
  overlayWin = new BrowserWindow({
    x: work.x,
    y: work.y,
    width: work.width,
    height: work.height,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    thickFrame: false,
    focusable: true,
    fullscreenable: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "overlayPreload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlayWin.chaseMeta = {
    mode: safeMode,
    personality: meta?.personality || petPersonality,
    warmed: Boolean(meta?.warmed ?? petWarmed),
  };
  overlayWin.setAlwaysOnTop(true, "screen-saver");
  overlayWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWin.setBackgroundColor("#00000000");
  overlayWin.setBounds({ x: work.x, y: work.y, width: work.width, height: work.height });
  overlayWin.loadFile(path.join(__dirname, "overlay.html"), { query: { mode: safeMode } });
  overlayWin.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "Escape") {
      event.preventDefault();
      cancelTargetPlacement();
    }
  });
  const created = overlayWin;
  created.on("closed", () => {
    if (overlayWin === created) overlayWin = null;
  });
  overlayWin.show();
  overlayWin.focus();
  notifyPetChase({ phase: "placing", mode: safeMode });
}

function petIsVisible() {
  return Boolean(petWin && !petWin.isDestroyed() && petWin.isVisible());
}

function stopCursorPolling() {
  if (cursorTimer) {
    clearInterval(cursorTimer);
    cursorTimer = null;
  }
  lastCursor = null;
  stopCursorChase(false);
}

function startCursorPolling() {
  if (cursorTimer || !petIsVisible()) return;
  cursorTimer = setInterval(tickCursor, CURSOR_POLL_MS);
}

function notifyMotion(payload) {
  notifyPet("desktop-motion", payload);
}

function stopCursorChase(resumeRoam) {
  const wasActive = cursorChaseUntil > 0 || walkInTarget;
  cursorChaseUntil = 0;
  cursorChaseHolding = false;
  walkInTarget = null;
  if (wasActive && resumeRoam) notifyMotion({ active: false });
}

function cursorBusy() {
  return Boolean(
    petBusy
    || overlayWin
    || roamDrawWin
    || chaseTimer
    || helperRuntime?.isBusy()
    || !petIsVisible()
    || currentCooldown(),
  );
}

function walkPetTo(screenX, screenY) {
  return new Promise((resolve) => {
    if (!petWin || petWin.isDestroyed()) {
      resolve();
      return;
    }
    stopCursorChase(false);
    const work = displayWorkArea(petWin);
    const dest = roamTargetForScreenPoint(screenX, screenY, work);
    const speed = desktopChaseSpeed(petPersonality, petWarmed);
    const token = ++helperWalkToken;
    let last = Date.now();
    const timer = setInterval(() => {
      if (token !== helperWalkToken || !petWin || petWin.isDestroyed()) {
        clearInterval(timer);
        resolve();
        return;
      }
      const now = Date.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const bounds = petWin.getBounds();
      const sprite = petSpriteCenter(bounds.x, bounds.y);
      const distToTarget = Math.hypot(dest.targetX - sprite.x, dest.targetY - sprite.y);
      const dx = dest.x - bounds.x;
      const dy = dest.y - bounds.y;
      const dist = Math.hypot(dx, dy);
      const facing = dx === 0 ? 1 : dx > 0 ? 1 : -1;
      notifyMotion({ active: true, state: "walk", facing });
      if (distToTarget <= CATCH_RADIUS_PX || dist <= 2) {
        placePetWindow(dest.x, dest.y, facing);
        clearInterval(timer);
        resolve();
        return;
      }
      const step = Math.min(dist, speed * dt);
      placePetWindow(
        Math.round(bounds.x + (dx / dist) * step),
        Math.round(bounds.y + (dy / dist) * step),
        facing,
      );
    }, 16);
    setTimeout(() => {
      if (token === helperWalkToken) {
        helperWalkToken += 1;
        clearInterval(timer);
        resolve();
      }
    }, CHASE_TIMEOUT_MS);
  });
}

function startHelperRuntime() {
  if (helperRuntime) return helperRuntime;
  helperRuntime = createHelperRuntime({
    getSettings: () => desktopSettings,
    saveSettings: (next) => {
      desktopSettings = writeSettings(userDataPath(), next);
      refreshTray();
      notifyPet("desktop-settings-changed", desktopSettings);
    },
    isPetBusy: () => petBusy,
    isHelperHold: () => helperHold,
    setTrashConfirmOpen: (open) => {
      trashConfirmOpen = Boolean(open);
      if (trashConfirmOpen) {
        if (dropWin && !dropWin.isDestroyed() && dropWin.isVisible()) dropWin.hide();
      } else {
        syncDropTarget();
      }
    },
    isChaseBusy: () => Boolean(chaseTimer || overlayWin || roamDrawWin),
    petIsVisible,
    isCooling: () => Boolean(currentCooldown()),
    notifyPet,
    displayWorkArea: () => displayWorkArea(petWin),
    currentRoam,
    stopCursorChase: () => stopCursorChase(true),
    walkPetTo,
    logDrop,
    petBounds: () => (petWin && !petWin.isDestroyed() ? petWin.getBounds() : null),
  });
  helperRuntime.start();
  return helperRuntime;
}

function tickWalkIn() {
  if (!walkInTarget || !petWin || petWin.isDestroyed()) return false;
  const bounds = petWin.getBounds();
  const roam = currentRoam();
  const stepped = followCursorStep({
    winX: bounds.x,
    winY: bounds.y,
    cursor: {
      x: walkInTarget.x + WIN_W / 2,
      y: walkInTarget.y + WIN_H - 36,
    },
    areaRect: roam.rect,
    limits: roam.limits,
    personality: petPersonality,
    warmed: petWarmed,
    dt: CURSOR_POLL_MS / 1000,
    holding: false,
  });
  placePetWindow(stepped.x, stepped.y, stepped.facing);
  notifyMotion({ active: true, state: "walk", facing: stepped.facing });
  if (Math.hypot(stepped.x - walkInTarget.x, stepped.y - walkInTarget.y) <= 3) {
    walkInTarget = null;
    notifyMotion({ active: false });
  }
  return true;
}

function tickCursor() {
  if (!petIsVisible()) {
    stopCursorPolling();
    return;
  }
  if (tickWalkIn()) return;
  if (cursorBusy()) {
    if (cursorChaseUntil) stopCursorChase(true);
    lastCursor = screen.getCursorScreenPoint();
    return;
  }
  const cursor = screen.getCursorScreenPoint();
  const roam = currentRoam();
  const now = Date.now();
  if (cursorChaseUntil) {
    if (now >= cursorChaseUntil || !pointInRect(cursor.x, cursor.y, roam.rect)) {
      const heart = cursorChaseHolding || now >= cursorChaseUntil;
      stopCursorChase(false);
      nextCursorChaseAt = now + nextChaseCooldownMs();
      notifyMotion({ active: false, state: heart ? "happy" : "sit", heart });
      lastCursor = cursor;
      return;
    }
    const bounds = petWin.getBounds();
    const stepped = followCursorStep({
      winX: bounds.x,
      winY: bounds.y,
      cursor,
      areaRect: roam.rect,
      limits: roam.limits,
      personality: petPersonality,
      warmed: petWarmed,
      dt: CURSOR_POLL_MS / 1000,
      holding: cursorChaseHolding,
    });
    cursorChaseHolding = stepped.holding;
    placePetWindow(stepped.x, stepped.y, stepped.facing);
    notifyMotion({
      active: true,
      state: stepped.state,
      facing: stepped.facing,
      heart: stepped.holding && Math.random() < 0.18,
    });
    lastCursor = cursor;
    return;
  }
  if (shouldStartCursorChase({
    cursor,
    previousCursor: lastCursor,
    areaRect: roam.rect,
    personality: petPersonality,
    warmed: petWarmed,
    now,
    nextAllowedAt: nextCursorChaseAt,
    busy: false,
  })) {
    cursorChaseUntil = now + CHASE_BURST_MS;
    cursorChaseHolding = false;
    notifyMotion({ active: true, state: "walk", facing: 1 });
  }
  lastCursor = cursor;
}

function startWalkInIfNeeded() {
  if (!petWin || petWin.isDestroyed()) return;
  const bounds = petWin.getBounds();
  const clamped = clampPetToRoam(bounds.x, bounds.y);
  if (clamped.x !== bounds.x || clamped.y !== bounds.y) {
    walkInTarget = { x: clamped.x, y: clamped.y };
    startCursorPolling();
  } else {
    placePetWindow(bounds.x, bounds.y);
  }
}

function applyRoamSettings(next) {
  desktopSettings = writeSettings(userDataPath(), next);
  refreshTray();
  notifyPet("desktop-settings-changed", desktopSettings);
  notifyCompanion("desktop-settings-changed", desktopSettings);
  startWalkInIfNeeded();
}

function closeRoamDraw() {
  const win = roamDrawWin;
  roamDrawWin = null;
  if (win && !win.isDestroyed()) win.close();
}

function startRoamDraw() {
  if (refuseIfCooling()) return;
  closeRoamDraw();
  const work = screen.getPrimaryDisplay().workArea;
  roamDrawWin = new BrowserWindow({
    x: work.x,
    y: work.y,
    width: work.width,
    height: work.height,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    fullscreenable: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "roamOverlayPreload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  roamDrawWin.setAlwaysOnTop(true, "screen-saver");
  roamDrawWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  roamDrawWin.loadFile(path.join(__dirname, "roamOverlay.html"));
  const openedAt = Date.now();
  roamDrawWin.webContents.on("before-input-event", (event, input) => {
    if (input.type === "keyDown" && input.key === "Escape" && Date.now() - openedAt > 800) {
      event.preventDefault();
      closeRoamDraw();
    }
  });
  const created = roamDrawWin;
  created.on("closed", () => {
    if (roamDrawWin === created) roamDrawWin = null;
  });
  roamDrawWin.show();
  roamDrawWin.focus();
}

function helperMenuItems() {
  const toggle = (key, label) => ({
    label,
    type: "checkbox",
    checked: Boolean(desktopSettings[key]),
    click: (item) => {
      desktopSettings = writeSettings(userDataPath(), { ...desktopSettings, [key]: item.checked });
      refreshTray();
      notifyPet("desktop-settings-changed", desktopSettings);
    },
  });
  return [
    toggle("helperTrashDrop", t("helperTrashDrop")),
    toggle("helperRecycleReact", t("helperRecycleReact")),
    toggle("helperDownloadParcel", t("helperDownloadParcel")),
  ];
}

function roamMenuItems() {
  const current = desktopSettings.roamPreset;
  const item = (preset, label) => ({
    label,
    type: "radio",
    checked: current === preset,
    click: () => applyRoamSettings({ ...desktopSettings, roamPreset: preset }),
  });
  return [
    item("full", t("roamFull")),
    item("bottom", t("roamBottom")),
    item("left", t("roamLeft")),
    item("right", t("roamRight")),
    {
      label: t("roamDraw"),
      type: "radio",
      checked: current === "custom",
      click: () => startRoamDraw(),
    },
  ];
}

function centerPetOnScreen() {
  if (refuseIfCooling()) return;
  cancelTargetPlacement();
  if (!petWin) createPetWindow();
  if (!petWin || petWin.isDestroyed()) return;
  const work = displayWorkArea(petWin);
  const roam = currentRoam(work);
  const x = Math.round((roam.limits.minX + roam.limits.maxX) / 2);
  const y = roam.limits.maxY;
  petWin.setBounds({ x, y, width: WIN_W, height: WIN_H });
  petWin.show();
  startCursorPolling();
}

function petIsOffscreen() {
  if (!petWin || petWin.isDestroyed()) return true;
  const bounds = petWin.getBounds();
  const clamped = clampPetToRoam(bounds.x, bounds.y);
  return clamped.x !== bounds.x || clamped.y !== bounds.y || bounds.width !== WIN_W || bounds.height !== WIN_H;
}

function bringPetToFront() {
  if (refuseIfCooling()) return;
  beginFreshStayIfRestEnded();
  if (!petWin || petWin.isDestroyed()) {
    createPetWindow();
    return;
  }
  petWin.show();
  if (petIsOffscreen()) centerPetOnScreen();
  else clampPetInPlace();
  startCursorPolling();
  startDropTarget();
}

function createPetWindow() {
  if (refuseIfCooling()) return null;
  beginFreshStayIfRestEnded();
  if (petWin) {
    petWin.show();
    clampPetInPlace();
    startCursorPolling();
    startDropTarget();
    return petWin;
  }
  const anchor = petAnchor();
  petWin = new BrowserWindow({
    width: WIN_W,
    height: WIN_H,
    x: anchor.x,
    y: anchor.y,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  petWin.setAlwaysOnTop(true, "screen-saver");
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  petWin.setBackgroundColor("#00000000");
  petWin.setIgnoreMouseEvents(true, { forward: true });
  petWin.setBounds({ x: anchor.x, y: anchor.y, width: WIN_W, height: WIN_H });
  petWin.webContents.on("will-navigate", (event) => event.preventDefault());
  loadApp(petWin, true);
  petWin.webContents.on("did-finish-load", () => {
    clampPetInPlace();
    if (pendingSummon) petWin.webContents.send("desktop-pet-changed", pendingSummon);
    petWin.webContents.send("desktop-settings-changed", desktopSettings);
  });
  petWin.on("show", () => {
    startCursorPolling();
    startDropTarget();
  });
  petWin.on("hide", () => {
    stopCursorPolling();
    stopDropTarget();
  });
  petWin.on("closed", () => {
    petWin = null;
    stopCursorPolling();
    stopDropTarget();
    closeDropTarget();
    closeTargetOverlay();
  });
  startCursorPolling();
  startDropTarget();
  return petWin;
}

function petMustCatchMouse() {
  return Boolean(dropHovering);
}

function setDropHover(over) {
  const next = Boolean(over) && Boolean(desktopSettings.helperTrashDrop);
  if (dropHovering === next) return;
  dropHovering = next;
  notifyPet("desktop-file-hover", dropHovering);
  logDrop("hover-cue", { over: dropHovering });
  if (dropHovering) applyPetIgnoreMouse(false);
}

function applyPetIgnoreMouse(ignore) {
  if (!petWin || petWin.isDestroyed()) return;
  petWin.setIgnoreMouseEvents(petMustCatchMouse() ? false : Boolean(ignore), { forward: true });
}

function closeDropTarget() {
  const win = dropWin;
  dropWin = null;
  dropPointer = null;
  if (win && !win.isDestroyed()) win.close();
}

function dropLogPath() {
  return dropDebugFile(app.getPath("appData"), app.getPath("userData"));
}

function logDrop(event, payload) {
  appendDropDebug(dropLogPath(), event, payload);
}

function physicalRect(rect) {
  try {
    if (typeof screen.dipToScreenRect === "function") return screen.dipToScreenRect(null, rect);
  } catch {
    // Fall back to scaleFactor conversion.
  }
  const display = screen.getDisplayMatching(rect);
  return scaleRect(rect, display?.scaleFactor || 1);
}

function logDropBounds(reason) {
  if (!petWin || petWin.isDestroyed() || !dropWin || dropWin.isDestroyed()) return;
  const petDip = petWin.getBounds();
  const dropDip = dropWin.getBounds();
  const spriteDip = petDropHitRect(petDip);
  const key = `${dropDip.x},${dropDip.y},${dropDip.width},${dropDip.height},${dropWin.isVisible()}`;
  const now = Date.now();
  if (now - lastDropBoundsLogAt < 500) return;
  if (key === lastDropBoundsKey && now - lastDropBoundsLogAt < 2000) return;
  lastDropBoundsKey = key;
  lastDropBoundsLogAt = now;
  const display = screen.getDisplayMatching(petDip);
  logDrop("dropWin-bounds", {
    reason,
    visible: dropWin.isVisible(),
    ready: dropReady,
    scaleFactor: display?.scaleFactor || 1,
    petDip,
    dropDip,
    spriteDip,
    petPhysical: physicalRect(petDip),
    dropPhysical: physicalRect(dropDip),
    spritePhysical: physicalRect(spriteDip),
  });
}

function syncDropTarget() {
  if (trashConfirmOpen) {
    if (dropWin && !dropWin.isDestroyed() && dropWin.isVisible()) dropWin.hide();
    return;
  }
  if (!dropWin || dropWin.isDestroyed() || !petWin || petWin.isDestroyed() || !petWin.isVisible()) {
    if (dropWin && !dropWin.isDestroyed() && dropWin.isVisible()) dropWin.hide();
    return;
  }
  const rect = petDropHitRect(petWin.getBounds());
  dropWin.setBounds(rect);
  if (helperRuntime?.isParcelReady?.()) dropWin.setIgnoreMouseEvents(true, { forward: true });
  else dropWin.setIgnoreMouseEvents(false);
  if (dropReady && !dropWin.isVisible()) dropWin.showInactive();
  if (dropReady) dropWin.moveTop();
  logDropBounds("sync");
}

function tickDropTarget() {
  syncDropTarget();
  if (!petWin || petWin.isDestroyed() || !petWin.isVisible()) return;
  const cursor = screen.getCursorScreenPoint();
  const petDip = petWin.getBounds();
  const dropRect = petDropHitRect(petDip);
  const display = screen.getDisplayMatching(petDip);
  if (cursorHitsDropRect(cursor, dropRect, display?.scaleFactor || 1) || petMustCatchMouse()) {
    applyPetIgnoreMouse(false);
  }
}

function createDropTarget() {
  if (dropWin && !dropWin.isDestroyed()) return dropWin;
  dropReady = false;
  dropWin = new BrowserWindow({
    width: 180,
    height: 180,
    show: false,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    focusable: false,
    fullscreenable: false,
    backgroundColor: "#01000000",
    webPreferences: {
      preload: path.join(__dirname, "dropTargetPreload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  dropWin.setAlwaysOnTop(true, "screen-saver");
  dropWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  dropWin.setIgnoreMouseEvents(false);
  dropWin.setBackgroundColor("#01000000");
  dropWin.setHasShadow(false);
  dropWin.webContents.on("will-navigate", (event) => event.preventDefault());
  dropWin.webContents.on("preload-error", (_event, preloadPath, error) => {
    logDrop("dropWin-preload-error", { preloadPath, error: String(error) });
  });
  dropWin.webContents.on("did-fail-load", (_event, code, desc) => {
    logDrop("dropWin-fail-load", { code, desc });
  });
  dropWin.webContents.on("did-finish-load", () => {
    dropReady = true;
    logDrop("dropWin-loaded", { bounds: dropWin && !dropWin.isDestroyed() ? dropWin.getBounds() : null });
    syncDropTarget();
  });
  logDrop("dropWin-create", { backgroundColor: "#01000000", sandbox: false, hasShadow: false });
  dropWin.loadFile(path.join(__dirname, "dropTarget.html"));
  dropWin.on("closed", () => {
    dropReady = false;
    if (dropWin === null) return;
    dropWin = null;
  });
  return dropWin;
}

function startDropTarget() {
  if (!petIsVisible()) return;
  createDropTarget();
  syncDropTarget();
  if (!dropPoll) dropPoll = setInterval(tickDropTarget, 40);
}

function stopDropTarget() {
  if (dropPoll) {
    clearInterval(dropPoll);
    dropPoll = null;
  }
  if (hoverLeaveTimer) {
    clearTimeout(hoverLeaveTimer);
    hoverLeaveTimer = null;
  }
  setDropHover(false);
  if (dropWin && !dropWin.isDestroyed()) dropWin.hide();
}

function registerDropIpc() {
  if (registerDropIpc.done) return;
  registerDropIpc.done = true;
  ipcMain.on("desktop-drop-debug", (_e, payload) => {
    logDrop(payload?.event || "renderer", payload || {});
  });
  ipcMain.on("desktop-file-drop", (_e, paths) => {
    if (hoverLeaveTimer) {
      clearTimeout(hoverLeaveTimer);
      hoverLeaveTimer = null;
    }
    setDropHover(false);
    logDrop("main-file-drop", { paths: normalizeDropPaths(paths) });
    queueDroppedFiles(paths);
  });
  ipcMain.on("desktop-file-hover", (_e, over) => {
    if (over) {
      if (hoverLeaveTimer) {
        clearTimeout(hoverLeaveTimer);
        hoverLeaveTimer = null;
      }
      setDropHover(true);
      return;
    }
    if (hoverLeaveTimer) clearTimeout(hoverLeaveTimer);
    hoverLeaveTimer = setTimeout(() => {
      hoverLeaveTimer = null;
      setDropHover(false);
    }, 220);
  });
  ipcMain.on("desktop-drop-pointer", (_e, payload) => {
    handleDropPointer(payload);
  });
}

function queueDroppedFiles(paths) {
  const next = normalizeDropPaths(paths);
  if (!next.length) {
    logDrop("main-drop-rejected", { reason: "empty-paths", paths });
    return;
  }
  const key = next.join("|");
  const now = Date.now();
  if (key === lastFileDropKey && now - lastFileDropAt < 800) {
    logDrop("main-drop-rejected", { reason: "deduped", paths: next, ageMs: now - lastFileDropAt });
    return;
  }
  lastFileDropKey = key;
  lastFileDropAt = now;
  if (!helperRuntime) {
    logDrop("main-drop-rejected", { reason: "helper-runtime-missing", paths: next });
    return;
  }
  helperRuntime.queueTrashDrop(next);
}

function handleDropPointer(payload) {
  if (!petWin || petWin.isDestroyed()) return;
  const type = payload?.type;
  if (type === "down" && payload.button === 0) {
    const bounds = petWin.getBounds();
    dropPointer = {
      startX: payload.screenX,
      startY: payload.screenY,
      originX: bounds.x,
      originY: bounds.y,
      moved: false,
    };
    notifyPet("desktop-motion", { active: true, state: "sit" });
    return;
  }
  if (type === "move" && dropPointer) {
    const dx = payload.screenX - dropPointer.startX;
    const dy = payload.screenY - dropPointer.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dropPointer.moved = true;
    if (!dropPointer.moved) return;
    placePetWindow(Math.round(dropPointer.originX + dx), Math.round(dropPointer.originY + dy));
    return;
  }
  if (type === "up" && dropPointer) {
    const moved = dropPointer.moved;
    dropPointer = null;
    clampPetInPlace();
    notifyPet("desktop-motion", { active: false });
    if (!moved) notifyPet("desktop-pet-click");
  }
}

function summonPet(payload) {
  if (!payload?.petId) return;
  if (refuseIfCooling()) return;
  beginFreshStayIfRestEnded();
  cancelTargetPlacement();
  pendingSummon = payload;
  const win = createPetWindow();
  if (!win) return;
  win.show();
  clampPetInPlace();
  win.webContents.send("desktop-pet-changed", payload);
  notifyCompanion("desktop-pet-changed", payload);
  startCursorPolling();
}

function hidePetWindowOnly() {
  cancelTargetPlacement();
  stopCursorPolling();
  stopDropTarget();
  if (petWin) petWin.hide();
}

function hidePet() {
  hidePetWindowOnly();
  notifyCompanion("desktop-pet-hidden");
}

function parkPet() {
  if (refuseIfCooling()) return;
  cancelTargetPlacement();
  if (!petWin) return;
  const roam = currentRoam();
  placePetWindow(roam.limits.maxX, roam.limits.maxY);
}

function sendPetCommand(command) {
  if (!petWin) return;
  petWin.webContents.send("pet-command", command);
}

function showPetMenu() {
  if (!petWin) return;
  const menu = Menu.buildFromTemplate([
    { label: t("petPat"), click: () => sendPetCommand("pet") },
    { label: t("feed"), click: () => sendPetCommand("feed") },
    { label: t("throwBall"), click: () => sendPetCommand("ball") },
    { label: t("renamePet"), click: () => sendPetCommand("rename") },
    { label: t("roamingArea"), submenu: roamMenuItems() },
    { label: t("openYard"), click: () => createCompanion() },
    { label: t("hidePet"), click: () => hidePet() },
    { type: "separator" },
    { label: t("quit"), click: () => app.quit() },
  ]);
  menu.popup({ window: petWin });
}

function trayTemplate() {
  return [
    { label: t("openCompanion"), click: () => createCompanion() },
    { label: t("openWebCourtyard"), click: () => openWebCourtyard() },
    {
      label: t("showPet"),
      click: () => {
        if (refuseIfCooling()) return;
        if (!petWin) createPetWindow();
        else {
          petWin.show();
          clampPetInPlace();
          startCursorPolling();
          startDropTarget();
        }
      },
    },
    { label: t("roamingArea"), submenu: roamMenuItems() },
    { label: t("desktopHelpers"), submenu: helperMenuItems() },
    { label: t("centerPet"), click: () => centerPetOnScreen() },
    { label: t("parkPet"), click: () => parkPet() },
    { type: "separator" },
    { label: t("quit"), click: () => app.quit() },
  ];
}

function refreshTray() {
  if (!tray) return;
  tray.setContextMenu(Menu.buildFromTemplate(trayTemplate()));
}

function buildTray() {
  const iconPath = path.join(__dirname, "..", app.isPackaged ? "dist" : "public", "favicon.png");
  const image = nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 });
  tray = new Tray(image);
  tray.setToolTip(t("trayTip"));
  refreshTray();
  tray.on("click", () => createCompanion());
}

function handleProtocolArgv(argv) {
  const url = findProtocolUrl(argv);
  if (!url) return false;
  const summon = parseSummon(url);
  if (summon) summonPet(summon);
  else bringPetToFront();
  return true;
}

function openWebCourtyard() {
  return shell.openExternal(WEB_COURTYARD_URL);
}

function launchDirectSession() {
  bringPetToFront();
  openWebCourtyard();
}

if (gotLock) {
  app.on("second-instance", (_event, argv) => {
    if (handleProtocolArgv(argv)) return;
    launchDirectSession();
  });

  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleProtocolArgv([url]);
  });

  app.whenReady().then(() => {
    desktopSettings = readSettings(userDataPath());
    registerProtocol();
    buildTray();
    startHelperRuntime();
    registerDropIpc();

    screen.on("display-metrics-changed", () => {
      cancelTargetPlacement();
      currentRoam();
      clampPetInPlace();
    });
    screen.on("display-removed", () => {
      cancelTargetPlacement();
      currentRoam();
      clampPetInPlace();
    });

    const launchedByProtocol = handleProtocolArgv(process.argv);
    if (!launchedByProtocol) launchDirectSession();
    if (process.argv.includes("--draw-roam-area") || process.env.DRAW_ROAM_AREA === "1") startRoamDraw();
    if (process.env.HELPER_DEMO === "trash" || process.env.HELPER_DEMO === "parcel") {
      setTimeout(() => helperRuntime?.runDemo(process.env.HELPER_DEMO), 1600);
    }

    ipcMain.handle("pet-move", (_e, payload) => {
      if (!petWin) return null;
      const x = payload?.x;
      const y = payload?.y;
      const facing = payload?.facing === -1 ? -1 : 1;
      return placePetWindow(x, y, facing);
    });
    ipcMain.handle("pet-clamp", () => clampPetInPlace());
    ipcMain.handle("pet-bounds", () => {
      const placed = clampPetInPlace();
      if (!placed) return { x: 0, y: 0, width: WIN_W, height: WIN_H };
      return { x: placed.x, y: placed.y, width: WIN_W, height: WIN_H };
    });
    ipcMain.handle("screen-work-area", () => displayWorkArea(petWin));
    ipcMain.handle("roam-limits", () => {
      const roam = currentRoam();
      return { ...roam.limits, preset: roam.preset };
    });
    ipcMain.handle("desktop-settings", () => desktopSettings);
    ipcMain.handle("set-roam-preset", (_e, preset) => {
      if (preset === "custom") {
        startRoamDraw();
        return desktopSettings;
      }
      applyRoamSettings({ ...desktopSettings, roamPreset: preset });
      return desktopSettings;
    });
    ipcMain.handle("leave-cooldown", () => currentCooldown());
    ipcMain.handle("start-leave-cooldown", (_e, petId) => {
      const record = startCooldown(userDataPath(), petId || "");
      const clock = readClockFile(userDataPath());
      if (clock) saveClock(markClockPendingReset(clock));
      stopCursorPolling();
      notifyCompanion("desktop-leave-cooldown", record);
      return record;
    });
    ipcMain.handle("desktop-clock", (_e, sessions) => currentClock(sessions));
    ipcMain.handle("save-desktop-clock", (_e, clock) => saveClock(clock));
    ipcMain.on("open-companion", () => createCompanion());
    ipcMain.on("park-pet", () => parkPet());
    ipcMain.on("hide-pet", () => hidePet());
    ipcMain.on("quit-app", () => app.quit());
    ipcMain.on("pet-menu", () => showPetMenu());
    ipcMain.on("start-roam-draw", () => startRoamDraw());
    ipcMain.on("pet-busy", (_e, busy) => {
      petBusy = Boolean(busy);
      if (petBusy) stopCursorChase(true);
    });
    ipcMain.on("helper-hold", (_e, hold) => {
      helperHold = Boolean(hold);
      logDrop("helper-hold", { hold: helperHold });
      if (!helperHold) helperRuntime?.drain();
    });
    ipcMain.on("desktop-trash-confirm", (_e, accepted) => {
      helperRuntime?.answerTrashConfirm(accepted);
    });
    ipcMain.on("desktop-open-parcel", () => {
      helperRuntime?.openParcel();
    });
    ipcMain.on("pet-personality", (_e, payload) => {
      petPersonality = payload?.personality || petPersonality;
      petWarmed = Boolean(payload?.warmed);
    });
    ipcMain.on("desktop-pet", (_e, payload) => {
      const petId = typeof payload === "string" ? payload : payload?.petId;
      summonPet({
        petId,
        name: payload?.name || "",
        breedId: payload?.breedId || "",
      });
    });
    ipcMain.on("ignore-mouse", (_e, ignore) => {
      applyPetIgnoreMouse(ignore);
    });
    ipcMain.on("start-desktop-target-placement", (_e, payload) => {
      startTargetPlacement(payload?.mode, payload);
    });
    ipcMain.on("desktop-target-drop", (_e, payload) => {
      beginChase(payload?.screenX, payload?.screenY);
    });
    ipcMain.on("desktop-target-cancel", () => {
      cancelTargetPlacement();
    });
    ipcMain.on("roam-draw-cancel", () => closeRoamDraw());
    ipcMain.on("roam-draw-finish", (_e, payload) => {
      const work = screen.getPrimaryDisplay().workArea;
      const start = {
        x: payload?.start?.x,
        y: payload?.start?.y,
      };
      const end = {
        x: payload?.end?.x,
        y: payload?.end?.y,
      };
      const rect = customRectFromDrag(start, end, work);
      closeRoamDraw();
      if (!rect) {
        startRoamDraw();
        dialog.showMessageBox({
          type: "info",
          message: t("roamAreaSmall"),
        });
        return;
      }
      applyRoamSettings({ ...desktopSettings, roamPreset: "custom", customArea: rect });
    });
  });
}

app.on("window-all-closed", () => {
  // Keep the tray app alive so the transparent pet can be summoned again.
});
