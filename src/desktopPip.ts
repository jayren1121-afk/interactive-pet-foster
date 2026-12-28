import { createRoot, type Root } from "react-dom/client";
import { createElement } from "react";
import DesktopPetCard from "./components/DesktopPetCard";
import type { FosterSession, ShelterPet } from "./types";

export interface DesktopPipPayload {
  pet: ShelterPet;
  session: FosterSession;
  onPat: () => void;
  onReturn: () => void;
}

let pipWindow: Window | null = null;
let pipRoot: Root | null = null;
let pipReturn: (() => void) | null = null;

export function desktopBridge() {
  return window.desktopPet ?? window.fureverDesktop ?? null;
}

export function pipSupported(): boolean {
  return "documentPictureInPicture" in window;
}

export function pipIsOpen(): boolean {
  return Boolean(pipWindow && !pipWindow.closed);
}

function copyStyles(target: Window) {
  document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
    target.document.head.appendChild(node.cloneNode(true));
  });
  target.document.documentElement.lang = document.documentElement.lang;
  target.document.body.style.margin = "0";
  target.document.body.style.background = "#f6e2c4";
  target.document.body.style.fontFamily = '"Noto Sans TC", "Nunito", sans-serif';
}

function renderPip(payload: DesktopPipPayload) {
  if (!pipWindow || pipWindow.closed || !pipRoot) return;
  pipRoot.render(createElement(DesktopPetCard, { ...payload, compact: true }));
}

export function syncDesktopPip(payload: DesktopPipPayload | null) {
  if (!payload) {
    closeDesktopPip();
    return;
  }
  pipReturn = payload.onReturn;
  if (pipIsOpen()) renderPip(payload);
}

export function closeDesktopPip() {
  if (pipRoot) {
    pipRoot.unmount();
    pipRoot = null;
  }
  if (pipWindow && !pipWindow.closed) pipWindow.close();
  pipWindow = null;
}

export async function openOrReuseDesktopPip(payload: DesktopPipPayload): Promise<boolean> {
  const pip = window.documentPictureInPicture;
  if (!pip) return false;

  if (pipIsOpen() && pipWindow) {
    renderPip(payload);
    pipWindow.focus();
    return true;
  }

  const next = await pip.requestWindow({ width: 260, height: 260 });
  pipWindow = next;
  pipReturn = payload.onReturn;
  copyStyles(next);
  next.document.body.innerHTML = "";
  const mount = next.document.createElement("div");
  mount.id = "pip-root";
  next.document.body.appendChild(mount);
  pipRoot = createRoot(mount);
  renderPip(payload);
  next.addEventListener("pagehide", () => {
    pipRoot = null;
    pipWindow = null;
    const done = pipReturn;
    pipReturn = null;
    done?.();
  });
  return true;
}
