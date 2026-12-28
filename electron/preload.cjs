const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("fureverDesktop", {
  isDesktop: true,
  movePetWindow: (x, y) => ipcRenderer.send("pet-move", { x, y }),
  getPetWindowBounds: () => ipcRenderer.invoke("pet-bounds"),
  getScreenWorkArea: () => ipcRenderer.invoke("screen-work-area"),
  openCompanion: () => ipcRenderer.send("open-companion"),
  parkPet: () => ipcRenderer.send("park-pet"),
  setIgnoreMouse: (ignore) => ipcRenderer.send("ignore-mouse", ignore),
  setDesktopPet: (petId) => ipcRenderer.send("desktop-pet", petId),
});
