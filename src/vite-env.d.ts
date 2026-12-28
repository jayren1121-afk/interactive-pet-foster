/// <reference types="vite/client" />

interface DesktopSummon {
  petId: string;
  name?: string;
  breedId?: string;
}

interface FureverDesktop {
  isDesktop: boolean;
  movePetWindow: (x: number, y: number, facing?: 1 | -1) => Promise<{
    x: number;
    y: number;
    width: number;
    height: number;
    hitLeft: boolean;
    hitRight: boolean;
    facing: 1 | -1;
  } | null>;
  clampPetWindow: () => Promise<{ x: number; y: number; width: number; height: number } | null>;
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
  startDesktopTargetPlacement: (
    mode: "ball" | "treat",
    extra?: { personality?: string; warmed?: boolean },
  ) => void;
  onDesktopChase: (callback: (payload: {
    phase: "placing" | "waiting" | "running" | "arrived" | "cancelled";
    mode?: "ball" | "treat";
    facing?: 1 | -1;
  }) => void) => () => void;
}

interface Window {
  fureverDesktop?: FureverDesktop;
  desktopPet?: FureverDesktop;
}
