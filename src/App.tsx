import { useCallback, useEffect, useMemo, useState } from "react";
import CourtyardHome from "./components/CourtyardHome";
import WidgetApp from "./components/WidgetApp";
import { SEED_ROSTER } from "./data/roster";
import { htmlLang, t } from "./i18n";
import { loadState, newSession, saveState } from "./storage";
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
  const [session, setSession] = useState<FosterSession | null>(initial.session);
  const [stamps, setStamps] = useState<string[]>(initial.album.stamps);

  const roster = useMemo(() => [...SEED_ROSTER, ...customPets], [customPets]);
  const pet = session ? roster.find((p) => p.id === session.petId) ?? null : null;

  useEffect(() => {
    saveState({
      quiz: initial.quiz,
      adoptPrefs: prefs,
      customPets,
      session,
      album: { stamps },
    });
    document.documentElement.lang = htmlLang();
    document.title = `${t("brand")} ${t("brandSub")}`;
  }, [prefs, customPets, session, stamps, initial.quiz]);

  const onSession = useCallback((next: FosterSession) => setSession(next), []);

  function startFoster(nextPet: ShelterPet) {
    setSession(newSession(nextPet.id));
  }

  return (
    <CourtyardHome
      roster={roster}
      pet={pet}
      session={session}
      album={stamps}
      prefs={prefs}
      onSavePrefs={setPrefs}
      onFoster={startFoster}
      onSession={onSession}
      onGraduate={(breedId) => setStamps((s) => (s.includes(breedId) ? s : [...s, breedId]))}
      onStartOver={() => setSession(null)}
    />
  );
}
