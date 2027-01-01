const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("helperOverlay", {
  onToss: (callback) => {
    const listener = () => callback();
    ipcRenderer.on("helper-toss", listener);
    return () => ipcRenderer.removeListener("helper-toss", listener);
  },
});
