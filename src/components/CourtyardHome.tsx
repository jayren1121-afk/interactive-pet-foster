import { useEffect, useMemo, useRef, useState } from "react";
import {
  COURTYARD_STYLES,
  loadCourtyardStyle,
  saveCourtyardStyle,
  type CourtyardStyle,
} from "../courtyard";
import { petName } from "../data/display";
import { companionshipLabel, t } from "../i18n";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  tickMind,
  type BehaviorMind,
} from "../pet/behavior";
import { atMilestone, extendStay } from "../storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "../types";
import AdoptPopup from "./AdoptPopup";
import AlbumPopup from "./AlbumPopup";
import CourtyardScene from "./CourtyardScene";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";

interface Props {
  roster: ShelterPet[];
  pet: ShelterPet | null;
  session: FosterSession | null;
  album: string[];
  prefs: AdoptPrefs | null;
  onSavePrefs: (prefs: AdoptPrefs) => void;
  onFoster: (pet: ShelterPet) => void;
  onSession: (session: FosterSession) => void;
  onGraduate: (breedId: string) => void;
  onStartOver: () => void;
}

export default function CourtyardHome({
  roster, pet, session, album, prefs, onSavePrefs, onFoster, onSession, onGraduate, onStartOver,
}: Props) {
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const [heroY, setHeroY] = useState(10);
  const [cursorX, setCursorX] = useState<number | null>(null);
  const [fast, setFast] = useState(false);
  const [showAdopt, setShowAdopt] = useState(false);
  const [showAlbum, setShowAlbum] = useState(false);
  const [showMilestone, setShowMilestone] = useState(false);
  const [showGraduate, setShowGraduate] = useState(false);
  const [theme, setTheme] = useState<CourtyardStyle>(loadCourtyardStyle);
  const sessionRef = useRef(session);
  const petRef = useRef(pet);
  const fastRef = useRef(fast);
  sessionRef.current = session;
  petRef.current = pet;
  fastRef.current = fast;

  const yardPets = useMemo(
    () => roster.filter((p) => p.id !== pet?.id).slice(0, 6),
    [roster, pet?.id],
  );

  useEffect(() => {
    setMind(initialMind());
    setHeroY(10);
    setShowMilestone(Boolean(session && atMilestone(session)));
    setShowGraduate(Boolean(session?.graduated));
  }, [pet?.id]);

  useEffect(() => {
    if (!pet || !session) return;
    const id = window.setInterval(() => {
      const currentPet = petRef.current;
      const currentSession = sessionRef.current;
      if (!currentPet || !currentSession || currentSession.graduated) return;
      setMind((m) => tickMind(m, currentPet, currentSession, cursorX));
      if (!fastRef.current && !atMilestone(currentSession)) {
        onSession({
          ...currentSession,
          hunger: Math.min(100, currentSession.hunger + 1),
          energy: Math.max(8, currentSession.energy - 0.4),
        });
      }
    }, 2800);
    return () => window.clearInterval(id);
  }, [pet?.id, cursorX, onSession]);

  useEffect(() => {
    if (!fast) return;
    const tmr = window.setInterval(() => {
      const current = sessionRef.current;
      if (!current || current.graduated) return;
      if (current.day >= current.maxDays) {
        setFast(false);
        setShowMilestone(true);
        if (current.day >= 5) onGraduate(petRef.current?.breedId ?? "");
        onSession({ ...current, milestoneSeen: true, trust: Math.min(100, current.trust + 8) });
        return;
      }
      const nextDay = current.day + 1;
      onSession({
        ...current,
        day: nextDay,
        trust: Math.min(100, current.trust + 14),
        memories: [...current.memories, dayCaption(nextDay, current.maxDays)],
      });
    }, 2800);
    return () => window.clearInterval(tmr);
  }, [fast, onSession, onGraduate]);

  useEffect(() => {
    if (session && atMilestone(session) && !fast) {
      setShowMilestone(true);
      if (session.day >= 5) onGraduate(pet?.breedId ?? "");
    }
  }, [session, fast, onGraduate, pet?.breedId]);

  const name = pet ? petName(pet) : "";
  const tummy = session ? Math.max(0, 100 - session.hunger) : 0;
  const active = Boolean(pet && session && !session.graduated);

  function interact(kind: "pet" | "feed" | "play") {
    const result = applyInteraction(mind, kind);
    setMind(result.mind);
    if (!result.accepted || !session || session.graduated) return;
    onSession({
      ...session,
      pets: session.pets + (kind === "pet" ? 1 : 0),
      feeds: session.feeds + (kind === "feed" ? 1 : 0),
      plays: session.plays + (kind === "play" ? 1 : 0),
      trust: Math.min(100, session.trust + (kind === "pet" ? 3 : 4)),
      hunger: kind === "feed" ? Math.max(0, session.hunger - 22) : session.hunger,
      energy: kind === "play" ? Math.max(8, session.energy - 10) : Math.min(100, session.energy + 4),
      habits: [...session.habits, { hour: new Date().getHours(), kind, at: Date.now() }].slice(-40),
      memories: [...session.memories, t(kind === "pet" ? "memoryPet" : kind === "feed" ? "memoryFeed" : "memoryPlay", { name })].slice(-16),
    });
  }

  function handleExtend() {
    if (!session || !pet) return;
    const next = extendStay(session, petName(pet));
    onSession(next);
    setShowMilestone(false);
    setMind((m) => ({ ...m, state: "happy", bubble: t("extendBubble") }));
    if (next.day >= 5) onGraduate(pet.breedId);
  }

  function handleGraduate() {
    if (!session || !pet) return;
    onSession({ ...session, graduated: true, milestoneSeen: true });
    onGraduate(pet.breedId);
    setShowMilestone(false);
    setShowGraduate(true);
  }

  return (
    <div className="courtyard-app">
      <header className="yard-top">
        <div>
          <p className="yard-kicker">{t("courtyardKicker")}</p>
          <h1>{t("brand")} <span>{t("brandSub")}</span></h1>
          <p className="yard-lead">{active ? t("yourCompanion", { name }) : t("courtyardLead")}</p>
        </div>
        <button className="primary adopt-cta" data-testid="btn-adopt-open" onClick={() => setShowAdopt(true)}>
          {t("adoptCta")}
        </button>
      </header>

      <div
        className="yard"
        data-testid="courtyard"
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursorX(((e.clientX - rect.left) / rect.width) * 100);
        }}
        onMouseLeave={() => setCursorX(null)}
      >
        <CourtyardScene pets={yardPets} style={theme} />
        <div className="theme-switcher" data-testid="theme-switcher" role="group" aria-label={t("themeSwitcher")}>
          {COURTYARD_STYLES.map((id) => (
            <button
              key={id}
              type="button"
              className={theme === id ? "picked" : ""}
              data-testid={`theme-${id}`}
              aria-pressed={theme === id}
              onClick={() => {
                setTheme(id);
                saveCourtyardStyle(id);
              }}
            >
              {t(id === "storybook" ? "themeStorybook" : id === "watercolor" ? "themeWatercolor" : "themeGoldenDeck")}
            </button>
          ))}
        </div>
        {active && pet && session && (
          <PixelPet
            breedId={pet.breedId}
            state={mind.state}
            facing={mind.facing}
            x={mind.x}
            y={heroY}
            size={148}
            bubble={mind.bubble}
            onPat={() => interact("pet")}
            onDrag={(x, y) => {
              setMind((m) => ({ ...m, x, parked: false }));
              if (y != null) setHeroY(y);
            }}
          />
        )}
        {!active && <p className="yard-empty">{session?.graduated ? t("stayEnded") : t("emptyYard")}</p>}
      </div>

      <footer className="yard-hud">
        {active && session ? (
          <>
            <div className="hud-status">
              <strong data-testid="day-progress">{companionshipLabel(session.day, session.cansGifted)}</strong>
              {session.cansGifted > 0 && <span className="badge ok" data-testid="extend-badge">{t(session.cansGifted === 1 ? "extendedBadge" : "extendedBadgePlural", { n: session.cansGifted })}</span>}
              <span>{t("trust")} {Math.round(session.trust)}</span>
              <span>{t("hunger")} {Math.round(tummy)}</span>
              <span>{t("energy")} {Math.round(session.energy)}</span>
            </div>
            <div className="controls">
              <button className="primary" data-testid="btn-pet" onClick={() => interact("pet")}>{t("petPat")}</button>
              <button className="ghost" onClick={() => interact("feed")}>{t("feed")}</button>
              <button className="ghost" onClick={() => interact("play")}>{t("play")}</button>
              <button
                className="ghost"
                data-testid="btn-fast-forward"
                onClick={() => setFast(true)}
                disabled={fast || atMilestone(session)}
              >
                {fast ? t("fastForwarding") : t("fastForward")}
              </button>
              <button className="ghost" data-testid="btn-album" onClick={() => setShowAlbum(true)}>{t("albumOpen")}</button>
            </div>
            <p className="meta">{t("courtyardHint")}</p>
          </>
        ) : (
          <div className="controls">
            <button className="ghost" data-testid="btn-album" onClick={() => setShowAlbum(true)}>{t("albumOpen")}</button>
          </div>
        )}
      </footer>

      {showAdopt && (
        <AdoptPopup
          roster={roster}
          saved={prefs}
          onSave={onSavePrefs}
          onAdopt={(next) => {
            setShowAdopt(false);
            onFoster(next);
          }}
          onClose={() => setShowAdopt(false)}
        />
      )}
      {showAlbum && <AlbumPopup stamps={album} onClose={() => setShowAlbum(false)} />}
      {showMilestone && pet && session && !session.graduated && (
        <FarewellModal
          pet={pet}
          session={session}
          mode="milestone"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={onStartOver}
        />
      )}
      {showGraduate && pet && session?.graduated && (
        <FarewellModal
          pet={pet}
          session={session}
          mode="graduate"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={onStartOver}
        />
      )}
    </div>
  );
}

