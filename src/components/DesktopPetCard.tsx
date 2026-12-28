import { useEffect, useState } from "react";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import { t } from "../i18n";
import { applyInteraction, initialMind, tickMind, type BehaviorMind } from "../pet/behavior";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";

interface Props {
  pet: ShelterPet;
  session: FosterSession;
  compact?: boolean;
  onPat: () => void;
  onReturn: () => void;
}

export default function DesktopPetCard({ pet, session, compact, onPat, onReturn }: Props) {
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const size = Math.min(compact ? 120 : 148, Math.max(72, breedSpriteSize(pet.breedId, compact ? 100 : 120)));

  useEffect(() => {
    setMind(initialMind());
  }, [pet.id]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setMind((current) => tickMind(current, pet, session, null));
    }, 2200);
    return () => window.clearInterval(id);
  }, [pet, session]);

  function pat() {
    const result = applyInteraction(mind, "pet");
    setMind(result.mind);
    if (result.accepted) onPat();
  }

  return (
    <div className={`desktop-pet-card ${compact ? "compact" : ""}`} data-testid="desktop-pet-card">
      <strong>{petName(pet)}</strong>
      <div className="desktop-pet-stage">
        <PixelPet
          breedId={pet.breedId}
          state={mind.state}
          facing={mind.facing}
          x={50}
          size={size}
          bubble={mind.bubble}
          widget
          onPat={pat}
          onDrag={() => undefined}
        />
      </div>
      <button className="ghost" data-testid="btn-return-yard" onClick={onReturn}>
        {t("returnToYard")}
      </button>
    </div>
  );
}
