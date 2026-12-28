import { useCallback, useEffect, useMemo, useState } from "react";
import CourtyardHome from "./components/CourtyardHome";
import WebDesktopPet from "./components/WebDesktopPet";
import WidgetApp from "./components/WidgetApp";
import { petName } from "./data/display";
import { SEED_ROSTER } from "./data/roster";
import { htmlLang, t } from "./i18n";
import { loadState, newSession, saveState, sessionForPet } from "./storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "./types";

const isWidget = new URLSearchParams(window.location.search).get("widget") === "1";

export default function App() {
  if (isWidget) return <WidgetApp />;
  return <CompanionApp />;
}

function CompanionApp() {
  const initial = loadState();
  const [prefs, setPrefs] = useState<AdoptPrefs | null>(initial.adoptPrefs);
  const [customPets] = useState<ShelterPet[]>(initial.customPets);
  const [adoptedPets, setAdoptedPets] = useState<FosterSession[]>(initial.adoptedPets);
  const [focusedPetId, setFocusedPetId] = useState<string | null>(initial.focusedPetId);
  const [desktopPetId, setDesktopPetId] = useState<string | null>(
    window.fureverDesktop || window.desktopPet ? initial.desktopPetId : null,
  );
  const [stamps, setStamps] = useState<string[]>(initial.album.stamps);

  const roster = useMemo(() => [...SEED_ROSTER, ...customPets], [customPets]);
  const webPet = useMemo(() => {
    const activeId = focusedPetId
      ?? adoptedPets.find((session) => !session.graduated)?.petId
      ?? "sunny";
    return roster.find((pet) => pet.id === activeId)
      ?? roster.find((pet) => pet.id === "sunny")
      ?? roster[0]
      ?? null;
  }, [adoptedPets, focusedPetId, roster]);
  const webSession = webPet ? sessionForPet(adoptedPets, webPet.id) : null;

  useEffect(() => {
    saveState({
      quiz: initial.quiz,
      adoptPrefs: prefs,
      customPets,
      adoptedPets,
      focusedPetId,
      desktopPetId,
      album: { stamps },
    });
    document.documentElement.lang = htmlLang();
    document.title = t("brandSub");
  }, [prefs, customPets, adoptedPets, focusedPetId, desktopPetId, stamps, initial.quiz]);

  useEffect(() => {
    const api = window.desktopPet ?? window.fureverDesktop;
    if (!api) return;
    const stopSummon = api.onDesktopPet((payload) => {
      if (payload?.petId) setDesktopPetId(payload.petId);
    });
    const stopHidden = api.onDesktopHidden(() => setDesktopPetId(null));
    return () => {
      stopSummon();
      stopHidden();
    };
  }, []);

  const onSession = useCallback((next: FosterSession) => {
    setAdoptedPets((list) => list.map((session) => (session.petId === next.petId ? next : session)));
  }, []);

  function startFoster(nextPet: ShelterPet) {
    const already = adoptedPets.some((session) => session.petId === nextPet.id);
    const full = adoptedPets.filter((session) => !session.graduated).length >= 5;
    if (!already && full) return;
    setAdoptedPets((list) => (list.some((session) => session.petId === nextPet.id) ? list : [...list, newSession(nextPet.id)]));
    setFocusedPetId(nextPet.id);
  }

  function releasePet(petId: string) {
    setAdoptedPets((list) => {
      const next = list.filter((session) => session.petId !== petId);
      setFocusedPetId((current) => (current === petId ? next[0]?.petId ?? null : current));
      setDesktopPetId((current) => (current === petId ? null : current));
      return next;
    });
  }

  function assignDesktopPet(petId: string | null) {
    setDesktopPetId(petId);
    const api = window.desktopPet ?? window.fureverDesktop;
    if (!petId) {
      api?.hidePet();
      return;
    }
    const pet = roster.find((item) => item.id === petId);
    api?.setDesktopPet(petId, pet ? { name: petName(pet), breedId: pet.breedId } : undefined);
  }

  return (
    <>
      <CourtyardHome
        roster={roster}
        adoptedPets={adoptedPets}
        focusedPetId={focusedPetId}
        desktopPetId={desktopPetId}
        album={stamps}
        prefs={prefs}
        onSavePrefs={setPrefs}
        onFoster={startFoster}
        onFocusPet={setFocusedPetId}
        onDesktopPet={assignDesktopPet}
        onClearDesktopPet={() => assignDesktopPet(null)}
        onSession={onSession}
        onGraduate={(breedId) => setStamps((s) => (s.includes(breedId) ? s : [...s, breedId]))}
        onReleasePet={releasePet}
      />
      {webPet && (
        <WebDesktopPet pet={webPet} session={webSession} onSession={onSession} />
      )}
    </>
  );
}
