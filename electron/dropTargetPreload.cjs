const { ipcRenderer, webUtils } = require("electron");

function pathsFromDrop(dataTransfer) {
  const paths = [];
  const files = dataTransfer?.files;
  if (!files) return paths;
  for (const file of Array.from(files)) {
    try {
      const next = webUtils.getPathForFile(file);
      if (next) paths.push(next);
    } catch {
      // Skip items with no disk path.
    }
  }
  return paths;
}

function installDropTarget() {
  const allowDrop = (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  };

  window.addEventListener("dragenter", (event) => {
    allowDrop(event);
    ipcRenderer.send("desktop-file-hover", true);
  });
  window.addEventListener("dragover", allowDrop);
  window.addEventListener("dragleave", (event) => {
    if (event.relatedTarget) return;
    ipcRenderer.send("desktop-file-hover", false);
  });
  window.addEventListener("drop", (event) => {
    event.preventDefault();
    ipcRenderer.send("desktop-file-hover", false);
    const paths = pathsFromDrop(event.dataTransfer);
    if (paths.length) ipcRenderer.send("desktop-file-drop", paths);
  });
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

window.addEventListener("DOMContentLoaded", installDropTarget);
