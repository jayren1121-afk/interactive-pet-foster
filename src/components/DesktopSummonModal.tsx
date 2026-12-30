import { useEffect, useMemo, useState } from "react";
import { petBreed, petName } from "../data/display";
import { t } from "../i18n";
import PetSprite from "./PetSprite";
import {
  desktopCooldownRemaining,
  loadDesktopCooldown,
  type DesktopCooldown,
} from "../storage";
import type { ShelterPet } from "../types";

export const WINDOWS_INSTALLER_URL =
  "https://github.com/jayren1121-afk/interactive-pet-foster/releases/latest/download/InteractivePet-Setup.exe";

interface Props {
  pets: ShelterPet[];
  focusedPetId: string | null;
  installPetName: string | null;
  onSummon: (pet: ShelterPet) => void;
  onWake: (pet: ShelterPet) => void;
  onClose: () => void;
}

function formatRemain(ms: number): { hours: number; minutes: number } {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60000));
  return { hours: Math.floor(totalMinutes / 60), minutes: totalMinutes % 60 };
}

export default function DesktopSummonModal({
  pets, focusedPetId, installPetName, onSummon, onWake, onClose,
}: Props) {
  const [cooldown, setCooldown] = useState<DesktopCooldown | null>(loadDesktopCooldown);
  const [now, setNow] = useState(Date.now());
  const [selectedId, setSelectedId] = useState<string | null>(focusedPetId ?? pets[0]?.id ?? null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(Date.now());
      setCooldown(loadDesktopCooldown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = desktopCooldownRemaining(cooldown, now);
  const cooling = remaining > 0;
  const currentPet = pets.find((pet) => pet.id === cooldown?.petId) ?? null;
  const selectedPet = pets.find((pet) => pet.id === selectedId) ?? pets[0] ?? null;
  const remain = formatRemain(remaining);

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
              onClick={() => {
                const pet = currentPet ?? selectedPet;
                if (pet) onWake(pet);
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
            {t("desktopCooldownWait", { hours: remain.hours, minutes: remain.minutes })}
            {currentPet ? ` · ${t("desktopCurrentPet", { name: petName(currentPet) })}` : ""}
          </p>
        )}
        <div className="desktop-pet-list">
          {rows.map((pet) => {
            const locked = cooling && pet.id !== cooldown?.petId;
            const picked = cooling ? pet.id === cooldown?.petId : pet.id === selectedPet?.id;
            return (
              <button
                key={pet.id}
                type="button"
                className={`desktop-pet-choice ${picked ? "picked" : ""}`}
                data-testid={`desktop-pick-${pet.id}`}
                disabled={locked}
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
          {cooling ? (
            <>
              <button
                className="primary"
                type="button"
                data-testid="btn-desktop-wake"
                disabled={!currentPet}
                onClick={() => currentPet && onWake(currentPet)}
              >
                {t("desktopWakeCurrent")}
              </button>
              <button
                className="ghost"
                type="button"
                data-testid="btn-desktop-install"
                onClick={() => {
                  if (currentPet) onWake(currentPet);
                }}
              >
                {t("desktopInstallHelper")}
              </button>
            </>
          ) : (
            <button
              className="primary"
              type="button"
              data-testid="btn-desktop-confirm"
              disabled={!selectedPet}
              onClick={() => selectedPet && onSummon(selectedPet)}
            >
              {t("sendToDesktop")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
