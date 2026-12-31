import { useCallback, useEffect, useMemo, useState } from "react";
import CourtyardHome from "./components/CourtyardHome";
import ShelterBackOffice from "./components/ShelterBackOffice";
import WidgetApp from "./components/WidgetApp";
import { petName } from "./data/display";
import { SEED_ROSTER } from "./data/roster";
import { htmlLang, t } from "./i18n";
import { isShelterRoute } from "./shelter/route";
import { syncDesktopClock } from "./desktopClock";
import { desktopLeaveRemaining, loadDesktopLeaveCooldown, loadState, newSession, saveDesktopLeaveCooldown, saveState } from "./storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "./types";

const isWidget = new URLSearchParams(window.location.search).get("widget") === "1";

export default function App() {
  if (isWidget) return <WidgetApp />;
  return <CompanionApp />;
}

function CompanionApp() {
  const initial = loadState();
  const [prefs, setPrefs] = useState<AdoptPrefs | null>(initial.adoptPrefs);
  const [customPets, setCustomPets] = useState<ShelterPet[]>(initial.customPets);
  const [shelterOpen, setShelterOpen] = useState(isShelterRoute);
  const [adoptedPets, setAdoptedPets] = useState<FosterSession[]>(initial.adoptedPets);
  const [focusedPetId, setFocusedPetId] = useState<string | null>(initial.focusedPetId);
  const [desktopPetId, setDesktopPetId] = useState<string | null>(
    window.fureverDesktop || window.desktopPet ? initial.desktopPetId : null,
  );
  const [stamps, setStamps] = useState<string[]>(initial.album.stamps);

  const roster = useMemo(() => [...SEED_ROSTER, ...customPets], [customPets]);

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
    document.title = shelterOpen ? t("officeTitle") : t("brandSub");
  }, [prefs, customPets, adoptedPets, focusedPetId, desktopPetId, stamps, initial.quiz, shelterOpen]);

  useEffect(() => {
    const sync = () => setShelterOpen(isShelterRoute());
    window.addEventListener("popstate", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, []);

  useEffect(() => {
    const api = window.desktopPet ?? window.fureverDesktop;
    if (!api) return;
    const stopSummon = api.onDesktopPet((payload) => {
      if (payload?.petId) setDesktopPetId(payload.petId);
    });
    const stopHidden = api.onDesktopHidden(() => setDesktopPetId(null));
    const stopCooldown = api.onLeaveCooldown?.((payload) => {
      if (payload?.until) saveDesktopLeaveCooldown(payload.until, payload.petId);
      setDesktopPetId(null);
    });
    void api.getLeaveCooldown?.().then((record) => {
      if (record?.until && record.until > Date.now()) saveDesktopLeaveCooldown(record.until, record.petId);
    });
    void syncDesktopClock(loadState().adoptedPets, desktopLeaveRemaining() > 0, false);
    return () => {
      stopSummon();
      stopHidden();
      stopCooldown?.();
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
    const local = loadDesktopLeaveCooldown();
    if (local && local.until > Date.now()) {
      setDesktopPetId(null);
      return;
    }
    if (!api?.getLeaveCooldown) {
      api?.setDesktopPet(petId, pet ? { name: petName(pet), breedId: pet.breedId } : undefined);
      return;
    }
    void api.getLeaveCooldown().then((record) => {
      if (record?.until && record.until > Date.now()) {
        saveDesktopLeaveCooldown(record.until, record.petId);
        setDesktopPetId(null);
        return;
      }
      api.setDesktopPet(petId, pet ? { name: petName(pet), breedId: pet.breedId } : undefined);
    }).catch(() => {
      api.setDesktopPet(petId, pet ? { name: petName(pet), breedId: pet.breedId } : undefined);
    });
  }

  if (shelterOpen) {
    return <ShelterBackOffice pets={customPets} onChange={setCustomPets} />;
  }

  return (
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
  );
}
