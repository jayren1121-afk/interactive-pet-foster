const { contextBridge, ipcRenderer } = require("electron");

const desktopApi = {
  isDesktop: true,
  movePetWindow: (x, y, facing) => ipcRenderer.invoke("pet-move", { x, y, facing }),
  clampPetWindow: () => ipcRenderer.invoke("pet-clamp"),
  getPetWindowBounds: () => ipcRenderer.invoke("pet-bounds"),
  getScreenWorkArea: () => ipcRenderer.invoke("screen-work-area"),
  openCompanion: () => ipcRenderer.send("open-companion"),
  parkPet: () => ipcRenderer.send("park-pet"),
  setIgnoreMouse: (ignore) => ipcRenderer.send("ignore-mouse", ignore),
  setDesktopPet: (petId, extra) => ipcRenderer.send("desktop-pet", { petId, ...(extra || {}) }),
  hidePet: () => ipcRenderer.send("hide-pet"),
  quitApp: () => ipcRenderer.send("quit-app"),
  showPetMenu: () => ipcRenderer.send("pet-menu"),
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
};

contextBridge.exposeInMainWorld("fureverDesktop", desktopApi);
contextBridge.exposeInMainWorld("desktopPet", desktopApi);
