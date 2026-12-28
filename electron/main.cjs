const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require("electron");
const path = require("path");
const { t } = require("./locale.cjs");

const isDev = !app.isPackaged;
let companionWin = null;
let petWin = null;
let tray = null;
let pendingSummon = null;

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

function petAnchor() {
  const work = screen.getPrimaryDisplay().workArea;
  const width = 380;
  const height = 460;
  return {
    width,
    height,
    x: work.x + work.width - width - 24,
    y: work.y + work.height - height,
  };
}

function createPetWindow() {
  if (petWin) {
    petWin.show();
    return petWin;
  }
  const anchor = petAnchor();
  petWin = new BrowserWindow({
    width: anchor.width,
    height: anchor.height,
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
  loadApp(petWin, true);
  petWin.webContents.on("did-finish-load", () => {
    if (pendingSummon) petWin.webContents.send("desktop-pet-changed", pendingSummon);
  });
  petWin.on("closed", () => {
    petWin = null;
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
  pendingSummon = payload;
  const win = createPetWindow();
  win.show();
  win.webContents.send("desktop-pet-changed", payload);
  notifyCompanion("desktop-pet-changed", payload);
}

function hidePet() {
  if (petWin) petWin.hide();
  notifyCompanion("desktop-pet-hidden");
}

function parkPet() {
  if (!petWin) return;
  const work = screen.getPrimaryDisplay().workArea;
  const [width, height] = petWin.getSize();
  petWin.setPosition(work.x + work.width - width - 12, work.y + work.height - height);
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
      {
        label: t("showPet"),
        click: () => {
          if (!petWin) createPetWindow();
          else petWin.show();
        },
      },
      { label: t("parkPet"), click: () => parkPet() },
      { type: "separator" },
      { label: t("quit"), click: () => app.quit() },
    ]),
  );
  tray.on("click", () => createCompanion());
}

function handleProtocolArgv(argv) {
  const summon = parseSummon(findProtocolUrl(argv));
  if (summon) summonPet(summon);
  return Boolean(summon);
}

if (gotLock) {
  app.on("second-instance", (_event, argv) => {
    if (!handleProtocolArgv(argv) && companionWin) {
      companionWin.show();
      companionWin.focus();
    } else if (!companionWin && !findProtocolUrl(argv)) {
      createCompanion();
    }
  });

  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleProtocolArgv([url]);
  });

  app.whenReady().then(() => {
    registerProtocol();
    buildTray();

    const launchedByProtocol = handleProtocolArgv(process.argv);
    if (!launchedByProtocol) createCompanion();

    ipcMain.on("pet-move", (_e, { x, y }) => {
      if (!petWin) return;
      petWin.setPosition(Math.round(x), Math.round(y));
    });
    ipcMain.handle("pet-bounds", () => (petWin ? petWin.getBounds() : { x: 0, y: 0, width: 380, height: 460 }));
    ipcMain.handle("screen-work-area", () => screen.getPrimaryDisplay().workArea);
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
  });
}

app.on("window-all-closed", () => {
  // Keep the tray app alive so the transparent pet can be summoned again.
});
