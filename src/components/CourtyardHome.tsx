import { useEffect, useMemo, useRef, useState } from "react";
import {
  COURTYARD_STYLES,
  loadCourtyardStyle,
  saveCourtyardStyle,
  type CourtyardStyle,
} from "../courtyard";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import { desktopBridge, summonAndWatchFocus } from "../desktopLaunch";
import { companionshipLabel, t } from "../i18n";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  type BehaviorMind,
} from "../pet/behavior";
import {
  clampBallSpot,
  decideWander,
  pauseWander,
  reachedBall,
  resumeWander,
  startWander,
  stepChase,
  stepWander,
  type WanderPose,
} from "../pet/wander";
import { atMilestone, extendStay, sessionForPet } from "../storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "../types";
import AdoptPopup from "./AdoptPopup";
import AlbumPopup from "./AlbumPopup";
import CourtyardScene from "./CourtyardScene";
import DesktopInstallModal from "./DesktopInstallModal";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";
import { CatchSparkle, GroundBall, HeldBall } from "./ThrowBall";

interface LivePet {
  mind: BehaviorMind;
  wander: WanderPose;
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
  const wander = startWander(spot.x, spot.y, 350 + index * 320 + Math.random() * 800);
  return { mind: { ...initialMind(), x: spot.x, facing: wander.facing }, wander };
}

function syncMind(mind: BehaviorMind, wander: WanderPose): BehaviorMind {
  return { ...mind, state: wander.state, facing: wander.facing, x: wander.x };
}

export default function CourtyardHome({
  roster, adoptedPets, focusedPetId, desktopPetId, album, prefs,
  onSavePrefs, onFoster, onFocusPet, onDesktopPet, onClearDesktopPet, onSession, onGraduate, onReleasePet,
}: Props) {
  const [live, setLive] = useState<Record<string, LivePet>>({});
  const [fast, setFast] = useState(false);
  const [showAdopt, setShowAdopt] = useState(false);
  const [showAlbum, setShowAlbum] = useState(false);
  const [milestonePetId, setMilestonePetId] = useState<string | null>(null);
  const [graduatePetId, setGraduatePetId] = useState<string | null>(null);
  const [theme, setTheme] = useState<CourtyardStyle>(loadCourtyardStyle);
  const [toast, setToast] = useState<string | null>(null);
  const [installPetName, setInstallPetName] = useState<string | null>(null);
  const [throwMode, setThrowMode] = useState(false);
  const [heldBall, setHeldBall] = useState<{ x: number; y: number } | null>(null);
  const [groundBall, setGroundBall] = useState<{ x: number; y: number } | null>(null);
  const [ballBounce, setBallBounce] = useState(false);
  const [sparkle, setSparkle] = useState<{ x: number; y: number } | null>(null);
  const adoptedRef = useRef(adoptedPets);
  const liveRef = useRef(live);
  const fastRef = useRef(fast);
  const focusedRef = useRef(focusedPetId);
  const throwModeRef = useRef(throwMode);
  const groundBallRef = useRef(groundBall);
  const yardRef = useRef<HTMLDivElement | null>(null);
  const catchingRef = useRef(false);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  adoptedRef.current = adoptedPets;
  liveRef.current = live;
  fastRef.current = fast;
  focusedRef.current = focusedPetId;
  throwModeRef.current = throwMode;
  groundBallRef.current = groundBall;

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
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const stamp = Date.now();
      setLive((current) => {
        let changed = false;
        const next = { ...current };
        adoptedRef.current.forEach((session) => {
          if (session.graduated) return;
          const pet = roster.find((item) => item.id === session.petId);
          const entry = current[session.petId];
          if (!pet || !entry) return;
          const hideDesktop = Boolean(desktopBridge() && desktopPetId === session.petId);
          if (hideDesktop || entry.wander.dragging) return;
          const ball = groundBallRef.current;
          const chasing = Boolean(ball && focusedRef.current === session.petId);
          const pose = !chasing && !Number.isFinite(entry.wander.nextAt)
            ? resumeWander(entry.wander, entry.wander.x, entry.wander.y)
            : entry.wander;
          const moved = chasing && ball
            ? stepChase(pose, ball.x, ball.y, dt)
            : stepWander(decideWander(pose, pet, stamp), dt);
          if (chasing && ball && !catchingRef.current && reachedBall(moved, ball.x, ball.y)) {
            catchingRef.current = true;
            queueMicrotask(() => catchBall(session.petId, ball));
          }
          if (
            moved.x === entry.wander.x &&
            moved.y === entry.wander.y &&
            moved.state === entry.wander.state &&
            moved.facing === entry.wander.facing &&
            moved.nextAt === entry.wander.nextAt
          ) {
            return;
          }
          changed = true;
          next[session.petId] = { wander: moved, mind: syncMind(entry.mind, moved) };
        });
        return changed ? next : current;
      });
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [adoptedPets.length, desktopPetId, roster]);

  useEffect(() => {
    if (!adoptedPets.length) return;
    const id = window.setInterval(() => {
      adoptedRef.current.forEach((session) => {
        if (session.graduated) return;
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
  }, [adoptedPets.length, onSession]);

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
    const id = window.setTimeout(() => setToast(null), 5200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    if (!throwMode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitThrowMode();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [throwMode]);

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
    patchLive(focusedPet.id, (entry) => ({
      mind: result.mind,
      wander: {
        ...entry.wander,
        state: result.mind.state,
        nextAt: Date.now() + 1800,
        targetX: entry.wander.x,
        targetY: entry.wander.y,
      },
    }));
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
    if (throwModeRef.current) return;
    if (focusedPetId !== petId) {
      onFocusPet(petId);
      setFast(false);
      return;
    }
    interact("pet");
  }

  function chaserId(): string | null {
    if (focusedPetId && adoptedPets.some((session) => session.petId === focusedPetId)) return focusedPetId;
    if (adoptedPets[0]) return adoptedPets[0].petId;
    return previewPets[0]?.id ?? null;
  }

  function exitThrowMode() {
    setThrowMode(false);
    setHeldBall(null);
    setGroundBall(null);
    setBallBounce(false);
    catchingRef.current = false;
  }

  function toggleThrowMode() {
    if (throwMode) {
      exitThrowMode();
      return;
    }
    const nextChaser = chaserId();
    if (nextChaser && adoptedPets.some((session) => session.petId === nextChaser)) {
      onFocusPet(nextChaser);
    }
    setThrowMode(true);
  }

  function placeBall(clientX: number, clientY: number) {
    const yard = yardRef.current;
    if (!yard || !throwModeRef.current) return;
    const rect = yard.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((rect.bottom - clientY) / rect.height) * 100;
    const spot = clampBallSpot(rawX, rawY);
    catchingRef.current = false;
    setGroundBall(spot);
    setHeldBall(null);
    setBallBounce(true);
    window.setTimeout(() => setBallBounce(false), 420);
    const petId = focusedRef.current ?? chaserId();
    if (petId && liveRef.current[petId]) {
      patchLive(petId, (entry) => {
        const wander = {
          ...entry.wander,
          state: "walk" as const,
          facing: (spot.x >= entry.wander.x ? 1 : -1) as 1 | -1,
          targetX: spot.x,
          targetY: spot.y,
          nextAt: Number.POSITIVE_INFINITY,
          dragging: false,
        };
        return { wander, mind: syncMind(entry.mind, wander) };
      });
    }
  }

  function catchBall(petId: string, ball: { x: number; y: number }) {
    if (!groundBallRef.current) return;
    groundBallRef.current = null;
    setGroundBall(null);
    setSparkle(ball);
    window.setTimeout(() => setSparkle(null), 800);
    if (throwModeRef.current && pointerRef.current) setHeldBall(pointerRef.current);
    patchLive(petId, (entry) => {
      const wander = {
        ...entry.wander,
        state: "happy" as const,
        nextAt: Date.now() + 1100,
        targetX: entry.wander.x,
        targetY: entry.wander.y,
      };
      return { wander, mind: { ...syncMind(entry.mind, wander), bubble: null } };
    });
    const session = sessionForPet(adoptedRef.current, petId);
    if (session && !session.graduated) {
      onSession({
        ...session,
        plays: session.plays + 1,
        trust: Math.min(100, session.trust + 2),
        energy: Math.max(8, session.energy - 2),
      });
    }
    catchingRef.current = false;
  }

  function handleExtend() {
    if (!milestonePet || !milestoneSession) return;
    const next = extendStay(milestoneSession, petName(milestonePet));
    onSession(next);
    setMilestonePetId(null);
    patchLive(milestonePet.id, (entry) => ({
      mind: { ...entry.mind, state: "happy", bubble: t("extendBubble") },
      wander: { ...entry.wander, state: "happy", nextAt: Date.now() + 2200 },
    }));
    if (next.day >= 5) onGraduate(milestonePet.breedId);
  }

  function handleGraduate() {
    if (!milestonePet || !milestoneSession) return;
    onSession({ ...milestoneSession, graduated: true, milestoneSeen: true });
    onGraduate(milestonePet.breedId);
    setMilestonePetId(null);
    setGraduatePetId(milestonePet.id);
  }

  function returnDesktopPet() {
    desktopBridge()?.hidePet();
    onClearDesktopPet();
  }

  function sendFocusedToDesktop() {
    if (!focusedPet || !focusedSession) return;
    const swapping = Boolean(desktopPetId && desktopPetId !== focusedPet.id);
    if (desktopBridge()) {
      onDesktopPet(focusedPet.id);
      setToast(swapping ? t("desktopSwapped", { name: petName(focusedPet) }) : t("desktopAssigned", { name: petName(focusedPet) }));
      return;
    }
    const name = petName(focusedPet);
    summonAndWatchFocus(
      focusedPet.id,
      name,
      focusedPet.breedId,
      () => setInstallPetName(name),
      () => onDesktopPet(focusedPet.id),
    );
  }

  function retryDesktopSummon() {
    if (!focusedPet) return;
    const name = petName(focusedPet);
    summonAndWatchFocus(
      focusedPet.id,
      name,
      focusedPet.breedId,
      () => setInstallPetName(name),
      () => {
        onDesktopPet(focusedPet.id);
        setInstallPetName(null);
      },
    );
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
        className={`yard ${throwMode ? "throwing" : ""}`}
        data-testid="courtyard"
        ref={yardRef}
        onPointerMove={(event) => {
          pointerRef.current = { x: event.clientX, y: event.clientY };
          if (!throwMode || groundBall) return;
          setHeldBall({ x: event.clientX, y: event.clientY });
        }}
        onPointerLeave={() => setHeldBall(null)}
        onPointerDown={(event) => {
          if (!throwMode || event.button !== 0) return;
          if ((event.target as HTMLElement).closest(".theme-switcher")) return;
          event.preventDefault();
          placeBall(event.clientX, event.clientY);
        }}
      >
        <CourtyardScene
          pets={previewPets}
          style={theme}
          ball={groundBall}
          chaserId={!adoptedPets.length ? previewPets[0]?.id ?? null : null}
          onCatch={() => {
            if (groundBallRef.current) catchBall(previewPets[0]?.id ?? "", groundBallRef.current);
          }}
        />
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
              x={entry.wander.x}
              y={entry.wander.y}
              size={breedSpriteSize(pet.breedId)}
              bubble={selected ? entry.mind.bubble : null}
              selected={selected}
              testId={`yard-pet-${pet.id}`}
              onPat={() => handlePetClick(pet.id)}
              onDragStart={() => {
                onFocusPet(pet.id);
                patchLive(pet.id, (current) => {
                  const wander = pauseWander(current.wander);
                  return { wander, mind: syncMind(current.mind, wander) };
                });
              }}
              onDrag={(x, y) => {
                patchLive(pet.id, (current) => {
                  const wander = { ...current.wander, x, y: y ?? current.wander.y, dragging: true };
                  return { wander, mind: { ...current.mind, x, parked: false } };
                });
              }}
              onDragEnd={(x, y) => {
                patchLive(pet.id, (current) => {
                  const wander = resumeWander(current.wander, x, y ?? current.wander.y);
                  return { wander, mind: syncMind(current.mind, wander) };
                });
              }}
            />
          );
        })}
        {!adoptedPets.length && <p className="yard-empty">{t("emptyYard")}</p>}
        {groundBall && <GroundBall x={groundBall.x} y={groundBall.y} bouncing={ballBounce} />}
        {sparkle && <CatchSparkle x={sparkle.x} y={sparkle.y} />}
        {toast && <p className="yard-toast" data-testid="desktop-toast">{toast}</p>}
      </div>
      {throwMode && heldBall && !groundBall && <HeldBall x={heldBall.x} y={heldBall.y} />}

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
                className={throwMode ? "primary throw-active" : "ghost"}
                data-testid="btn-throw-ball"
                aria-pressed={throwMode}
                onClick={toggleThrowMode}
              >
                {throwMode ? t("stopThrowing") : t("throwBall")}
              </button>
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
                {desktopPetId === focusedPet.id ? t("onDesktop") : t("sendToDesktop")}
              </button>
              {desktopPetId && (
                <button className="ghost" data-testid="btn-return-desktop" onClick={returnDesktopPet}>
                  {t("returnToYard")}
                </button>
              )}
              <button className="ghost" data-testid="btn-album" onClick={() => setShowAlbum(true)}>{t("albumOpen")}</button>
            </div>
            <p className="meta">{t("desktopLimit")} · {t("courtyardHint")}</p>
          </>
        ) : (
          <div className="controls">
            <button
              className={throwMode ? "primary throw-active" : "ghost"}
              data-testid="btn-throw-ball"
              aria-pressed={throwMode}
              onClick={toggleThrowMode}
            >
              {throwMode ? t("stopThrowing") : t("throwBall")}
            </button>
            <button className="ghost" data-testid="btn-album" onClick={() => setShowAlbum(true)}>{t("albumOpen")}</button>
          </div>
        )}
      </footer>

      {installPetName && (
        <DesktopInstallModal
          petName={installPetName}
          onRetry={retryDesktopSummon}
          onStay={() => setInstallPetName(null)}
        />
      )}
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
