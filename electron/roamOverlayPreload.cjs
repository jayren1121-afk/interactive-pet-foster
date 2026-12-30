const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("roamOverlay", {
  finish: (start, end) => ipcRenderer.send("roam-draw-finish", { start, end }),
  cancel: () => ipcRenderer.send("roam-draw-cancel"),
});
