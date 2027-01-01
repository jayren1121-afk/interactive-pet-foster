const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("trashConfirm", {
  answer: (accepted) => ipcRenderer.send("desktop-trash-confirm", Boolean(accepted)),
});
