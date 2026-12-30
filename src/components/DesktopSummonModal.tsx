import { useEffect, useMemo, useState } from "react";
import { petBreed, petName } from "../data/display";
import { desktopBridge } from "../desktopLaunch";
import { t } from "../i18n";
import PetSprite from "./PetSprite";
import {
  desktopLeaveRemaining,
  formatDesktopLeaveRemain,
  loadDesktopLeaveCooldown,
  saveDesktopLeaveCooldown,
  type DesktopLeaveCooldown,
} from "../storage";
import type { ShelterPet } from "../types";

export const WINDOWS_INSTALLER_URL =
  "https://github.com/jayren1121-afk/interactive-pet-foster/releases/latest/download/InteractivePet-Setup.exe";

interface Props {
  pets: ShelterPet[];
  focusedPetId: string | null;
  installPetName: string | null;
  onSummon: (pet: ShelterPet) => void;
  onClose: () => void;
}

async function syncCooldownFromDesktop(): Promise<DesktopLeaveCooldown | null> {
  const local = loadDesktopLeaveCooldown();
  const bridge = desktopBridge();
  if (!bridge?.getLeaveCooldown) return local;
  try {
    const remote = await bridge.getLeaveCooldown();
    if (remote?.until && remote.until > Date.now()) {
      return saveDesktopLeaveCooldown(remote.until, remote.petId);
    }
  } catch {
    // Keep the local copy when the desktop helper cannot report cooldown.
  }
  return loadDesktopLeaveCooldown();
}

export default function DesktopSummonModal({
  pets, focusedPetId, installPetName, onSummon, onClose,
}: Props) {
  const [cooldown, setCooldown] = useState<DesktopLeaveCooldown | null>(loadDesktopLeaveCooldown);
  const [now, setNow] = useState(Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(focusedPetId ?? pets[0]?.id ?? null);

  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      setNow(Date.now());
      void syncCooldownFromDesktop().then((next) => {
        if (!cancelled) setCooldown(next);
      });
    };
    refresh();
    const id = window.setInterval(refresh, 1000);
    const stop = desktopBridge()?.onLeaveCooldown?.((payload) => {
      if (payload?.until && payload.until > Date.now()) {
        setCooldown(saveDesktopLeaveCooldown(payload.until, payload.petId));
      }
    });
    return () => {
      cancelled = true;
      window.clearInterval(id);
      stop?.();
    };
  }, []);

  const remaining = desktopLeaveRemaining(cooldown, now);
  const cooling = remaining > 0;
  const selectedPet = pets.find((pet) => pet.id === selectedId) ?? pets[0] ?? null;
  const remain = formatDesktopLeaveRemain(remaining);
  const rows = useMemo(() => pets, [pets]);

  if (installPetName) {
    return (
      <div className="adopt-back desktop-install-back" role="dialog" aria-modal="true" data-testid="desktop-install-modal">
        <div className="adopt-card desktop-install-card">
          <h2>{t("desktopInstallTitle", { petName: installPetName })}</h2>
          <p className="lead">{t("desktopInstallBody")}</p>
          <p className="desktop-install-trust" data-testid="desktop-install-trust">
            {t("desktopInstallTrustTip")}
          </p>
          <div className="desktop-install-actions">
            <a
              className="primary"
              href={WINDOWS_INSTALLER_URL}
              download="InteractivePet-Setup.exe"
              data-testid="btn-desktop-download"
            >
              {t("desktopInstallDownload")}
            </a>
            <p className="desktop-install-note" data-testid="desktop-install-note">
              {t("desktopInstallPreviewNote")}
            </p>
            <button
              className="ghost"
              type="button"
              data-testid="btn-desktop-retry"
              disabled={cooling}
              onClick={() => {
                if (cooling) return;
                if (selectedPet) onSummon(selectedPet);
              }}
            >
              {t("desktopInstallRetry")}
            </button>
            <button className="ghost" type="button" data-testid="btn-desktop-stay" onClick={onClose}>
              {t("desktopInstallStay")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="adopt-back desktop-install-back" role="dialog" aria-modal="true" data-testid="desktop-summon-modal">
      <div className="adopt-card desktop-summon-card">
        <div className="modal-head">
          <h2>{t("desktopPickTitle")}</h2>
          <button className="ghost" data-testid="desktop-summon-close" onClick={onClose}>{t("closePopup")}</button>
        </div>
        <p className="desktop-cooldown-badge" data-testid="desktop-cooldown-note">{t("desktopCooldownNote")}</p>
        {cooling && (
          <p className="desktop-cooldown-wait" data-testid="desktop-cooldown-wait">
            {t("desktopCooldownWait", { days: remain.days, hours: remain.hours })}
          </p>
        )}
        <div className="desktop-pet-list">
          {rows.map((pet) => {
            const picked = !cooling && pet.id === selectedPet?.id;
            return (
              <button
                key={pet.id}
                type="button"
                className={`desktop-pet-choice ${picked ? "picked" : ""}`}
                data-testid={`desktop-pick-${pet.id}`}
                disabled={cooling}
                onClick={() => setSelectedId(pet.id)}
              >
                <PetSprite breedId={pet.breedId} pose="sit" coat={pet.custom ? pet.coat : null} />
                <span>
                  <strong>{petName(pet)}</strong>
                  <small>{petBreed(pet)}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="desktop-install-actions">
          <button
            className="primary"
            type="button"
            data-testid="btn-desktop-confirm"
            disabled={!selectedPet || cooling}
            onClick={() => selectedPet && !cooling && onSummon(selectedPet)}
          >
            {t("sendToDesktop")}
          </button>
        </div>
      </div>
    </div>
  );
}
