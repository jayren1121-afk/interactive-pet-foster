const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage, shell } = require("electron");
const path = require("path");
const { t } = require("./locale.cjs");
const {
  WIN_W,
  WIN_H,
  PET_ANCHOR_X,
  CATCH_RADIUS_PX,
  CHASE_TIMEOUT_MS,
  clampPetPosition,
  bounceFacing,
  bottomCenterPosition,
  petWindowTargetForScreenPoint,
  petSpriteCenter,
  desktopChaseSpeed,
} = require("./petBounds.cjs");

const isDev = !app.isPackaged;
const WEB_COURTYARD_URL = process.env.WEB_COURTYARD_URL || "https://furever-yard-9x4k2m.pages.dev";
let companionWin = null;
let petWin = null;
let overlayWin = null;
let tray = null;
let pendingSummon = null;
let chaseTimer = null;
let chaseToken = 0;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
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

function petAnchor() {
  const work = screen.getPrimaryDisplay().workArea;
  const pos = bottomCenterPosition(work);
  return {
    width: WIN_W,
    height: WIN_H,
    x: pos.x,
    y: pos.y,
  };
}

function placePetWindow(x, y, facing = 1) {
  if (!petWin || petWin.isDestroyed()) return null;
  const work = displayWorkArea(petWin);
  const clamped = clampPetPosition(x, y, work, WIN_W, WIN_H);
  petWin.setBounds({
    x: clamped.x,
    y: clamped.y,
    width: WIN_W,
    height: WIN_H,
  });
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

function beginChase(screenX, screenY) {
  if (!overlayWin || overlayWin.isDestroyed() || !petWin || petWin.isDestroyed()) return;
  const meta = overlayWin.chaseMeta || { mode: "ball", personality: "steady", warmed: false };
  const work = displayWorkArea(petWin);
  const dest = petWindowTargetForScreenPoint(screenX, screenY, work);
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
    personality: meta?.personality || "steady",
    warmed: Boolean(meta?.warmed),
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

function centerPetOnScreen() {
  cancelTargetPlacement();
  if (!petWin) createPetWindow();
  if (!petWin || petWin.isDestroyed()) return;
  const work = screen.getPrimaryDisplay().workArea;
  const pos = bottomCenterPosition(work);
  petWin.setBounds({
    x: pos.x,
    y: pos.y,
    width: WIN_W,
    height: WIN_H,
  });
  petWin.show();
}

function petIsOffscreen() {
  if (!petWin || petWin.isDestroyed()) return true;
  const bounds = petWin.getBounds();
  const work = displayWorkArea(petWin);
  const clamped = clampPetPosition(bounds.x, bounds.y, work, WIN_W, WIN_H);
  return clamped.x !== bounds.x || clamped.y !== bounds.y || bounds.width !== WIN_W || bounds.height !== WIN_H;
}

function bringPetToFront() {
  if (!petWin || petWin.isDestroyed()) {
    createPetWindow();
    return;
  }
  petWin.show();
  if (petIsOffscreen()) centerPetOnScreen();
  else clampPetInPlace();
}

function createPetWindow() {
  if (petWin) {
    petWin.show();
    clampPetInPlace();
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
  petWin.setBounds({ x: anchor.x, y: anchor.y, width: WIN_W, height: WIN_H });
  loadApp(petWin, true);
  petWin.webContents.on("did-finish-load", () => {
    clampPetInPlace();
    if (pendingSummon) petWin.webContents.send("desktop-pet-changed", pendingSummon);
  });
  petWin.on("closed", () => {
    petWin = null;
    closeTargetOverlay();
  });
  return petWin;
}

function notifyCompanion(channel, payload) {
  if (companionWin && !companionWin.isDestroyed()) {
    companionWin.webContents.send(channel, payload);
  }
}

function summonPet(payload) {
  if (!payload?.petId) return;
  cancelTargetPlacement();
  pendingSummon = payload;
  const win = createPetWindow();
  win.show();
  clampPetInPlace();
  win.webContents.send("desktop-pet-changed", payload);
  notifyCompanion("desktop-pet-changed", payload);
}

function hidePet() {
  cancelTargetPlacement();
  if (petWin) petWin.hide();
  notifyCompanion("desktop-pet-hidden");
}

function parkPet() {
  cancelTargetPlacement();
  if (!petWin) return;
  const work = displayWorkArea(petWin);
  const parked = clampPetPosition(
    work.x + work.width - WIN_W - 12,
    work.y + work.height - WIN_H,
    work,
  );
  placePetWindow(parked.x, parked.y);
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
    { label: t("openYard"), click: () => createCompanion() },
    { label: t("hidePet"), click: () => hidePet() },
    { type: "separator" },
    { label: t("quit"), click: () => app.quit() },
  ]);
  menu.popup({ window: petWin });
}

function buildTray() {
  const iconPath = path.join(__dirname, "..", app.isPackaged ? "dist" : "public", "favicon.png");
  const image = nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 });
  tray = new Tray(image);
  tray.setToolTip(t("trayTip"));
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: t("openCompanion"), click: () => createCompanion() },
      { label: t("openWebCourtyard"), click: () => openWebCourtyard() },
      {
        label: t("showPet"),
        click: () => {
          if (!petWin) createPetWindow();
          else {
            petWin.show();
            clampPetInPlace();
          }
        },
      },
      { label: t("centerPet"), click: () => centerPetOnScreen() },
      { label: t("parkPet"), click: () => parkPet() },
      { type: "separator" },
      { label: t("quit"), click: () => app.quit() },
    ]),
  );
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
    registerProtocol();
    buildTray();

    screen.on("display-metrics-changed", () => {
      cancelTargetPlacement();
      clampPetInPlace();
    });
    screen.on("display-removed", () => {
      cancelTargetPlacement();
      clampPetInPlace();
    });

    const launchedByProtocol = handleProtocolArgv(process.argv);
    if (!launchedByProtocol) launchDirectSession();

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
    ipcMain.on("open-companion", () => createCompanion());
    ipcMain.on("park-pet", () => parkPet());
    ipcMain.on("hide-pet", () => hidePet());
    ipcMain.on("quit-app", () => app.quit());
    ipcMain.on("pet-menu", () => showPetMenu());
    ipcMain.on("desktop-pet", (_e, payload) => {
      const petId = typeof payload === "string" ? payload : payload?.petId;
      summonPet({
        petId,
        name: payload?.name || "",
        breedId: payload?.breedId || "",
      });
    });
    ipcMain.on("ignore-mouse", (_e, ignore) => {
      if (petWin) petWin.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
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
  });
}

app.on("window-all-closed", () => {
  // Keep the tray app alive so the transparent pet can be summoned again.
});
