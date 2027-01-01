const { contextBridge, ipcRenderer } = require("electron");

let webUtils = null;
let webUtilsError = "";
try {
  webUtils = require("electron").webUtils;
  ipcRenderer.send("desktop-drop-debug", {
    source: "petWin",
    event: "preload-ok",
    webUtils: Boolean(webUtils && typeof webUtils.getPathForFile === "function"),
  });
} catch (error) {
  webUtilsError = String(error && error.message ? error.message : error);
  ipcRenderer.send("desktop-drop-debug", {
    source: "petWin",
    event: "preload-fail",
    error: webUtilsError,
  });
}

function pickDropEffect(effectAllowed) {
  const allowed = String(effectAllowed || "all").trim().toLowerCase();
  if (allowed === "none") return "none";
  if (!allowed || allowed === "all" || allowed === "uninitialized" || allowed.includes("copy")) return "copy";
  if (allowed.includes("move")) return "move";
  if (allowed.includes("link")) return "link";
  return "copy";
}

const desktopApi = {
  isDesktop: true,
  movePetWindow: (x, y, facing) => ipcRenderer.invoke("pet-move", { x, y, facing }),
  clampPetWindow: () => ipcRenderer.invoke("pet-clamp"),
  getPetWindowBounds: () => ipcRenderer.invoke("pet-bounds"),
  getScreenWorkArea: () => ipcRenderer.invoke("screen-work-area"),
  getRoamLimits: () => ipcRenderer.invoke("roam-limits"),
  getDesktopSettings: () => ipcRenderer.invoke("desktop-settings"),
  setRoamPreset: (preset) => ipcRenderer.invoke("set-roam-preset", preset),
  startRoamDraw: () => ipcRenderer.send("start-roam-draw"),
  openCompanion: () => ipcRenderer.send("open-companion"),
  parkPet: () => ipcRenderer.send("park-pet"),
  setIgnoreMouse: (ignore) => ipcRenderer.send("ignore-mouse", ignore),
  setDesktopPet: (petId, extra) => ipcRenderer.send("desktop-pet", { petId, ...(extra || {}) }),
  hidePet: () => ipcRenderer.send("hide-pet"),
  quitApp: () => ipcRenderer.send("quit-app"),
  showPetMenu: () => ipcRenderer.send("pet-menu"),
  getLeaveCooldown: () => ipcRenderer.invoke("leave-cooldown"),
  startLeaveCooldown: (petId) => ipcRenderer.invoke("start-leave-cooldown", petId),
  getDesktopClock: (sessions) => ipcRenderer.invoke("desktop-clock", sessions),
  saveDesktopClock: (clock) => ipcRenderer.invoke("save-desktop-clock", clock),
  setPetBusy: (busy) => ipcRenderer.send("pet-busy", Boolean(busy)),
  setPetPersonality: (payload) => ipcRenderer.send("pet-personality", payload || {}),
  onDesktopPet: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-pet-changed", listener);
    return () => ipcRenderer.removeListener("desktop-pet-changed", listener);
  },
  onDesktopHidden: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("desktop-pet-hidden", listener);
    return () => ipcRenderer.removeListener("desktop-pet-hidden", listener);
  },
  onLeaveCooldown: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-leave-cooldown", listener);
    return () => ipcRenderer.removeListener("desktop-leave-cooldown", listener);
  },
  onDesktopSettings: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-settings-changed", listener);
    return () => ipcRenderer.removeListener("desktop-settings-changed", listener);
  },
  onDesktopMotion: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-motion", listener);
    return () => ipcRenderer.removeListener("desktop-motion", listener);
  },
  onPetCommand: (callback) => {
    const listener = (_event, command) => callback(command);
    ipcRenderer.on("pet-command", listener);
    return () => ipcRenderer.removeListener("pet-command", listener);
  },
  startDesktopTargetPlacement: (mode, extra) => {
    ipcRenderer.send("start-desktop-target-placement", { mode, ...(extra || {}) });
  },
  onDesktopChase: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-chase", listener);
    return () => ipcRenderer.removeListener("desktop-chase", listener);
  },
  pathForFile: (file) => {
    try {
      if (webUtils && typeof webUtils.getPathForFile === "function") {
        const next = webUtils.getPathForFile(file);
        if (next) return next;
      }
    } catch {
      // Fall through to the legacy File.path value if it exists.
    }
    return file?.path || "";
  },
  dropFiles: (paths) => ipcRenderer.send("desktop-file-drop", paths),
  answerTrashConfirm: (accepted) => ipcRenderer.send("desktop-trash-confirm", Boolean(accepted)),
  openDownloadParcel: () => ipcRenderer.send("desktop-open-parcel"),
  onDesktopHelper: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-helper", listener);
    return () => ipcRenderer.removeListener("desktop-helper", listener);
  },
  onDesktopFileHover: (callback) => {
    const listener = (_event, over) => callback(Boolean(over));
    ipcRenderer.on("desktop-file-hover", listener);
    return () => ipcRenderer.removeListener("desktop-file-hover", listener);
  },
  onDesktopPetClick: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("desktop-pet-click", listener);
    return () => ipcRenderer.removeListener("desktop-pet-click", listener);
  },
};

function pathForDroppedFile(file) {
  try {
    if (webUtils && typeof webUtils.getPathForFile === "function") {
      const next = webUtils.getPathForFile(file);
      if (next) return next;
    }
  } catch {
    // Fall through to the legacy File.path value if it exists.
  }
  return file?.path || "";
}

function pathsFromDrop(dataTransfer) {
  const paths = [];
  const files = dataTransfer?.files;
  if (!files) return paths;
  for (const file of Array.from(files)) {
    const next = pathForDroppedFile(file);
    if (next) paths.push(next);
  }
  return paths;
}

function describeDrag(event) {
  const transfer = event.dataTransfer;
  return {
    types: transfer ? Array.from(transfer.types || []) : [],
    effectAllowed: transfer?.effectAllowed || "",
    dropEffect: transfer?.dropEffect || "",
    filesLength: transfer?.files ? transfer.files.length : 0,
  };
}

let lastPetDragOverLog = 0;

function installPetDropHandlers() {
  const allowDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = pickDropEffect(event.dataTransfer.effectAllowed);
  };
  const onEnter = (event) => {
    allowDrop(event);
    ipcRenderer.send("desktop-file-hover", true);
    ipcRenderer.send("desktop-drop-debug", { source: "petWin", event: "dragenter", ...describeDrag(event) });
  };
  const onOver = (event) => {
    allowDrop(event);
    const now = Date.now();
    if (now - lastPetDragOverLog >= 250) {
      lastPetDragOverLog = now;
      ipcRenderer.send("desktop-drop-debug", { source: "petWin", event: "dragover", ...describeDrag(event) });
    }
  };
  const onLeave = (event) => {
    if (event.relatedTarget) return;
    ipcRenderer.send("desktop-file-hover", false);
    ipcRenderer.send("desktop-drop-debug", { source: "petWin", event: "dragleave", ...describeDrag(event) });
  };
  const onDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    ipcRenderer.send("desktop-file-hover", false);
    const paths = pathsFromDrop(event.dataTransfer);
    ipcRenderer.send("desktop-drop-debug", {
      source: "petWin",
      event: "drop",
      ...describeDrag(event),
      paths,
      webUtilsError,
    });
    if (paths.length) ipcRenderer.send("desktop-file-drop", paths);
  };
  for (const target of [window, document]) {
    target.addEventListener("dragenter", onEnter, true);
    target.addEventListener("dragover", onOver, true);
    target.addEventListener("dragleave", onLeave, true);
    target.addEventListener("drop", onDrop, true);
  }
}

installPetDropHandlers();

contextBridge.exposeInMainWorld("fureverDesktop", desktopApi);
contextBridge.exposeInMainWorld("desktopPet", desktopApi);
