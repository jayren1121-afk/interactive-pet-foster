import { useEffect } from "react";
import { petBreed, petName } from "../data/display";
import { t } from "../i18n";
import { spriteUrl } from "../pet/sprites";
import type { ShelterPet } from "../types";

interface Props {
  pets: ShelterPet[];
  defaultPetId: string;
  selectedPetId: string;
  hidden: boolean;
  anchor: { right: number; bottom: number };
  onSelect: (petId: string) => void;
  onHidden: (hidden: boolean) => void;
  onClose: () => void;
}

export default function WebPetMenu({
  pets, defaultPetId, selectedPetId, hidden, anchor, onSelect, onHidden, onClose,
}: Props) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const node = event.target instanceof Element ? event.target : null;
      if (node?.closest(".web-pet-menu, [data-testid=btn-web-pet]")) return;
      onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [onClose]);

  return (
    <div
      className="web-pet-menu"
      data-testid="web-pet-menu"
      role="dialog"
      aria-label={t("webPetMenuTitle")}
      style={{ right: anchor.right, bottom: anchor.bottom }}
    >
      <div className="web-pet-menu-head">
        <strong>{t("webPetMenuTitle")}</strong>
        <button type="button" className="ghost" data-testid="web-pet-menu-close" onClick={onClose}>
          {t("webPetMenuClose")}
        </button>
      </div>
      <p className="web-pet-menu-lead">{t("webPetMenuLead")}</p>
      <div className="web-pet-menu-toggle" role="group" aria-label={t("webPetMenuTitle")}>
        <button
          type="button"
          className={!hidden ? "picked" : ""}
          data-testid="web-pet-menu-show"
          aria-pressed={!hidden}
          onClick={() => onHidden(false)}
        >
          {t("webPetShowAction")}
        </button>
        <button
          type="button"
          className={hidden ? "picked" : ""}
          data-testid="web-pet-menu-hide"
          aria-pressed={hidden}
          onClick={() => onHidden(true)}
        >
          {t("webPetHideAction")}
        </button>
      </div>
      <p className="web-pet-menu-choose">{t("webPetChoose")}</p>
      <div className="web-pet-menu-list">
        {pets.map((pet) => {
          const picked = pet.id === selectedPetId;
          return (
            <button
              key={pet.id}
              type="button"
              className={`desktop-pet-choice ${picked ? "picked" : ""}`}
              data-testid={`web-pet-pick-${pet.id}`}
              onClick={() => onSelect(pet.id)}
            >
              <img className="pixel" src={spriteUrl(pet.breedId, "sit")} alt="" />
              <span>
                <strong>{petName(pet)}</strong>
                <small>
                  {pet.id === defaultPetId ? t("webPetDefault") : petBreed(pet)}
                  {picked ? ` · ${t("webPetRoaming")}` : ""}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
