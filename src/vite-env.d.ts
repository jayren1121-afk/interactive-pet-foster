/// <reference types="vite/client" />

interface DesktopSummon {
  petId: string;
  name?: string;
  breedId?: string;
}

interface DesktopLeaveCooldown {
  until: number;
  petId?: string;
}

interface DesktopFosterClock {
  day: number;
  maxDays: number;
  startedAt: number;
  cansGifted: number;
  pets: number;
  feeds: number;
  plays: number;
  pendingReset: boolean;
}

interface DesktopRoamLimits {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  preset?: string;
}

interface DesktopSettings {
  roamPreset: string;
  customArea: { x: number; y: number; width: number; height: number } | null;
  helperTrashDrop?: boolean;
  helperRecycleReact?: boolean;
  helperDownloadParcel?: boolean;
  trashDropConfirmed?: boolean;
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
  getRoamLimits: () => Promise<DesktopRoamLimits>;
  getDesktopSettings: () => Promise<DesktopSettings>;
  setRoamPreset: (preset: string) => Promise<DesktopSettings>;
  startRoamDraw: () => void;
  openCompanion: () => void;
  parkPet: () => void;
  setIgnoreMouse: (ignore: boolean) => void;
  setDesktopPet: (petId: string, extra?: { name?: string; breedId?: string }) => void;
  hidePet: () => void;
  quitApp: () => void;
  showPetMenu: () => void;
  getLeaveCooldown: () => Promise<DesktopLeaveCooldown | null>;
  startLeaveCooldown: (petId?: string) => Promise<DesktopLeaveCooldown | null>;
  getDesktopClock: (sessions?: Array<{ petId?: string; day?: number; maxDays?: number; cansGifted?: number; pets?: number; feeds?: number; plays?: number; startedAt?: number; graduated?: boolean }>) => Promise<DesktopFosterClock | null>;
  saveDesktopClock: (clock: DesktopFosterClock) => Promise<DesktopFosterClock | null>;
  setPetBusy: (busy: boolean) => void;
  setHelperHold: (hold: boolean) => void;
  setPetPersonality: (payload: { personality?: string; warmed?: boolean }) => void;
  onDesktopPet: (callback: (payload: DesktopSummon) => void) => () => void;
  onDesktopHidden: (callback: () => void) => () => void;
  onLeaveCooldown: (callback: (payload: DesktopLeaveCooldown) => void) => () => void;
  onDesktopSettings: (callback: (payload: DesktopSettings) => void) => () => void;
  onDesktopMotion: (callback: (payload: {
    active: boolean;
    state?: "walk" | "sit" | "happy";
    facing?: 1 | -1;
    heart?: boolean;
  }) => void) => () => void;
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
  pathForFile: (file: File) => string;
  dropFiles: (paths: string[]) => void;
  answerTrashConfirm: (accepted: boolean) => void;
  openDownloadParcel: () => void;
  onDesktopHelper: (callback: (payload: {
    phase: string;
    count?: number;
    failed?: number;
  }) => void) => () => void;
  onDesktopFileHover: (callback: (over: boolean) => void) => () => void;
  onDesktopPetClick: (callback: () => void) => () => void;
}

interface Window {
  fureverDesktop?: FureverDesktop;
  desktopPet?: FureverDesktop;
}
