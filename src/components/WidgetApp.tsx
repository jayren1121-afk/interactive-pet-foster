import { useEffect, useState } from "react";
import { SEED_ROSTER } from "../data/roster";
import { applyInteraction, initialMind, tickMind, type BehaviorMind } from "../pet/behavior";
import { loadState, saveState } from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";

export default function WidgetApp() {
  const persisted = loadState();
  const roster = [...SEED_ROSTER, ...persisted.customPets];
  const session0 = persisted.session;
  const pet: ShelterPet | null = session0 ? roster.find((p) => p.id === session0.petId) ?? roster[0] : roster[0];
  const [session, setSession] = useState<FosterSession | null>(session0);
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const lang = persisted.lang;

  useEffect(() => {
    document.body.style.background = "transparent";
    document.documentElement.style.background = "transparent";
  }, []);

  useEffect(() => {
    if (!pet) return;
    const id = window.setInterval(() => {
      setMind((m) => {
        const next = tickMind(m, pet, session ?? {
          petId: pet.id, day: 1, trust: 20, hunger: 40, energy: 70, startedAt: Date.now(),
          pets: 0, feeds: 0, plays: 0, memories: [], habits: [], graduated: false, donated: false, farewellSeen: false,
        }, lang, null);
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
  }, [pet, session, lang]);

  if (!pet) return null;

  return (
    <div className="widget-root">
      <div className="stage">
        <div className="widget-menu">
          <button className="ghost" onClick={() => window.fureverDesktop?.openCompanion()}>UI</button>
          <button className="ghost" onClick={() => {
            setMind((m) => ({ ...m, parked: true, state: "sit" }));
            window.fureverDesktop?.parkPet();
          }}>▢</button>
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
            if (result.accepted && session) {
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
