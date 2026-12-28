const { app, BrowserWindow, Tray, Menu, ipcMain, screen, nativeImage } = require("electron");
const path = require("path");
const { t } = require("./locale.cjs");

const isDev = !app.isPackaged;
let companionWin = null;
let petWin = null;
let tray = null;
let parked = false;

function loadApp(win, widget) {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    const url = widget
      ? `${process.env.VITE_DEV_SERVER_URL}?widget=1`
      : process.env.VITE_DEV_SERVER_URL;
    return win.loadURL(url);
  }
  const index = path.join(__dirname, "..", "dist", "index.html");
  return widget ? win.loadFile(index, { query: { widget: "1" } }) : win.loadFile(index);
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

function createPetWindow() {
  const work = screen.getPrimaryDisplay().workArea;
  const width = 280;
  const height = 260;
  petWin = new BrowserWindow({
    width,
    height,
    x: work.x + work.width - width - 24,
    y: work.y + work.height - height,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  petWin.setAlwaysOnTop(true, "screen-saver");
  petWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  loadApp(petWin, true);
  petWin.on("closed", () => {
    petWin = null;
  });
}

function parkPet() {
  if (!petWin) return;
  parked = true;
  const work = screen.getPrimaryDisplay().workArea;
  const [width, height] = petWin.getSize();
  petWin.setPosition(work.x + work.width - width - 12, work.y + work.height - height);
}

function buildTray() {
  const iconPath = path.join(__dirname, "..", app.isPackaged ? "dist" : "public", "favicon.png");
  const image = nativeImage.createFromPath(iconPath).resize({ width: 18, height: 18 });
  tray = new Tray(image);
  tray.setToolTip(t("trayTip"));
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: t("openCompanion"), click: () => createCompanion() },
      { label: t("showPet"), click: () => { if (!petWin) createPetWindow(); else petWin.show(); } },
      { label: t("parkPet"), click: () => parkPet() },
      { type: "separator" },
      { label: t("quit"), click: () => app.quit() },
    ]),
  );
  tray.on("click", () => createCompanion());
}

app.whenReady().then(() => {
  createPetWindow();
  createCompanion();
  buildTray();

  ipcMain.on("pet-move", (_e, { x, y }) => {
    if (!petWin || parked) return;
    petWin.setPosition(Math.round(x), Math.round(y));
  });
  ipcMain.handle("pet-bounds", () => (petWin ? petWin.getBounds() : { x: 0, y: 0, width: 280, height: 260 }));
  ipcMain.handle("screen-work-area", () => screen.getPrimaryDisplay().workArea);
  ipcMain.on("open-companion", () => createCompanion());
  ipcMain.on("park-pet", () => parkPet());
  ipcMain.on("desktop-pet", (_e, petId) => {
    if (!petWin) createPetWindow();
    else {
      petWin.show();
      petWin.webContents.send("desktop-pet-changed", petId);
    }
  });
  ipcMain.on("ignore-mouse", (_e, ignore) => {
    if (petWin) petWin.setIgnoreMouseEvents(Boolean(ignore), { forward: true });
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
