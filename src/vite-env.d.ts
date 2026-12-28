/// <reference types="vite/client" />

interface DesktopSummon {
  petId: string;
  name?: string;
  breedId?: string;
}

interface FureverDesktop {
  isDesktop: boolean;
  movePetWindow: (x: number, y: number) => void;
  getPetWindowBounds: () => Promise<{ x: number; y: number; width: number; height: number }>;
  getScreenWorkArea: () => Promise<{ x: number; y: number; width: number; height: number }>;
  openCompanion: () => void;
  parkPet: () => void;
  setIgnoreMouse: (ignore: boolean) => void;
  setDesktopPet: (petId: string, extra?: { name?: string; breedId?: string }) => void;
  hidePet: () => void;
  quitApp: () => void;
  showPetMenu: () => void;
  onDesktopPet: (callback: (payload: DesktopSummon) => void) => () => void;
  onDesktopHidden: (callback: () => void) => () => void;
  onPetCommand: (callback: (command: string) => void) => () => void;
}

interface Window {
  fureverDesktop?: FureverDesktop;
  desktopPet?: FureverDesktop;
}
