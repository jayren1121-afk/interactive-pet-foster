import { useCallback, useEffect, useMemo, useState } from "react";
import AddPetTab from "./components/AddPetTab";
import FosterTab from "./components/FosterTab";
import QuizTab from "./components/QuizTab";
import TransparencyTab from "./components/TransparencyTab";
import WidgetApp from "./components/WidgetApp";
import { SEED_ROSTER } from "./data/roster";
import { htmlLang, t } from "./i18n";
import { spriteUrl } from "./pet/sprites";
import { loadState, newSession, saveState } from "./storage";
import type { FosterSession, QuizAnswers, ShelterPet, TabId } from "./types";

const isWidget = new URLSearchParams(window.location.search).get("widget") === "1";

export default function App() {
  if (isWidget) return <WidgetApp />;
  return <CompanionApp />;
}

function CompanionApp() {
  const initial = loadState();
  const [tab, setTab] = useState<TabId>("quiz");
  const [quiz, setQuiz] = useState<QuizAnswers | null>(initial.quiz);
  const [customPets, setCustomPets] = useState<ShelterPet[]>(initial.customPets);
  const [session, setSession] = useState<FosterSession | null>(initial.session);
  const [stamps, setStamps] = useState<string[]>(initial.album.stamps);

  const roster = useMemo(() => [...SEED_ROSTER, ...customPets], [customPets]);
  const pet = session ? roster.find((p) => p.id === session.petId) ?? null : null;

  useEffect(() => {
    saveState({ quiz, customPets, session, album: { stamps } });
    document.documentElement.lang = htmlLang();
    document.title = `${t("brand")} ${t("brandSub")}`;
  }, [quiz, customPets, session, stamps]);

  const onSession = useCallback((next: FosterSession) => setSession(next), []);

  function startFoster(nextPet: ShelterPet) {
    setSession(newSession(nextPet.id));
    setTab("foster");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img className="pixel" src={spriteUrl("dog_01_mixed_breed", "happy")} alt="" />
          <div>
            <h1>{t("brand")} <span style={{ color: "#c4653d" }}>{t("brandSub")}</span></h1>
            <p>{t("tagline")}</p>
          </div>
        </div>
      </header>

      <nav className="tabs">
        {([
          ["quiz", "tabQuiz"],
          ["foster", "tabFoster"],
          ["shelter", "tabShelter"],
          ["lab", "tabLab"],
        ] as [TabId, "tabQuiz" | "tabFoster" | "tabShelter" | "tabLab"][]).map(([id, key]) => (
          <button key={id} data-testid={`tab-${id}`} className={`tab ${tab === id ? "active" : ""}`} onClick={() => setTab(id)}>
            {t(key)}
          </button>
        ))}
      </nav>

      {tab === "quiz" && (
        <QuizTab roster={roster} saved={quiz} onSave={setQuiz} onFoster={startFoster} />
      )}
      {tab === "foster" && (
        <FosterTab
          pet={pet}
          session={session}
          album={stamps}
          onGoQuiz={() => setTab("quiz")}
          onSession={onSession}
          onGraduate={(breedId) => setStamps((s) => (s.includes(breedId) ? s : [...s, breedId]))}
          onStartOver={() => { setSession(null); setTab("quiz"); }}
        />
      )}
      {tab === "shelter" && (
        <AddPetTab
          onAdd={(created) => {
            setCustomPets((list) => [...list, created]);
            startFoster(created);
          }}
        />
      )}
      {tab === "lab" && <TransparencyTab pet={pet} session={session} />}

      <p className="footer">{t("footerCredit")}</p>
    </div>
  );
}
