import { useEffect, useMemo, useRef, useState } from "react";
import {
  COURTYARD_STYLES,
  loadCourtyardStyle,
  saveCourtyardStyle,
  type CourtyardStyle,
} from "../courtyard";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import {
  closeDesktopPip,
  desktopBridge,
  openOrReuseDesktopPip,
  pipIsOpen,
  syncDesktopPip,
} from "../desktopPip";
import { companionshipLabel, t } from "../i18n";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  tickMind,
  type BehaviorMind,
} from "../pet/behavior";
import { atMilestone, extendStay, sessionForPet } from "../storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "../types";
import AdoptPopup from "./AdoptPopup";
import AlbumPopup from "./AlbumPopup";
import CourtyardScene from "./CourtyardScene";
import DesktopPetCard from "./DesktopPetCard";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";

interface LivePet {
  mind: BehaviorMind;
  y: number;
}

interface Props {
  roster: ShelterPet[];
  adoptedPets: FosterSession[];
  focusedPetId: string | null;
  desktopPetId: string | null;
  album: string[];
  prefs: AdoptPrefs | null;
  onSavePrefs: (prefs: AdoptPrefs) => void;
  onFoster: (pet: ShelterPet) => void;
  onFocusPet: (petId: string) => void;
  onDesktopPet: (petId: string) => void;
  onClearDesktopPet: () => void;
  onSession: (session: FosterSession) => void;
  onGraduate: (breedId: string) => void;
  onReleasePet: (petId: string) => void;
}

const START_SPOTS = [
  { x: 22, y: 9 },
  { x: 40, y: 12 },
  { x: 58, y: 8 },
  { x: 74, y: 11 },
  { x: 32, y: 16 },
  { x: 66, y: 15 },
];

function freshLive(index: number): LivePet {
  const spot = START_SPOTS[index % START_SPOTS.length];
  return { mind: { ...initialMind(), x: spot.x }, y: spot.y };
}

export default function CourtyardHome({
  roster, adoptedPets, focusedPetId, desktopPetId, album, prefs,
  onSavePrefs, onFoster, onFocusPet, onDesktopPet, onClearDesktopPet, onSession, onGraduate, onReleasePet,
}: Props) {
  const [live, setLive] = useState<Record<string, LivePet>>({});
  const [cursorX, setCursorX] = useState<number | null>(null);
  const [fast, setFast] = useState(false);
  const [showAdopt, setShowAdopt] = useState(false);
  const [showAlbum, setShowAlbum] = useState(false);
  const [milestonePetId, setMilestonePetId] = useState<string | null>(null);
  const [graduatePetId, setGraduatePetId] = useState<string | null>(null);
  const [theme, setTheme] = useState<CourtyardStyle>(loadCourtyardStyle);
  const [toast, setToast] = useState<string | null>(null);
  const [pinnedDesktop, setPinnedDesktop] = useState(false);
  const adoptedRef = useRef(adoptedPets);
  const liveRef = useRef(live);
  const fastRef = useRef(fast);
  const focusedRef = useRef(focusedPetId);
  adoptedRef.current = adoptedPets;
  liveRef.current = live;
  fastRef.current = fast;
  focusedRef.current = focusedPetId;

  const adoptedIds = useMemo(() => adoptedPets.map((session) => session.petId), [adoptedPets]);
  const previewPets = useMemo(
    () => (adoptedPets.length ? [] : roster.slice(0, 6)),
    [adoptedPets.length, roster],
  );
  const courtyardPets = useMemo(() => {
    const hideDesktop = Boolean(desktopBridge() && desktopPetId);
    return adoptedPets
      .filter((session) => !session.graduated && !(hideDesktop && session.petId === desktopPetId))
      .map((session) => roster.find((pet) => pet.id === session.petId))
      .filter((pet): pet is ShelterPet => Boolean(pet));
  }, [adoptedPets, desktopPetId, roster]);

  const focusedSession = sessionForPet(adoptedPets, focusedPetId);
  const focusedPet = focusedSession ? roster.find((pet) => pet.id === focusedSession.petId) ?? null : null;
  const focusedLive = focusedPetId ? live[focusedPetId] : undefined;
  const milestoneSession = sessionForPet(adoptedPets, milestonePetId);
  const milestonePet = milestoneSession ? roster.find((pet) => pet.id === milestoneSession.petId) ?? null : null;
  const graduateSession = sessionForPet(adoptedPets, graduatePetId);
  const graduatePet = graduateSession ? roster.find((pet) => pet.id === graduateSession.petId) ?? null : null;

  useEffect(() => {
    setLive((current) => {
      const next = { ...current };
      adoptedPets.forEach((session, index) => {
        if (!next[session.petId]) next[session.petId] = freshLive(index);
      });
      Object.keys(next).forEach((id) => {
        if (!adoptedPets.some((session) => session.petId === id)) delete next[id];
      });
      return next;
    });
  }, [adoptedPets]);

  useEffect(() => {
    if (!adoptedPets.length) return;
    const id = window.setInterval(() => {
      const sessions = adoptedRef.current;
      sessions.forEach((session) => {
        if (session.graduated) return;
        const pet = roster.find((item) => item.id === session.petId);
        const currentLive = liveRef.current[session.petId];
        if (!pet || !currentLive) return;
        const hideDesktop = Boolean(desktopBridge() && desktopPetId === session.petId);
        if (!hideDesktop) {
          setLive((current) => {
            const entry = current[session.petId];
            if (!entry) return current;
            return { ...current, [session.petId]: { ...entry, mind: tickMind(entry.mind, pet, session, cursorX) } };
          });
        }
        const focusedFast = fastRef.current && focusedRef.current === session.petId;
        if (!focusedFast && !atMilestone(session)) {
          onSession({
            ...session,
            hunger: Math.min(100, session.hunger + 1),
            energy: Math.max(8, session.energy - 0.4),
          });
        }
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [adoptedPets.length, cursorX, desktopPetId, onSession, roster]);

  useEffect(() => {
    if (!fast || !focusedPetId) return;
    const tmr = window.setInterval(() => {
      const current = sessionForPet(adoptedRef.current, focusedPetId);
      const pet = roster.find((item) => item.id === focusedPetId);
      if (!current || current.graduated || !pet) return;
      if (current.day >= current.maxDays) {
        setFast(false);
        setMilestonePetId(current.petId);
        if (current.day >= 5) onGraduate(pet.breedId);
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
  }, [fast, focusedPetId, onSession, onGraduate, roster]);

  useEffect(() => {
    const waiting = adoptedPets.find((session) => atMilestone(session));
    if (waiting && !fast && milestonePetId !== waiting.petId) {
      setMilestonePetId(waiting.petId);
      onFocusPet(waiting.petId);
      const pet = roster.find((item) => item.id === waiting.petId);
      if (waiting.day >= 5 && pet) onGraduate(pet.breedId);
    }
  }, [adoptedPets, fast, milestonePetId, onFocusPet, onGraduate, roster]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const name = focusedPet ? petName(focusedPet) : "";
  const tummy = focusedSession ? Math.max(0, 100 - focusedSession.hunger) : 0;
  const active = Boolean(focusedPet && focusedSession && !focusedSession.graduated);

  function patchLive(petId: string, patch: (entry: LivePet) => LivePet) {
    setLive((current) => {
      const entry = current[petId];
      if (!entry) return current;
      return { ...current, [petId]: patch(entry) };
    });
  }

  function interact(kind: "pet" | "feed" | "play") {
    if (!focusedPet || !focusedSession || !focusedLive || focusedSession.graduated) return;
    const result = applyInteraction(focusedLive.mind, kind);
    patchLive(focusedPet.id, (entry) => ({ ...entry, mind: result.mind }));
    if (!result.accepted) return;
    onSession({
      ...focusedSession,
      pets: focusedSession.pets + (kind === "pet" ? 1 : 0),
      feeds: focusedSession.feeds + (kind === "feed" ? 1 : 0),
      plays: focusedSession.plays + (kind === "play" ? 1 : 0),
      trust: Math.min(100, focusedSession.trust + (kind === "pet" ? 3 : 4)),
      hunger: kind === "feed" ? Math.max(0, focusedSession.hunger - 22) : focusedSession.hunger,
      energy: kind === "play" ? Math.max(8, focusedSession.energy - 10) : Math.min(100, focusedSession.energy + 4),
      habits: [...focusedSession.habits, { hour: new Date().getHours(), kind, at: Date.now() }].slice(-40),
      memories: [...focusedSession.memories, t(kind === "pet" ? "memoryPet" : kind === "feed" ? "memoryFeed" : "memoryPlay", { name })].slice(-16),
    });
  }

  function handlePetClick(petId: string) {
    if (focusedPetId !== petId) {
      onFocusPet(petId);
      setFast(false);
      return;
    }
    interact("pet");
  }

  function handleExtend() {
    if (!milestonePet || !milestoneSession) return;
    const next = extendStay(milestoneSession, petName(milestonePet));
    onSession(next);
    setMilestonePetId(null);
    patchLive(milestonePet.id, (entry) => ({ ...entry, mind: { ...entry.mind, state: "happy", bubble: t("extendBubble") } }));
    if (next.day >= 5) onGraduate(milestonePet.breedId);
  }

  function handleGraduate() {
    if (!milestonePet || !milestoneSession) return;
    onSession({ ...milestoneSession, graduated: true, milestoneSeen: true });
    onGraduate(milestonePet.breedId);
    setMilestonePetId(null);
    setGraduatePetId(milestonePet.id);
  }

  const desktopPet = desktopPetId ? roster.find((pet) => pet.id === desktopPetId) ?? null : null;
  const desktopSession = sessionForPet(adoptedPets, desktopPetId);

  function patDesktopPet() {
    if (!desktopSession || desktopSession.graduated) return;
    onSession({
      ...desktopSession,
      pets: desktopSession.pets + 1,
      trust: Math.min(100, desktopSession.trust + 3),
    });
  }

  function returnDesktopPet() {
    closeDesktopPip();
    setPinnedDesktop(false);
    onClearDesktopPet();
  }

  useEffect(() => {
    if (!desktopPet || !desktopSession || desktopSession.graduated) {
      if (!desktopPetId) syncDesktopPip(null);
      return;
    }
    syncDesktopPip({
      pet: desktopPet,
      session: desktopSession,
      onPat: patDesktopPet,
      onReturn: returnDesktopPet,
    });
  }, [desktopPet, desktopSession, desktopPetId]);

  async function sendFocusedToDesktop() {
    if (!focusedPet || !focusedSession) return;
    const swapping = Boolean(desktopPetId && desktopPetId !== focusedPet.id);
    const payload = {
      pet: focusedPet,
      session: focusedSession,
      onPat: () => {
        onSession({
          ...focusedSession,
          pets: focusedSession.pets + 1,
          trust: Math.min(100, focusedSession.trust + 3),
        });
      },
      onReturn: returnDesktopPet,
    };

    if (desktopBridge()) {
      onDesktopPet(focusedPet.id);
      setPinnedDesktop(false);
      setToast(swapping ? t("desktopSwapped", { name: petName(focusedPet) }) : t("desktopAssigned", { name: petName(focusedPet) }));
      return;
    }

    try {
      const opened = await openOrReuseDesktopPip(payload);
      if (opened) {
        onDesktopPet(focusedPet.id);
        setPinnedDesktop(false);
        setToast(swapping ? t("desktopSwapped", { name: petName(focusedPet) }) : t("desktopAssigned", { name: petName(focusedPet) }));
        return;
      }
    } catch {
      // Headless browsers and unsupported engines fall through to the in-page card.
    }

    onDesktopPet(focusedPet.id);
    setPinnedDesktop(true);
    setToast(t("desktopUnsupported"));
  }

  return (
    <div className="courtyard-app">
      <header className="yard-top">
        <div>
          <p className="yard-kicker">{t("courtyardKicker")}</p>
          <h1>{t("brand")} <span>{t("brandSub")}</span></h1>
          <p className="yard-lead">
            {adoptedPets.length > 1
              ? t("yourCompanions", { n: adoptedPets.length })
              : active
                ? t("yourCompanion", { name })
                : t("courtyardLead")}
          </p>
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
        <CourtyardScene pets={previewPets} style={theme} />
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
        {courtyardPets.map((pet) => {
          const session = sessionForPet(adoptedPets, pet.id);
          const entry = live[pet.id];
          if (!session || !entry) return null;
          const selected = pet.id === focusedPetId;
          return (
            <PixelPet
              key={pet.id}
              breedId={pet.breedId}
              state={entry.mind.state}
              facing={entry.mind.facing}
              x={entry.mind.x}
              y={entry.y}
              size={breedSpriteSize(pet.breedId)}
              bubble={selected ? entry.mind.bubble : null}
              selected={selected}
              testId={`yard-pet-${pet.id}`}
              onPat={() => handlePetClick(pet.id)}
              onDrag={(x, y) => {
                onFocusPet(pet.id);
                patchLive(pet.id, (current) => ({
                  mind: { ...current.mind, x, parked: false },
                  y: y ?? current.y,
                }));
              }}
            />
          );
        })}
        {!adoptedPets.length && <p className="yard-empty">{t("emptyYard")}</p>}
        {toast && <p className="yard-toast" data-testid="desktop-toast">{toast}</p>}
      </div>
      {pinnedDesktop && desktopPet && desktopSession && !desktopSession.graduated && (
        <div className="desktop-pin" data-testid="desktop-pin">
          <DesktopPetCard
            pet={desktopPet}
            session={desktopSession}
            compact
            onPat={patDesktopPet}
            onReturn={returnDesktopPet}
          />
        </div>
      )}

      <footer className="yard-hud">
        {adoptedPets.length > 0 && (
          <div className="pet-chips" data-testid="pet-chips">
            <span className="chip-label-inline">{t("yardPets", { n: adoptedPets.length })}</span>
            {adoptedPets.map((session) => {
              const pet = roster.find((item) => item.id === session.petId);
              if (!pet) return null;
              return (
                <button
                  key={pet.id}
                  type="button"
                  className={`chip ${focusedPetId === pet.id ? "picked" : ""}`}
                  data-testid={`chip-${pet.id}`}
                  onClick={() => {
                    onFocusPet(pet.id);
                    setFast(false);
                  }}
                >
                  {petName(pet)}
                </button>
              );
            })}
          </div>
        )}
        {active && focusedSession && focusedPet ? (
          <>
            <div className="hud-status">
              <strong data-testid="day-progress">{companionshipLabel(focusedSession.day, focusedSession.cansGifted)}</strong>
              {focusedSession.cansGifted > 0 && <span className="badge ok" data-testid="extend-badge">{t(focusedSession.cansGifted === 1 ? "extendedBadge" : "extendedBadgePlural", { n: focusedSession.cansGifted })}</span>}
              <span>{t("trust")} {Math.round(focusedSession.trust)}</span>
              <span>{t("hunger")} {Math.round(tummy)}</span>
              <span>{t("energy")} {Math.round(focusedSession.energy)}</span>
              {desktopPetId && (
                <span className="badge ok" data-testid="desktop-indicator">
                  {t("onDesktop")} · {petName(roster.find((pet) => pet.id === desktopPetId) ?? focusedPet)}
                </span>
              )}
            </div>
            <div className="controls">
              <button className="primary" data-testid="btn-pet" onClick={() => interact("pet")}>{t("petPat")}</button>
              <button className="ghost" onClick={() => interact("feed")}>{t("feed")}</button>
              <button className="ghost" onClick={() => interact("play")}>{t("play")}</button>
              <button
                className="ghost"
                data-testid="btn-fast-forward"
                onClick={() => setFast(true)}
                disabled={fast || atMilestone(focusedSession)}
              >
                {fast ? t("fastForwarding") : t("fastForward")}
              </button>
              <button
                className="ghost"
                data-testid="btn-desktop-pet"
                onClick={sendFocusedToDesktop}
              >
                {desktopPetId === focusedPet.id && (pinnedDesktop || pipIsOpen() || desktopBridge())
                  ? t("onDesktop")
                  : t("sendToDesktop")}
              </button>
              <button className="ghost" data-testid="btn-album" onClick={() => setShowAlbum(true)}>{t("albumOpen")}</button>
            </div>
            <p className="meta">{t("desktopLimit")} · {t("courtyardHint")}</p>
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
          adoptedIds={adoptedIds}
          onSave={onSavePrefs}
          onAdopt={(next) => {
            onFoster(next);
          }}
          onClose={() => setShowAdopt(false)}
        />
      )}
      {showAlbum && <AlbumPopup stamps={album} onClose={() => setShowAlbum(false)} />}
      {milestonePet && milestoneSession && !milestoneSession.graduated && (
        <FarewellModal
          pet={milestonePet}
          session={milestoneSession}
          mode="milestone"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={() => setGraduatePetId(null)}
        />
      )}
      {graduatePet && graduateSession?.graduated && (
        <FarewellModal
          pet={graduatePet}
          session={graduateSession}
          mode="graduate"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={() => {
            onReleasePet(graduatePet.id);
            setGraduatePetId(null);
          }}
        />
      )}
    </div>
  );
}
