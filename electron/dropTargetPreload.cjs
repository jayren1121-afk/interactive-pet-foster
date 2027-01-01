const { ipcRenderer } = require("electron");

let webUtils = null;
let webUtilsError = "";
try {
  webUtils = require("electron").webUtils;
  ipcRenderer.send("desktop-drop-debug", {
    source: "dropWin",
    event: "preload-ok",
    webUtils: Boolean(webUtils && typeof webUtils.getPathForFile === "function"),
  });
} catch (error) {
  webUtilsError = String(error && error.message ? error.message : error);
  ipcRenderer.send("desktop-drop-debug", {
    source: "dropWin",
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

function pathForFile(file) {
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
    const next = pathForFile(file);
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

let lastDragOverLog = 0;

function allowDrop(event) {
  event.preventDefault();
  event.stopPropagation();
  if (event.dataTransfer) event.dataTransfer.dropEffect = pickDropEffect(event.dataTransfer.effectAllowed);
}

function installDropTarget() {
  const onEnter = (event) => {
    allowDrop(event);
    ipcRenderer.send("desktop-file-hover", true);
    ipcRenderer.send("desktop-drop-debug", { source: "dropWin", event: "dragenter", ...describeDrag(event) });
  };
  const onOver = (event) => {
    allowDrop(event);
    const now = Date.now();
    if (now - lastDragOverLog >= 250) {
      lastDragOverLog = now;
      ipcRenderer.send("desktop-drop-debug", { source: "dropWin", event: "dragover", ...describeDrag(event) });
    }
  };
  const onLeave = (event) => {
    if (event.relatedTarget) return;
    ipcRenderer.send("desktop-file-hover", false);
    ipcRenderer.send("desktop-drop-debug", { source: "dropWin", event: "dragleave", ...describeDrag(event) });
  };
  const onDrop = (event) => {
    event.preventDefault();
    event.stopPropagation();
    ipcRenderer.send("desktop-file-hover", false);
    const paths = pathsFromDrop(event.dataTransfer);
    ipcRenderer.send("desktop-drop-debug", {
      source: "dropWin",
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

  window.addEventListener("pointerdown", (event) => {
    ipcRenderer.send("desktop-drop-pointer", {
      type: "down",
      button: event.button,
      screenX: event.screenX,
      screenY: event.screenY,
    });
  });
  window.addEventListener("pointermove", (event) => {
    ipcRenderer.send("desktop-drop-pointer", {
      type: "move",
      button: event.button,
      screenX: event.screenX,
      screenY: event.screenY,
    });
  });
  window.addEventListener("pointerup", (event) => {
    ipcRenderer.send("desktop-drop-pointer", {
      type: "up",
      button: event.button,
      screenX: event.screenX,
      screenY: event.screenY,
    });
  });
  window.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    ipcRenderer.send("pet-menu");
  });
}

installDropTarget();
