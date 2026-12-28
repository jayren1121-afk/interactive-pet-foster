import { useEffect, useMemo, useRef, useState } from "react";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import { htmlLang, t, type StringKey } from "../i18n";
import { applyInteraction, initialMind, type BehaviorMind } from "../pet/behavior";
import { chaseSpeedFor, personalityOf, shyHesitateMs, shyWarmedUp, walkSpeedFor } from "../pet/personality";
import { pickRoamTarget, stepToward, viewportRoamBox } from "../pet/roam";
import { nextWanderDelay, pickWanderAction } from "../pet/wander";
import {
  atMilestone,
  extendStay,
  loadCustomName,
  newSession,
  recordTraitInteraction,
  saveCustomName,
} from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";
import { GroundCan } from "./CourtyardTools";
import { GroundBall } from "./ThrowBall";

type DeskAction = "pet" | "feed" | "ball";
type PlaceMode = "ball" | "treat" | null;

const PAD = 12;
const CATCH_PX = 14;
const CHASE_TIMEOUT_MS = 6000;
const SESSION_KEY = "interactive-pet-web-sessions";

interface Props {
  pet: ShelterPet;
  session: FosterSession | null;
  hidden: boolean;
  onHiddenChange: (hidden: boolean) => void;
  onSession: (session: FosterSession) => void;
}

function withName(name: string, line: string): string {
  if (line.startsWith(`${name}: `)) return line;
  return `${name}: ${line}`;
}

function joyKey(pet: ShelterPet, session: FosterSession | null, action: DeskAction): StringKey {
  const kind = personalityOf(pet);
  if (kind === "shy" && !shyWarmedUp(session) && action === "pet") return "deskJoyShyWait";
  if (kind === "playful") {
    return action === "pet" ? "deskJoyPlayPet" : action === "feed" ? "deskJoyPlayFeed" : "deskJoyPlayBall";
  }
  if (kind === "quiet") {
    return action === "pet" ? "deskJoyQuietPet" : action === "feed" ? "deskJoyQuietFeed" : "deskJoyQuietBall";
  }
  if (kind === "shy") {
    return action === "pet" ? "deskJoyShyPet" : action === "feed" ? "deskJoyShyFeed" : "deskJoyShyBall";
  }
  if (kind === "cuddly" || kind === "gentle") {
    return action === "pet" ? "deskJoyCuddlePet" : action === "feed" ? "deskJoyCuddleFeed" : "deskJoyCuddleBall";
  }
  return action === "pet" ? "deskJoySteadyPet" : action === "feed" ? "deskJoySteadyFeed" : "deskJoySteadyBall";
}

function loadLocalSession(petId: string): FosterSession {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, FosterSession>) : {};
    return parsed[petId] ? { ...newSession(petId), ...parsed[petId] } : newSession(petId);
  } catch {
    return newSession(petId);
  }
}

function saveLocalSession(session: FosterSession) {
  let parsed: Record<string, FosterSession> = {};
  try {
    parsed = JSON.parse(localStorage.getItem(SESSION_KEY) ?? "{}") as Record<string, FosterSession>;
  } catch {
    parsed = {};
  }
  parsed[session.petId] = session;
  localStorage.setItem(SESSION_KEY, JSON.stringify(parsed));
}

function clampPos(x: number, y: number, size: number) {
  const maxX = Math.max(PAD, window.innerWidth - size - PAD);
  const maxY = Math.max(PAD, window.innerHeight - size - PAD);
  return {
    x: Math.round(Math.max(PAD, Math.min(maxX, x))),
    y: Math.round(Math.max(PAD, Math.min(maxY, y))),
    hitLeft: x <= PAD,
    hitRight: x >= maxX,
    hitTop: y <= PAD,
    hitBottom: y >= maxY,
  };
}

function clampPoint(x: number, y: number) {
  return {
    x: Math.round(Math.max(PAD, Math.min(window.innerWidth - PAD, x))),
    y: Math.round(Math.max(PAD, Math.min(window.innerHeight - PAD, y))),
  };
}

export default function WebDesktopPet({ pet, session, hidden, onHiddenChange, onSession }: Props) {
  const size = Math.min(132, Math.max(72, breedSpriteSize(pet.breedId, 108)));
  const [customName, setCustomName] = useState<string | null>(() => loadCustomName(pet.id));
  const [localSession, setLocalSession] = useState<FosterSession>(() => session ?? loadLocalSession(pet.id));
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const [pos, setPos] = useState(() => clampPos(window.innerWidth * 0.62, window.innerHeight * 0.62, size));
  const [namingOpen, setNamingOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [actionOpen, setActionOpen] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [day5Open, setDay5Open] = useState(false);
  const [placeMode, setPlaceMode] = useState<PlaceMode>(null);
  const [cursor, setCursor] = useState({ x: 0, y: 0 });
  const [dropped, setDropped] = useState<{ mode: "ball" | "treat"; x: number; y: number } | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const mindRef = useRef(mind);
  const posRef = useRef(pos);
  const sizeRef = useRef(size);
  const sessionRef = useRef(localSession);
  const petRef = useRef(pet);
  const nextAtRef = useRef(Date.now() + 700);
  const chaseRef = useRef<{ x: number; y: number; mode: "ball" | "treat"; until: number; readyAt: number } | null>(null);
  const roamTargetRef = useRef<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number; moved: boolean } | null>(null);
  const busyRef = useRef(false);

  mindRef.current = mind;
  posRef.current = pos;
  sizeRef.current = size;
  petRef.current = pet;
  const liveSession = session ?? localSession;
  sessionRef.current = liveSession;
  const shownName = customName || petName(pet);
  const showDay5 = Boolean(day5Open && customName && atMilestone(liveSession));

  useEffect(() => {
    document.documentElement.lang = htmlLang();
  }, []);

  useEffect(() => {
    setCustomName(loadCustomName(pet.id));
    const nextSession = session ?? loadLocalSession(pet.id);
    setLocalSession(nextSession);
    setMind(initialMind());
    setNamingOpen(false);
    setActionOpen(false);
    setBubble(null);
    setPlaceMode(null);
    setDropped(null);
    chaseRef.current = null;
    roamTargetRef.current = null;
    busyRef.current = false;
    setDay5Open(Boolean(loadCustomName(pet.id) && atMilestone(nextSession)));
    setPos((current) => clampPos(current.x, current.y, size));
  }, [pet.id, session, size]);

  useEffect(() => {
    if (namingOpen) nameInputRef.current?.focus();
  }, [namingOpen]);

  useEffect(() => {
    const onResize = () => setPos((current) => clampPos(current.x, current.y, sizeRef.current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!placeMode) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancelPlacement();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placeMode]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const currentPet = petRef.current;
      const currentSession = sessionRef.current;
      const chase = chaseRef.current;
      if (chase && !dragRef.current) {
        if (now >= chase.readyAt) {
          const spriteX = posRef.current.x + sizeRef.current / 2;
          const spriteY = posRef.current.y + sizeRef.current / 2;
          const dx = chase.x - spriteX;
          const dy = chase.y - spriteY;
          const dist = Math.hypot(dx, dy);
          if (dist <= CATCH_PX || Date.now() >= chase.until) {
            const mode = chase.mode;
            chaseRef.current = null;
            busyRef.current = false;
            setDropped(null);
            celebrateChase(mode === "treat" ? "feed" : "ball");
          } else {
            const speed = chaseSpeedFor(currentPet, currentSession) * 14;
            const step = Math.min(dist, speed * dt);
            const next = clampPos(
              posRef.current.x + (dx / dist) * step,
              posRef.current.y + (dy / dist) * step,
              sizeRef.current,
            );
            const facing: 1 | -1 = dx < 0 ? -1 : 1;
            setPos(next);
            setMind((current) => ({ ...current, state: "walk", facing }));
          }
        }
      } else if (!dragRef.current && !busyRef.current && !placeMode && !roamTargetRef.current && Date.now() >= nextAtRef.current) {
        const action = pickWanderAction(currentPet);
        if (action === "walk") {
          roamTargetRef.current = pickRoamTarget(posRef.current.x, posRef.current.y, viewportRoamBox(sizeRef.current));
          setMind((current) => ({
            ...current,
            state: "walk",
            facing: roamTargetRef.current && roamTargetRef.current.x < posRef.current.x ? -1 : 1,
          }));
        } else {
          nextAtRef.current = Date.now() + nextWanderDelay(currentPet);
          setMind((current) => ({ ...current, state: action }));
        }
      } else if (!dragRef.current && !busyRef.current && roamTargetRef.current) {
        const speed = Math.max(70, walkSpeedFor(currentPet, currentSession) * 12);
        const box = viewportRoamBox(sizeRef.current);
        const stepped = stepToward(
          posRef.current.x,
          posRef.current.y,
          roamTargetRef.current.x,
          roamTargetRef.current.y,
          speed * dt,
          box,
        );
        setPos(clampPos(stepped.x, stepped.y, sizeRef.current));
        setMind((current) => ({ ...current, state: "walk", facing: stepped.facing }));
        if (stepped.arrived || (stepped.hitEdge && Math.hypot(stepped.x - roamTargetRef.current.x, stepped.y - roamTargetRef.current.y) > 24)) {
          roamTargetRef.current = null;
          nextAtRef.current = Date.now() + nextWanderDelay(currentPet);
          setMind((current) => ({ ...current, state: "sit" }));
        }
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [placeMode]);

  function persistSession(next: FosterSession) {
    setLocalSession(next);
    saveLocalSession(next);
    if (session) onSession(next);
  }

  function speak(line: string) {
    setBubble(withName(shownName, line));
  }

  function cancelPlacement() {
    setPlaceMode(null);
    setDropped(null);
    chaseRef.current = null;
    roamTargetRef.current = null;
    busyRef.current = false;
    nextAtRef.current = Date.now() + nextWanderDelay(pet);
  }

  function startPlacement(mode: "ball" | "treat") {
    setActionOpen(false);
    setNamingOpen(false);
    setBubble(null);
    busyRef.current = true;
    setPlaceMode(mode);
  }

  function dropTarget(clientX: number, clientY: number) {
    if (!placeMode) return;
    const point = clampPoint(clientX, clientY);
    const hesitate = shyHesitateMs(pet, liveSession);
    setDropped({ mode: placeMode, x: point.x, y: point.y });
    setPlaceMode(null);
    chaseRef.current = {
      x: point.x,
      y: point.y,
      mode: placeMode,
      readyAt: performance.now() + hesitate,
      until: Date.now() + CHASE_TIMEOUT_MS + hesitate,
    };
    setMind((current) => ({ ...current, state: hesitate ? "sit" : "walk" }));
  }

  function celebrateChase(kind: "feed" | "ball") {
    const result = applyInteraction(mindRef.current, kind === "ball" ? "play" : kind);
    setMind({ ...result.mind, state: "happy" });
    nextAtRef.current = Date.now() + 1800;
    const live = sessionRef.current;
    const next: FosterSession = {
      ...live,
      feeds: live.feeds + (kind === "feed" ? 1 : 0),
      plays: live.plays + (kind === "ball" ? 1 : 0),
      trust: Math.min(100, live.trust + (kind === "feed" ? 4 : 2)),
      hunger: kind === "feed" ? Math.max(0, live.hunger - 22) : live.hunger,
    };
    persistSession(next);
    recordTraitInteraction(petRef.current.traits);
    speak(t(kind === "feed" ? "deskChaseTreat" : "deskChaseBall"));
    if (atMilestone(next)) setDay5Open(true);
  }

  function interact(kind: DeskAction) {
    setActionOpen(false);
    setNamingOpen(false);
    const result = applyInteraction(mind, kind === "ball" ? "play" : kind);
    setMind({ ...result.mind, state: "happy" });
    nextAtRef.current = Date.now() + 1800;
    const next: FosterSession = {
      ...liveSession,
      pets: liveSession.pets + (kind === "pet" ? 1 : 0),
      feeds: liveSession.feeds + (kind === "feed" ? 1 : 0),
      plays: liveSession.plays + (kind === "ball" ? 1 : 0),
      trust: Math.min(100, liveSession.trust + (kind === "pet" ? 3 : kind === "feed" ? 4 : 2)),
      hunger: kind === "feed" ? Math.max(0, liveSession.hunger - 22) : liveSession.hunger,
    };
    persistSession(next);
    recordTraitInteraction(pet.traits);
    speak(t(joyKey(pet, next, kind)));
    if (atMilestone(next)) setDay5Open(true);
  }

  function confirmName() {
    const saved = saveCustomName(pet.id, nameDraft);
    if (!saved) return;
    setCustomName(saved);
    setNamingOpen(false);
    setActionOpen(false);
    setMind((current) => ({ ...current, state: "happy" }));
    setBubble(t("deskNameDone", { name: saved }));
    if (atMilestone(liveSession)) {
      window.setTimeout(() => {
        setBubble(null);
        setDay5Open(true);
      }, 1800);
    }
  }

  function onPetClick() {
    if (!customName) {
      setNamingOpen(true);
      setActionOpen(false);
      setDay5Open(false);
      setBubble(null);
      setNameDraft("");
      return;
    }
    if (atMilestone(liveSession) && !day5Open && !bubble) {
      setDay5Open(true);
      setActionOpen(false);
      return;
    }
    setActionOpen((open) => !open);
    setNamingOpen(false);
  }

  function giveCan() {
    const next = extendStay(liveSession, shownName);
    persistSession(next);
    setDay5Open(false);
    setActionOpen(false);
    setMind((current) => ({ ...current, state: "happy" }));
    speak(t("deskThankCan"));
  }

  function setHiddenState(next: boolean) {
    onHiddenChange(next);
    setActionOpen(false);
    setNamingOpen(false);
    cancelPlacement();
  }

  useEffect(() => {
    if (!hidden) return;
    setActionOpen(false);
    setNamingOpen(false);
    cancelPlacement();
  }, [hidden]);

  const day5Line = useMemo(
    () => withName(shownName, t("deskDay5Ask", { days: liveSession.maxDays, pets: liveSession.pets, balls: liveSession.plays })),
    [liveSession, shownName],
  );

  if (hidden) {
    return (
      <button
        type="button"
        className="web-pet-show"
        data-testid="web-pet-show"
        onClick={() => setHiddenState(false)}
      >
        {t("webPetShow")}
      </button>
    );
  }

  return (
    <div className="web-pet-layer" data-testid="web-pet-layer">
      {placeMode && (
        <div
          className="web-pet-place"
          data-testid="web-pet-place"
          onPointerMove={(event) => setCursor({ x: event.clientX, y: event.clientY })}
          onPointerDown={(event) => {
            if (event.button === 2) {
              event.preventDefault();
              cancelPlacement();
              return;
            }
            if (event.button === 0) dropTarget(event.clientX, event.clientY);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            cancelPlacement();
          }}
        >
          <p className="web-pet-hint" data-testid="web-pet-hint">
            {placeMode === "treat" ? t("webPetDropTreat") : t("webPetDropBall")}
          </p>
          {placeMode === "ball" ? <GroundBall x={0} y={0} /> : <GroundCan x={0} y={0} />}
          <div className="web-pet-follow" style={{ left: cursor.x, top: cursor.y }}>
            {placeMode === "ball" ? <GroundBall x={0} y={0} /> : <GroundCan x={0} y={0} />}
          </div>
        </div>
      )}

      {dropped && (
        <div className="web-pet-dropped" style={{ left: dropped.x, top: dropped.y }} data-testid="web-pet-dropped">
          {dropped.mode === "ball" ? <GroundBall x={0} y={0} bouncing /> : <GroundCan x={0} y={0} bouncing />}
        </div>
      )}

      <div
        className="web-pet-actor"
        data-testid="web-pet-actor"
        style={{ left: pos.x, top: pos.y, width: size, height: size }}
      >
        {(namingOpen || bubble || showDay5 || (actionOpen && customName)) && (
          <div className="web-pet-chrome">
            {(namingOpen || bubble || showDay5) && (
              <div className="desktop-speech" data-testid="web-pet-speech">
                {namingOpen ? (
                  <>
                    <p data-testid="web-pet-name-ask">{t("deskNameAsk")}</p>
                    <form
                      className="desktop-name-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        confirmName();
                      }}
                    >
                      <input
                        ref={nameInputRef}
                        data-testid="web-pet-name-input"
                        value={nameDraft}
                        maxLength={12}
                        placeholder={t("deskNamePlaceholder")}
                        onChange={(event) => setNameDraft(event.target.value)}
                      />
                      <button className="primary" type="submit" data-testid="web-pet-name-save">
                        {t("deskNameSave")}
                      </button>
                    </form>
                  </>
                ) : showDay5 ? (
                  <>
                    <p data-testid="web-pet-day5-ask">{day5Line}</p>
                    <button className="primary" type="button" data-testid="web-pet-day5-can" onClick={giveCan}>
                      {t("deskDay5Can")}
                    </button>
                  </>
                ) : (
                  <p data-testid="web-pet-happy-bubble">{bubble}</p>
                )}
              </div>
            )}
            {actionOpen && customName && (
              <div className="desktop-action-box web-pet-actions" data-testid="web-pet-action-box">
                <button type="button" data-testid="web-pet-act-pet" onClick={() => interact("pet")}>{t("petPat")}</button>
                <button type="button" data-testid="web-pet-act-feed" onClick={() => startPlacement("treat")}>{t("feed")}</button>
                <button type="button" data-testid="web-pet-act-ball" onClick={() => startPlacement("ball")}>{t("throwBall")}</button>
                <button
                  type="button"
                  className="desktop-rename"
                  data-testid="web-pet-act-rename"
                  onClick={() => {
                    setActionOpen(false);
                    setNamingOpen(true);
                    setNameDraft(customName);
                  }}
                >
                  {t("deskRename")}
                </button>
                <button type="button" className="web-pet-hide" data-testid="web-pet-hide" onClick={() => setHiddenState(true)}>
                  {t("webPetHide")}
                </button>
              </div>
            )}
          </div>
        )}

        <div
          className="web-pet-body"
          data-testid="web-pet-body"
          onPointerDown={(event) => {
            if (event.button !== 0 || placeMode) return;
            (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
            dragRef.current = {
              startX: event.clientX,
              startY: event.clientY,
              originX: posRef.current.x,
              originY: posRef.current.y,
              moved: false,
            };
          }}
          onPointerMove={(event) => {
            if (!dragRef.current) return;
            const dx = event.clientX - dragRef.current.startX;
            const dy = event.clientY - dragRef.current.startY;
            if (Math.abs(dx) > 3 || Math.abs(dy) > 3) dragRef.current.moved = true;
            if (!dragRef.current.moved) return;
            setPos(clampPos(dragRef.current.originX + dx, dragRef.current.originY + dy, size));
          }}
          onPointerUp={() => {
            const current = dragRef.current;
            dragRef.current = null;
            roamTargetRef.current = null;
            nextAtRef.current = Date.now() + nextWanderDelay(pet);
            if (current && !current.moved) onPetClick();
          }}
        >
          <PixelPet
            breedId={pet.breedId}
            state={mind.state}
            facing={mind.facing}
            x={50}
            size={size}
            bubble={null}
            widget
            personality={personalityOf(pet)}
            onPat={() => undefined}
            onDrag={() => undefined}
          />
        </div>
      </div>
    </div>
  );
}
