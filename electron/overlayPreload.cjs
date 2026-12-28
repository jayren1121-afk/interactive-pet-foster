const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopOverlay", {
  drop: (screenX, screenY) => ipcRenderer.send("desktop-target-drop", { screenX, screenY }),
  cancel: () => ipcRenderer.send("desktop-target-cancel"),
  onDropped: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on("desktop-overlay-dropped", listener);
    return () => ipcRenderer.removeListener("desktop-overlay-dropped", listener);
  },
});
