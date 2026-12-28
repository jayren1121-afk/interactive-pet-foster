import { useEffect, useState } from "react";
import { SEED_ROSTER } from "../data/roster";
import { htmlLang, t } from "../i18n";
import { applyInteraction, initialMind, tickMind, type BehaviorMind } from "../pet/behavior";
import { loadState, newSession, saveState } from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";

export default function WidgetApp() {
  const [session, setSession] = useState<FosterSession | null>(() => loadState().session);
  const [customPets, setCustomPets] = useState<ShelterPet[]>(() => loadState().customPets);
  const [mind, setMind] = useState<BehaviorMind>(initialMind);

  const roster = [...SEED_ROSTER, ...customPets];
  const pet: ShelterPet | null = session ? roster.find((p) => p.id === session.petId) ?? roster[0] : roster[0];

  useEffect(() => {
    document.body.style.background = "transparent";
    document.documentElement.style.background = "transparent";
    document.documentElement.lang = htmlLang();
    document.title = `${t("brand")} ${t("brandSub")}`;
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      const latest = loadState();
      setSession(latest.session);
      setCustomPets(latest.customPets);
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!pet) return;
    const id = window.setInterval(() => {
      const live = session ?? newSession(pet.id);
      setMind((m) => {
        const next = tickMind(m, pet, live, null);
        if (window.fureverDesktop && !next.parked && (next.state === "walk" || next.state === "chase")) {
          window.fureverDesktop.getScreenWorkArea().then((area) => {
            window.fureverDesktop?.getPetWindowBounds().then((b) => {
              const step = next.facing * 18;
              let x = b.x + step;
              const min = area.x;
              const max = area.x + area.width - b.width;
              if (x < min || x > max) x = Math.max(min, Math.min(max, x));
              const y = area.y + area.height - b.height;
              window.fureverDesktop?.movePetWindow(Math.round(x), Math.round(y));
            });
          });
        }
        return next;
      });
    }, 2400);
    return () => window.clearInterval(id);
  }, [pet, session]);

  if (!pet) return null;

  return (
    <div className="widget-root">
      <div className="stage">
        <div className="widget-menu">
          <button className="ghost" onClick={() => window.fureverDesktop?.openCompanion()}>{t("widgetUi")}</button>
          <button className="ghost" onClick={() => {
            setMind((m) => ({ ...m, parked: true, state: "sit" }));
            window.fureverDesktop?.parkPet();
          }}>{t("widgetPark")}</button>
        </div>
        <PixelPet
          breedId={pet.breedId}
          state={mind.state}
          facing={mind.facing}
          x={50}
          bubble={mind.bubble}
          widget
          onPat={() => {
            const result = applyInteraction(mind, "pet");
            setMind(result.mind);
            if (result.accepted && session && !session.graduated) {
              const next = { ...session, pets: session.pets + 1, trust: Math.min(100, session.trust + 3) };
              setSession(next);
              saveState({ ...loadState(), session: next });
            }
          }}
          onDrag={() => undefined}
        />
      </div>
    </div>
  );
}
