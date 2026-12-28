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
const WEB_PET_CHOICE_KEY = "interactive-pet-web-id";
const WEB_PET_HIDE_KEY = "interactive-pet-web-hidden";
const DEFAULT_WEB_PET_ID = "sunny";

function loadWebPetChoice(): string | null {
  try {
    return localStorage.getItem(WEB_PET_CHOICE_KEY);
  } catch {
    return null;
  }
}

function loadWebPetHidden(): boolean {
  try {
    return localStorage.getItem(WEB_PET_HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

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
  const [webPetChoice, setWebPetChoice] = useState<string | null>(loadWebPetChoice);
  const [webPetHidden, setWebPetHidden] = useState(loadWebPetHidden);

  const roster = useMemo(() => [...SEED_ROSTER, ...customPets], [customPets]);
  const courtyardCompanions = useMemo(
    () => adoptedPets
      .filter((session) => !session.graduated)
      .map((session) => roster.find((pet) => pet.id === session.petId))
      .filter((pet): pet is ShelterPet => Boolean(pet)),
    [adoptedPets, roster],
  );
  const webPetChoices = useMemo(() => {
    const fallback = roster.find((pet) => pet.id === DEFAULT_WEB_PET_ID) ?? roster[0] ?? null;
    if (!fallback) return courtyardCompanions;
    if (courtyardCompanions.some((pet) => pet.id === fallback.id)) return courtyardCompanions;
    return [fallback, ...courtyardCompanions];
  }, [courtyardCompanions, roster]);
  const webPet = useMemo(() => {
    const fallbackId = focusedPetId
      ?? adoptedPets.find((session) => !session.graduated)?.petId
      ?? DEFAULT_WEB_PET_ID;
    const choiceAllowed = Boolean(
      webPetChoice
      && (
        webPetChoice === DEFAULT_WEB_PET_ID
        || adoptedPets.some((session) => session.petId === webPetChoice && !session.graduated)
      ),
    );
    const activeId = choiceAllowed && webPetChoice ? webPetChoice : fallbackId;
    return roster.find((pet) => pet.id === activeId)
      ?? roster.find((pet) => pet.id === DEFAULT_WEB_PET_ID)
      ?? roster[0]
      ?? null;
  }, [adoptedPets, focusedPetId, roster, webPetChoice]);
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
      setWebPetChoice((current) => {
        if (current !== petId || petId === DEFAULT_WEB_PET_ID) return current;
        try {
          localStorage.removeItem(WEB_PET_CHOICE_KEY);
        } catch {
          // Ignore storage failures and fall back to the active companion.
        }
        return null;
      });
      return next;
    });
  }

  function chooseWebPet(petId: string) {
    setWebPetChoice(petId);
    try {
      localStorage.setItem(WEB_PET_CHOICE_KEY, petId);
    } catch {
      // Keep the in-memory choice when storage is unavailable.
    }
  }

  function setWebPetHiddenState(hidden: boolean) {
    setWebPetHidden(hidden);
    try {
      localStorage.setItem(WEB_PET_HIDE_KEY, hidden ? "1" : "0");
    } catch {
      // Keep the in-memory hide flag when storage is unavailable.
    }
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
        webPetId={webPet?.id ?? DEFAULT_WEB_PET_ID}
        webPetHidden={webPetHidden}
        webPetChoices={webPetChoices}
        defaultWebPetId={DEFAULT_WEB_PET_ID}
        onWebPetChange={chooseWebPet}
        onWebPetHidden={setWebPetHiddenState}
      />
      {webPet && (
        <WebDesktopPet
          pet={webPet}
          session={webSession}
          hidden={webPetHidden}
          onHiddenChange={setWebPetHiddenState}
          onSession={onSession}
        />
      )}
    </>
  );
}
