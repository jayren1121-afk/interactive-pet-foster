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
  inspectDropPaths,
  confirmWindowBounds,
} = require("./desktopHelpers.cjs");

function createHelperRuntime(api) {
  let helperBusy = false;
  let helperQueue = [];
  let trashWin = null;
  let confirmWin = null;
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
  let drainRetry = null;
  let lastBlockedKey = "";

  function settings() {
    return api.getSettings();
  }

  function log(event, payload) {
    api.logDrop?.(event, payload || {});
  }

  function blockedReasons() {
    const reasons = [];
    if (api.isHelperHold?.() || (!api.isHelperHold && api.isPetBusy())) reasons.push("helper-hold");
    if (api.isChaseBusy()) reasons.push("chase-or-overlay");
    if (helperBusy) reasons.push("helper-busy");
    if (!api.petIsVisible()) reasons.push("pet-hidden");
    if (api.isCooling()) reasons.push("cooling");
    return reasons;
  }

  function blocked() {
    return blockedReasons().length > 0;
  }

  function notify(payload) {
    api.notifyPet("desktop-helper", payload);
  }

  function drain() {
    if (!helperQueue.length) return;
    const reasons = blockedReasons();
    if (reasons.length) {
      const key = reasons.join(",");
      if (key !== lastBlockedKey) {
        lastBlockedKey = key;
        log("helper-queue-blocked", { reasons, queued: helperQueue.length });
      }
      return;
    }
    lastBlockedKey = "";
    const job = helperQueue.shift();
    helperBusy = true;
    Promise.resolve()
      .then(job)
      .catch((error) => {
        log("helper-job-error", { message: String(error && error.message ? error.message : error) });
      })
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

  function closeConfirmWin() {
    const win = confirmWin;
    confirmWin = null;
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
      show: false,
      hasShadow: false,
      thickFrame: false,
      roundedCorners: false,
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
    trashWin.setHasShadow(false);
    trashWin.webContents.once("did-finish-load", () => {
      if (trashWin && !trashWin.isDestroyed()) trashWin.showInactive();
    });
    trashWin.loadFile(path.join(__dirname, "helperOverlay.html"));
    return { x: x + width / 2, y: y + height / 2 };
  }

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function showTrashConfirmWindow() {
    closeConfirmWin();
    const work = api.displayWorkArea();
    const pet = api.petBounds?.() || { x: work.x + 40, y: work.y + 40, width: 380, height: 460 };
    const bounds = confirmWindowBounds(pet, work);
    confirmWin = new BrowserWindow({
      ...bounds,
      show: false,
      transparent: true,
      frame: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      hasShadow: false,
      thickFrame: false,
      roundedCorners: false,
      focusable: true,
      fullscreenable: false,
      backgroundColor: "#00000000",
      webPreferences: {
        preload: path.join(__dirname, "trashConfirmPreload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
      },
    });
    confirmWin.setAlwaysOnTop(true, "screen-saver");
    confirmWin.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    confirmWin.setHasShadow(false);
    confirmWin.webContents.on("did-fail-load", (_event, code, desc) => {
      log("confirm-load-error", { code, desc });
      if (confirmWait) answerTrashConfirm(false);
    });
    confirmWin.webContents.on("did-finish-load", () => {
      if (!confirmWin || confirmWin.isDestroyed()) return;
      confirmWin.show();
      confirmWin.focus();
      confirmWin.moveTop();
      log("confirm-shown", { bounds: confirmWin.getBounds() });
    });
    confirmWin.on("closed", () => {
      if (confirmWin === null) return;
      confirmWin = null;
      if (confirmWait) answerTrashConfirm(false);
    });
    confirmWin.loadFile(path.join(__dirname, "trashConfirm.html"));
  }

  function askTrashConfirm() {
    if (settings().trashDropConfirmed) {
      log("confirm-skipped", { reason: "already-confirmed" });
      return Promise.resolve(true);
    }
    api.setTrashConfirmOpen?.(true);
    notify({ phase: "confirm-trash" });
    showTrashConfirmWindow();
    return new Promise((resolve) => {
      confirmWait = resolve;
    });
  }

  function answerTrashConfirm(accepted) {
    const yes = Boolean(accepted);
    log("confirm-answer", { accepted: yes });
    api.setTrashConfirmOpen?.(false);
    closeConfirmWin();
    if (yes) api.saveSettings({ ...settings(), trashDropConfirmed: true });
    const resolve = confirmWait;
    confirmWait = null;
    if (resolve) resolve(yes);
  }

  async function runTrashDrop(paths) {
    const inspected = inspectDropPaths(paths);
    log("drop-paths-checked", {
      existing: inspected.existing,
      missing: inspected.missing,
    });
    const files = inspected.existing;
    if (!files.length) {
      log("main-drop-rejected", { reason: "no-existing-files", missing: inspected.missing });
      notify({ phase: "trash-fail", count: 0, failed: inspected.missing.length });
      await wait(2200);
      notify({ phase: "idle" });
      return;
    }
    api.stopCursorChase();
    const accepted = await askTrashConfirm();
    if (!accepted) {
      notify({ phase: "trash-cancel" });
      await wait(1800);
      notify({ phase: "idle" });
      return;
    }
    log("carry-start", { count: files.length, paths: files });
    notify({ phase: "carry-file", count: files.length });
    await wait(700);
    const target = showTrashCan();
    await api.walkPetTo(target.x, target.y);
    log("carry-arrived", { x: target.x, y: target.y });
    if (trashWin && !trashWin.isDestroyed()) trashWin.webContents.send("helper-toss");
    notify({ phase: "toss-file", count: files.length });
    await wait(500);
    recycleSuppressUntil = Date.now() + 8000;
    let failed = 0;
    for (const filePath of files) {
      try {
        await shell.trashItem(filePath);
        log("trash-ok", { path: filePath });
      } catch (error) {
        failed += 1;
        log("trash-error", {
          path: filePath,
          message: String(error && error.message ? error.message : error),
        });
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
    if (!settings().helperTrashDrop) {
      log("main-drop-rejected", { reason: "helper-disabled", paths });
      return;
    }
    if (!api.petIsVisible()) {
      log("main-drop-rejected", { reason: "pet-hidden", paths });
      return;
    }
    if (api.isCooling()) {
      log("main-drop-rejected", { reason: "cooling", paths });
      return;
    }
    log("main-drop-accepted", { paths, queued: helperQueue.length + (helperBusy ? 1 : 0) });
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
    log("download-watch-event", { path: filePath, action: "queued" });
    enqueue(() => runDownloadParcel(filePath));
  }

  function pollRecycle() {
    const count = recycleItemCount();
    if (count == null) return;
    if (recycleCount == null) {
      recycleCount = count;
      return;
    }
    if (count !== recycleCount) {
      log("recycle-watch-event", {
        previous: recycleCount,
        count,
        suppressed: Date.now() < recycleSuppressUntil,
      });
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
      } catch (error) {
        recycleWatcher = null;
        log("recycle-watch-error", { dir, message: String(error && error.message ? error.message : error) });
      }
    }
    recycleTimer = setInterval(pollRecycle, 3000);
    log("recycle-watch-start", {
      dir: dir || null,
      count: recycleCount,
      watching: Boolean(recycleWatcher),
    });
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
      log("download-watch-event", { name, path: filePath, size, action: "ready" });
      queueDownload(filePath);
      return;
    }
    if (!previous) log("download-watch-event", { name, path: filePath, size, action: "seen" });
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
    } catch (error) {
      log("download-watch-error", { message: String(error && error.message ? error.message : error) });
      return;
    }
    knownDownloads = snapshotDownloads(dir);
    try {
      downloadWatcher = fs.watch(dir, () => pollDownloads());
    } catch (error) {
      downloadWatcher = null;
      log("download-watch-error", { dir, message: String(error && error.message ? error.message : error) });
    }
    downloadPoll = setInterval(pollDownloads, 2500);
    log("download-watch-start", {
      dir,
      known: knownDownloads.size,
      watching: Boolean(downloadWatcher),
    });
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
    if (!drainRetry) drainRetry = setInterval(() => drain(), 400);
  }

  function stop() {
    stopRecycleWatch();
    stopDownloadWatch();
    closeTrashCan();
    closeConfirmWin();
    helperQueue = [];
    helperBusy = false;
    if (drainRetry) {
      clearInterval(drainRetry);
      drainRetry = null;
    }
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
