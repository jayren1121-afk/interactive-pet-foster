const fs = require("fs");
const path = require("path");
const { BrowserWindow, app, screen, shell } = require("electron");
const {
  HELPER_THROTTLE_MS,
  DOWNLOAD_STABLE_MS,
  isCompletedDownloadName,
  shouldThrottle,
  downloadSizeStable,
  trashCornerPoint,
  recycleBinDir,
  recycleItemCount,
  uniqueExistingPaths,
} = require("./desktopHelpers.cjs");

function createHelperRuntime(api) {
  let helperBusy = false;
  let helperQueue = [];
  let trashWin = null;
  let recycleTimer = null;
  let recycleWatcher = null;
  let recycleCount = null;
  let recycleSuppressUntil = 0;
  let lastRecycleReactAt = 0;
  let lastDownloadAt = 0;
  let downloadWatcher = null;
  let downloadPoll = null;
  let knownDownloads = new Set();
  let pendingDownloads = new Map();
  let parcelPath = null;
  let parcelClickable = false;
  let confirmWait = null;

  function settings() {
    return api.getSettings();
  }

  function blocked() {
    return Boolean(
      api.isPetBusy()
      || api.isChaseBusy()
      || helperBusy
      || !api.petIsVisible()
      || api.isCooling(),
    );
  }

  function notify(payload) {
    api.notifyPet("desktop-helper", payload);
  }

  function drain() {
    if (blocked() || !helperQueue.length) return;
    const job = helperQueue.shift();
    helperBusy = true;
    Promise.resolve()
      .then(job)
      .catch(() => undefined)
      .finally(() => {
        helperBusy = false;
        drain();
      });
  }

  function enqueue(job) {
    helperQueue.push(job);
    drain();
  }

  function closeTrashCan() {
    const win = trashWin;
    trashWin = null;
    if (win && !win.isDestroyed()) win.close();
  }

  function showTrashCan() {
    closeTrashCan();
    const work = api.displayWorkArea();
    const roam = api.currentRoam(work);
    const corner = trashCornerPoint(roam.rect);
    const width = 72;
    const height = 80;
    const x = Math.round(Math.max(work.x + 8, Math.min(work.x + work.width - width - 8, corner.x - width / 2)));
    const y = Math.round(Math.max(work.y + 8, Math.min(work.y + work.height - height - 8, corner.y - height / 2)));
    trashWin = new BrowserWindow({
      x,
      y,
      width,
      height,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      hasShadow: false,
      focusable: false,
      fullscreenable: false,
      backgroundColor: "#00000000",
      webPreferences: {
        preload: path.join(__dirname, "helperOverlayPreload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    trashWin.setAlwaysOnTop(true, "screen-saver");
    trashWin.setIgnoreMouseEvents(true, { forward: true });
    trashWin.loadFile(path.join(__dirname, "helperOverlay.html"));
    trashWin.showInactive();
    return { x: x + width / 2, y: y + height / 2 };
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function askTrashConfirm() {
    if (settings().trashDropConfirmed) return Promise.resolve(true);
    api.setTrashConfirmOpen?.(true);
    notify({ phase: "confirm-trash" });
    return new Promise((resolve) => {
      confirmWait = resolve;
    });
  }

  function answerTrashConfirm(accepted) {
    api.setTrashConfirmOpen?.(false);
    if (accepted) api.saveSettings({ ...settings(), trashDropConfirmed: true });
    const resolve = confirmWait;
    confirmWait = null;
    if (resolve) resolve(Boolean(accepted));
  }

  async function runTrashDrop(paths) {
    const files = uniqueExistingPaths(paths);
    if (!files.length) return;
    api.stopCursorChase();
    const accepted = await askTrashConfirm();
    if (!accepted) {
      notify({ phase: "trash-cancel" });
      await wait(1800);
      notify({ phase: "idle" });
      return;
    }
    notify({ phase: "carry-file", count: files.length });
    await wait(700);
    const target = showTrashCan();
    await api.walkPetTo(target.x, target.y);
    if (trashWin && !trashWin.isDestroyed()) trashWin.webContents.send("helper-toss");
    notify({ phase: "toss-file", count: files.length });
    await wait(500);
    recycleSuppressUntil = Date.now() + 8000;
    let failed = 0;
    for (const filePath of files) {
      try {
        await shell.trashItem(filePath);
      } catch {
        failed += 1;
      }
    }
    closeTrashCan();
    notify({
      phase: failed ? "trash-fail" : "trash-done",
      count: files.length,
      failed,
    });
    await wait(2200);
    notify({ phase: "idle" });
  }

  async function runRecycleReact() {
    api.stopCursorChase();
    const target = showTrashCan();
    notify({ phase: "recycle-run" });
    await api.walkPetTo(target.x, target.y);
    notify({ phase: "recycle-happy" });
    await wait(2200);
    closeTrashCan();
    notify({ phase: "idle" });
  }

  async function runDownloadParcel(filePath) {
    api.stopCursorChase();
    parcelPath = filePath;
    parcelClickable = false;
    notify({ phase: "carry-parcel" });
    await wait(500);
    const work = api.displayWorkArea();
    const roam = api.currentRoam(work);
    const cursor = screen.getCursorScreenPoint();
    const inArea = cursor.x >= roam.rect.x
      && cursor.x <= roam.rect.x + roam.rect.width
      && cursor.y >= roam.rect.y
      && cursor.y <= roam.rect.y + roam.rect.height;
    const target = inArea
      ? cursor
      : { x: roam.rect.x + roam.rect.width / 2, y: roam.rect.y + roam.rect.height / 2 };
    await api.walkPetTo(target.x, target.y);
    parcelClickable = true;
    notify({ phase: "parcel-ready" });
    await wait(12000);
    if (parcelPath === filePath) {
      parcelPath = null;
      parcelClickable = false;
      notify({ phase: "idle" });
    }
  }

  function openParcel() {
    if (!parcelPath) return;
    try {
      shell.showItemInFolder(parcelPath);
    } catch {
      // Leave the parcel visible if the folder cannot be opened.
    }
    parcelPath = null;
    parcelClickable = false;
    notify({ phase: "idle" });
  }

  function queueTrashDrop(paths) {
    if (!settings().helperTrashDrop) return;
    if (!api.petIsVisible() || api.isCooling()) return;
    enqueue(() => runTrashDrop(paths));
  }

  function queueRecycleReact() {
    if (!settings().helperRecycleReact) return;
    if (!api.petIsVisible() || api.isCooling()) return;
    if (shouldThrottle(lastRecycleReactAt)) return;
    lastRecycleReactAt = Date.now();
    enqueue(() => runRecycleReact());
  }

  function queueDownload(filePath) {
    if (!settings().helperDownloadParcel) return;
    if (!api.petIsVisible() || api.isCooling()) return;
    if (shouldThrottle(lastDownloadAt)) return;
    lastDownloadAt = Date.now();
    enqueue(() => runDownloadParcel(filePath));
  }

  function pollRecycle() {
    const count = recycleItemCount();
    if (count == null) return;
    if (recycleCount == null) {
      recycleCount = count;
      return;
    }
    if (count > recycleCount && Date.now() >= recycleSuppressUntil) {
      queueRecycleReact();
    }
    recycleCount = count;
  }

  function startRecycleWatch() {
    stopRecycleWatch();
    recycleCount = recycleItemCount();
    const dir = recycleBinDir();
    if (dir) {
      try {
        recycleWatcher = fs.watch(dir, () => pollRecycle());
      } catch {
        recycleWatcher = null;
      }
    }
    recycleTimer = setInterval(pollRecycle, 3000);
  }

  function stopRecycleWatch() {
    if (recycleWatcher) {
      recycleWatcher.close();
      recycleWatcher = null;
    }
    if (recycleTimer) {
      clearInterval(recycleTimer);
      recycleTimer = null;
    }
  }

  function snapshotDownloads(dir) {
    try {
      return new Set(fs.readdirSync(dir).filter((name) => isCompletedDownloadName(name)));
    } catch {
      return new Set();
    }
  }

  function considerDownload(dir, name) {
    if (!isCompletedDownloadName(name)) return;
    if (knownDownloads.has(name)) return;
    const filePath = path.join(dir, name);
    let size = -1;
    try {
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) return;
      size = stat.size;
    } catch {
      return;
    }
    const previous = pendingDownloads.get(name);
    if (previous && downloadSizeStable(previous.size, size) && Date.now() - previous.at >= DOWNLOAD_STABLE_MS) {
      pendingDownloads.delete(name);
      knownDownloads.add(name);
      queueDownload(filePath);
      return;
    }
    pendingDownloads.set(name, { size, at: Date.now() });
  }

  function pollDownloads() {
    let dir = "";
    try {
      dir = app.getPath("downloads");
    } catch {
      return;
    }
    let names = [];
    try {
      names = fs.readdirSync(dir);
    } catch {
      return;
    }
    names.forEach((name) => considerDownload(dir, name));
  }

  function startDownloadWatch() {
    stopDownloadWatch();
    let dir = "";
    try {
      dir = app.getPath("downloads");
    } catch {
      return;
    }
    knownDownloads = snapshotDownloads(dir);
    try {
      downloadWatcher = fs.watch(dir, () => pollDownloads());
    } catch {
      downloadWatcher = null;
    }
    downloadPoll = setInterval(pollDownloads, 2500);
  }

  function stopDownloadWatch() {
    if (downloadWatcher) {
      downloadWatcher.close();
      downloadWatcher = null;
    }
    if (downloadPoll) {
      clearInterval(downloadPoll);
      downloadPoll = null;
    }
  }

  function start() {
    startRecycleWatch();
    startDownloadWatch();
  }

  function stop() {
    stopRecycleWatch();
    stopDownloadWatch();
    closeTrashCan();
    helperQueue = [];
    helperBusy = false;
  }

  async function runDemo(kind) {
    if (kind === "parcel") {
      await runDownloadParcel(path.join(app.getPath("downloads"), "demo-download.txt"));
      return;
    }
    notify({ phase: "carry-file", count: 1 });
    await wait(400);
    const target = showTrashCan();
    await api.walkPetTo(target.x, target.y);
    notify({ phase: "toss-file", count: 1 });
    await wait(8000);
  }

  return {
    isBusy: () => helperBusy || helperQueue.length > 0 || Boolean(confirmWait),
    isParcelReady: () => parcelClickable,
    drain,
    start,
    stop,
    queueTrashDrop,
    answerTrashConfirm,
    openParcel,
    runDemo,
    HELPER_THROTTLE_MS,
  };
}

module.exports = { createHelperRuntime };
