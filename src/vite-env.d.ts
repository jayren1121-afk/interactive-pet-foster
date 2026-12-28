/// <reference types="vite/client" />

interface FureverDesktop {
  isDesktop: boolean;
  movePetWindow: (x: number, y: number) => void;
  getPetWindowBounds: () => Promise<{ x: number; y: number; width: number; height: number }>;
  getScreenWorkArea: () => Promise<{ x: number; y: number; width: number; height: number }>;
  openCompanion: () => void;
  parkPet: () => void;
  setIgnoreMouse: (ignore: boolean) => void;
  setDesktopPet: (petId: string) => void;
}

interface DocumentPictureInPicture {
  requestWindow(options?: { width?: number; height?: number }): Promise<Window>;
  readonly window: Window | null;
}

interface Window {
  fureverDesktop?: FureverDesktop;
  desktopPet?: FureverDesktop;
  documentPictureInPicture?: DocumentPictureInPicture;
}
