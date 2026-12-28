import { useEffect, useRef, useState } from "react";
import { breedById } from "../data/breeds";
import { breedSpriteSize } from "../data/breedScale";
import { SEED_ROSTER } from "../data/roster";
import { htmlLang, t } from "../i18n";
import { applyInteraction, initialMind, type BehaviorMind } from "../pet/behavior";
import { nextWanderDelay, pickWanderAction } from "../pet/wander";
import { loadState, newSession, saveState, sessionForPet } from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";

interface SummonPayload {
  petId: string;
  name?: string;
  breedId?: string;
}

function readSummonFromQuery(): SummonPayload | null {
  const params = new URLSearchParams(window.location.search);
  const petId = params.get("pet");
  if (!petId) return null;
  return {
    petId,
    name: params.get("name") || "",
    breedId: params.get("breed") || "",
  };
}

function synthesizePet(summon: SummonPayload): ShelterPet {
  const breedId = summon.breedId || "dog_01_mixed_breed";
  let species: ShelterPet["species"] = breedId.startsWith("cat") ? "cat" : "dog";
  try {
    species = breedById(breedId).species;
  } catch {
    // Keep the prefix guess when the summon carries an unknown breed id.
  }
  return {
    id: summon.petId,
    name: summon.name || summon.petId,
    species,
    breedId,
    breedEn: breedId,
    ageMonths: 24,
    gender: "female",
    city: "",
    shelter: "",
    vaccinated: true,
    dewormed: true,
    sterilized: true,
    health: 1,
    fee: 0,
    photoAmt: 1,
    videoAmt: 0,
    daysWaiting: 1,
    mixed: false,
    storyEn: "",
    traits: { energy: 0.5, affection: 0.5, calm: 0.5, independence: 0.5, play: 0.5, shyness: 0.3 },
  };
}

function rosterPet(petId: string | null, customPets: ShelterPet[], summon: SummonPayload | null): ShelterPet | null {
  const roster = [...SEED_ROSTER, ...customPets];
  if (petId) {
    const found = roster.find((item) => item.id === petId);
    if (found) {
      return summon?.name ? { ...found, name: summon.name } : found;
    }
  }
  if (summon?.petId) return synthesizePet(summon);
  return roster[0] ?? null;
}

export default function WidgetApp() {
  const querySummon = readSummonFromQuery();
  const [customPets, setCustomPets] = useState<ShelterPet[]>(() => loadState().customPets);
  const [summon, setSummon] = useState<SummonPayload | null>(() => {
    if (querySummon) return querySummon;
    const state = loadState();
    return state.desktopPetId ? { petId: state.desktopPetId } : null;
  });
  const [session, setSession] = useState<FosterSession | null>(() => {
    const state = loadState();
    const petId = querySummon?.petId ?? state.desktopPetId;
    return sessionForPet(state.adoptedPets, petId);
  });
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const drag = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    ready: boolean;
  } | null>(null);
  const mindRef = useRef(mind);
  const nextAtRef = useRef(Date.now() + 600 + Math.random() * 1400);
  mindRef.current = mind;

  const pet = rosterPet(summon?.petId ?? null, customPets, summon);

  useEffect(() => {
    document.documentElement.classList.add("desktop-pet");
    document.body.classList.add("desktop-pet");
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.documentElement.lang = htmlLang();
    document.title = `${t("brand")} ${t("brandSub")}`;
  }, []);

  useEffect(() => {
    const stopSummon = window.desktopPet?.onDesktopPet?.((payload) => {
      if (!payload?.petId) return;
      setSummon(payload);
      const latest = loadState();
      setCustomPets(latest.customPets);
      setSession(sessionForPet(latest.adoptedPets, payload.petId) ?? newSession(payload.petId));
      saveState({ ...latest, desktopPetId: payload.petId });
      setMind(initialMind());
      nextAtRef.current = Date.now() + nextWanderDelay();
    });
    const stopCommand = window.desktopPet?.onPetCommand?.((command) => {
      if (command === "pet" || command === "feed") interact(command);
    });
    return () => {
      stopSummon?.();
      stopCommand?.();
    };
  }, [session, pet]);

  useEffect(() => {
    if (!pet) return;
    let frame = 0;
    let last = performance.now();
    let moving = false;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const stamp = Date.now();
      if (!drag.current && stamp >= nextAtRef.current) {
        const action = pickWanderAction(pet);
        nextAtRef.current = stamp + nextWanderDelay();
        setMind((current) => ({
          ...current,
          state: action,
          facing: action === "walk" ? (Math.random() < 0.5 ? 1 : -1) : current.facing,
        }));
      }
      const current = mindRef.current;
      if (!drag.current && !moving && current.state === "walk" && window.desktopPet) {
        moving = true;
        window.desktopPet.getScreenWorkArea().then((area) => {
          window.desktopPet?.getPetWindowBounds().then((bounds) => {
            const step = current.facing * 90 * dt;
            let x = bounds.x + step;
            const min = area.x;
            const max = area.x + area.width - bounds.width;
            if (x < min || x > max) {
              x = Math.max(min, Math.min(max, x));
              setMind((m) => ({ ...m, facing: m.facing === 1 ? -1 : 1 }));
            }
            window.desktopPet?.movePetWindow(Math.round(x), Math.round(bounds.y));
          }).finally(() => {
            moving = false;
          });
        }).catch(() => {
          moving = false;
        });
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [pet]);

  function persistSession(next: FosterSession) {
    const latest = loadState();
    setSession(next);
    saveState({
      ...latest,
      desktopPetId: next.petId,
      adoptedPets: latest.adoptedPets.some((item) => item.petId === next.petId)
        ? latest.adoptedPets.map((item) => (item.petId === next.petId ? next : item))
        : latest.adoptedPets,
    });
  }

  function interact(kind: "pet" | "feed") {
    const result = applyInteraction(mind, kind);
    setMind(result.mind);
    nextAtRef.current = Date.now() + 1800;
    if (!result.accepted || !pet) return;
    const live = session ?? newSession(pet.id);
    persistSession({
      ...live,
      pets: live.pets + (kind === "pet" ? 1 : 0),
      feeds: live.feeds + (kind === "feed" ? 1 : 0),
      trust: Math.min(100, live.trust + (kind === "pet" ? 3 : 4)),
      hunger: kind === "feed" ? Math.max(0, live.hunger - 22) : live.hunger,
    });
  }

  if (!pet) return null;

  const size = Math.min(132, Math.max(72, breedSpriteSize(pet.breedId, 108)));

  return (
    <div
      className="widget-root"
      onContextMenu={(event) => {
        event.preventDefault();
        window.desktopPet?.showPetMenu();
      }}
    >
      <div
        className="desktop-pet-hit"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
          drag.current = {
            startX: event.screenX,
            startY: event.screenY,
            originX: 0,
            originY: 0,
            moved: false,
            ready: false,
          };
          window.desktopPet?.getPetWindowBounds().then((bounds) => {
            if (!drag.current) return;
            drag.current.originX = bounds.x;
            drag.current.originY = bounds.y;
            drag.current.ready = true;
          });
        }}
        onPointerMove={(event) => {
          if (!drag.current?.ready) return;
          const dx = event.screenX - drag.current.startX;
          const dy = event.screenY - drag.current.startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.current.moved = true;
          if (!drag.current.moved) return;
          window.desktopPet?.movePetWindow(drag.current.originX + dx, drag.current.originY + dy);
        }}
        onPointerUp={() => {
          const current = drag.current;
          drag.current = null;
          nextAtRef.current = Date.now() + nextWanderDelay();
          if (current && !current.moved) interact("pet");
        }}
      >
        <span className="desktop-pet-shadow" />
        <PixelPet
          breedId={pet.breedId}
          state={mind.state}
          facing={mind.facing}
          x={50}
          size={size}
          bubble={mind.bubble}
          widget
          onPat={() => undefined}
          onDrag={() => undefined}
        />
      </div>
    </div>
  );
}
