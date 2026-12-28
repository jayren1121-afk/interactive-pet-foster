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
import { t } from "../i18n";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  type BehaviorMind,
} from "../pet/behavior";
import {
  personalityOf,
  shyHesitateMs,
  shyWarmedUp,
} from "../pet/personality";
import {
  clampBallSpot,
  decideWander,
  pauseWander,
  personalityChaseSpeed,
  personalityWalkSpeed,
  reachedBall,
  resumeWander,
  startWander,
  stepChase,
  stepWander,
  type WanderPose,
} from "../pet/wander";
import { atMilestone, extendStay, recordTraitInteraction, saveDesktopCooldown, sessionForPet } from "../storage";
import type { AdoptPrefs, FosterSession, ShelterPet } from "../types";
import AdoptPopup from "./AdoptPopup";
import CourtyardScene from "./CourtyardScene";
import DesktopSummonModal from "./DesktopSummonModal";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";
import WebPetMenu from "./WebPetMenu";
import { GroundCan, HeldCan, HeldHand } from "./CourtyardTools";
import { CatchSparkle, GroundBall, HeldBall } from "./ThrowBall";

type YardTool = "none" | "pet" | "feed" | "ball";
type GroundItem = { kind: "ball" | "can"; x: number; y: number };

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
  webPetId: string;
  webPetHidden: boolean;
  webPetChoices: ShelterPet[];
  defaultWebPetId: string;
  onWebPetChange: (petId: string) => void;
  onWebPetHidden: (hidden: boolean) => void;
}

const MAX_COURTYARD_PETS = 5;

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
  roster, adoptedPets, focusedPetId, desktopPetId, prefs,
  onSavePrefs, onFoster, onFocusPet, onDesktopPet, onClearDesktopPet, onSession, onGraduate, onReleasePet,
  webPetId, webPetHidden, webPetChoices, defaultWebPetId, onWebPetChange, onWebPetHidden,
}: Props) {
  const [live, setLive] = useState<Record<string, LivePet>>({});
  const [fast, setFast] = useState(false);
  const [showAdopt, setShowAdopt] = useState(false);
  const [milestonePetId, setMilestonePetId] = useState<string | null>(null);
  const [graduatePetId, setGraduatePetId] = useState<string | null>(null);
  const [theme, setTheme] = useState<CourtyardStyle>(loadCourtyardStyle);
  const [toast, setToast] = useState<string | null>(null);
  const [installPetName, setInstallPetName] = useState<string | null>(null);
  const [desktopPickerOpen, setDesktopPickerOpen] = useState(false);
  const [webPetMenuOpen, setWebPetMenuOpen] = useState(false);
  const [webPetMenuAnchor, setWebPetMenuAnchor] = useState({ right: 24, bottom: 88 });
  const webPetButtonRef = useRef<HTMLButtonElement | null>(null);
  const [activeTool, setActiveTool] = useState<YardTool>("none");
  const [heldCursor, setHeldCursor] = useState<{ x: number; y: number } | null>(null);
  const [groundItem, setGroundItem] = useState<GroundItem | null>(null);
  const [itemBounce, setItemBounce] = useState(false);
  const [sparkle, setSparkle] = useState<{ x: number; y: number } | null>(null);
  const [stroking, setStroking] = useState(false);
  const [previewHappyId, setPreviewHappyId] = useState<string | null>(null);
  const adoptedRef = useRef(adoptedPets);
  const liveRef = useRef(live);
  const fastRef = useRef(fast);
  const focusedRef = useRef(focusedPetId);
  const activeToolRef = useRef(activeTool);
  const groundItemRef = useRef(groundItem);
  const yardRef = useRef<HTMLDivElement | null>(null);
  const catchingRef = useRef(false);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const lastPetAtRef = useRef<Record<string, number>>({});
  const strokeTimerRef = useRef<number | null>(null);
  const chaseReadyAtRef = useRef<Record<string, number>>({});
  const hesitateUntilRef = useRef<Record<string, number>>({});
  adoptedRef.current = adoptedPets;
  liveRef.current = live;
  fastRef.current = fast;
  focusedRef.current = focusedPetId;
  activeToolRef.current = activeTool;
  groundItemRef.current = groundItem;

  const adoptedIds = useMemo(() => adoptedPets.map((session) => session.petId), [adoptedPets]);
  const previewPets = useMemo(
    () => (adoptedPets.length ? [] : roster.slice(0, 3)),
    [adoptedPets.length, roster],
  );
  const courtyardPets = useMemo(() => {
    const hideDesktop = Boolean(desktopBridge() && desktopPetId);
    return adoptedPets
      .filter((session) => !session.graduated && !(hideDesktop && session.petId === desktopPetId))
      .slice(0, MAX_COURTYARD_PETS)
      .map((session) => roster.find((pet) => pet.id === session.petId))
      .filter((pet): pet is ShelterPet => Boolean(pet));
  }, [adoptedPets, desktopPetId, roster]);

  const focusedSession = sessionForPet(adoptedPets, focusedPetId);
  const focusedPet = focusedSession ? roster.find((pet) => pet.id === focusedSession.petId) ?? null : null;
  const summonPets = useMemo(
    () => adoptedPets
      .filter((session) => !session.graduated)
      .slice(0, MAX_COURTYARD_PETS)
      .map((session) => roster.find((pet) => pet.id === session.petId))
      .filter((pet): pet is ShelterPet => Boolean(pet)),
    [adoptedPets, roster],
  );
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
          const item = groundItemRef.current;
          const chasing = Boolean(item && focusedRef.current === session.petId);
          const pose = !chasing && !Number.isFinite(entry.wander.nextAt)
            ? resumeWander(entry.wander, entry.wander.x, entry.wander.y)
            : entry.wander;
          const hesitateUntil = hesitateUntilRef.current[session.petId] ?? 0;
          if (!chasing && stamp < hesitateUntil) {
            const paused = { ...pose, state: "sit" as const, targetX: pose.x, targetY: pose.y };
            if (paused.state !== entry.wander.state) {
              changed = true;
              next[session.petId] = { wander: paused, mind: syncMind(entry.mind, paused) };
            }
            return;
          }
          if (chasing && item && stamp < (chaseReadyAtRef.current[session.petId] ?? 0)) {
            const paused = { ...pose, state: "sit" as const, targetX: pose.x, targetY: pose.y };
            changed = true;
            next[session.petId] = { wander: paused, mind: syncMind(entry.mind, paused) };
            return;
          }
          let moved = chasing && item
            ? stepChase(pose, item.x, item.y, dt, personalityChaseSpeed(pet, session))
            : stepWander(decideWander(pose, pet, stamp), dt, personalityWalkSpeed(pet, session));
          if (!chasing && !item && moved.state !== "happy") {
            const kind = personalityOf(pet);
            const pointer = pointerRef.current;
            const yard = yardRef.current;
            if ((kind === "cuddly" || kind === "gentle") && pointer && yard && activeToolRef.current === "pet") {
              const rect = yard.getBoundingClientRect();
              const cursorX = ((pointer.x - rect.left) / rect.width) * 100;
              const cursorY = ((rect.bottom - pointer.y) / rect.height) * 100;
              const dist = Math.hypot(cursorX - moved.x, cursorY - moved.y);
              if (dist >= 10 && dist < 24) {
                moved = stepChase({ ...moved, state: "walk" }, cursorX, Math.max(6, Math.min(22, cursorY)), dt, personalityWalkSpeed(pet, session) * 0.7);
              }
            }
          }
          if (chasing && item && !catchingRef.current && reachedBall(moved, item.x, item.y)) {
            catchingRef.current = true;
            queueMicrotask(() => catchItem(session.petId, item));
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
    if (activeTool === "none") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") exitTool();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeTool]);

  const name = focusedPet ? petName(focusedPet) : "";
  const active = Boolean(focusedPet && focusedSession && !focusedSession.graduated);

  function patchLive(petId: string, patch: (entry: LivePet) => LivePet) {
    setLive((current) => {
      const entry = current[petId];
      if (!entry) return current;
      return { ...current, [petId]: patch(entry) };
    });
  }

  function petTarget(petId: string) {
    const pet = roster.find((item) => item.id === petId);
    const session = sessionForPet(adoptedRef.current, petId);
    const entry = liveRef.current[petId];
    if (!pet) {
      setPreviewHappyId(petId);
      window.setTimeout(() => setPreviewHappyId((current) => (current === petId ? null : current)), 900);
      return;
    }
    if (!session || !entry || session.graduated) return;
    if (focusedRef.current !== petId) onFocusPet(petId);
    const result = applyInteraction(entry.mind, "pet");
    patchLive(petId, (current) => ({
      mind: { ...result.mind, state: "happy" },
      wander: {
        ...current.wander,
        state: "happy",
        nextAt: Date.now() + 1400,
        targetX: current.wander.x,
        targetY: current.wander.y,
      },
    }));
    if (!result.accepted) return;
    recordTraitInteraction(pet.traits);
    onSession({
      ...session,
      pets: session.pets + 1,
      trust: Math.min(100, session.trust + 3),
      energy: Math.min(100, session.energy + 4),
      habits: [...session.habits, { hour: new Date().getHours(), kind: "pet" as const, at: Date.now() }].slice(-40),
      memories: [...session.memories, t("memoryPet", { name: petName(pet) })].slice(-16),
    });
  }

  function handlePetClick(petId: string) {
    if (activeToolRef.current !== "none") return;
    if (focusedPetId !== petId) {
      onFocusPet(petId);
      setFast(false);
      return;
    }
    petTarget(petId);
  }

  function petIdAt(clientX: number, clientY: number): string | null {
    const nodes = document.querySelectorAll<HTMLElement>("[data-testid^='yard-pet-'], [data-testid^='preview-pet-']");
    let bestId: string | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    nodes.forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) return;
      const testId = node.getAttribute("data-testid") ?? "";
      const id = testId.startsWith("yard-pet-")
        ? testId.slice("yard-pet-".length)
        : testId.startsWith("preview-pet-")
          ? testId.slice("preview-pet-".length)
          : "";
      if (!id) return;
      const dist = Math.hypot(clientX - (rect.left + rect.width / 2), clientY - (rect.top + rect.height / 2));
      if (dist < bestDist) {
        bestDist = dist;
        bestId = id;
      }
    });
    return bestId;
  }

  function reactToHand(clientX: number, clientY: number) {
    adoptedRef.current.forEach((session) => {
      const pet = roster.find((item) => item.id === session.petId);
      const entry = liveRef.current[session.petId];
      if (!pet || !entry || session.graduated) return;
      const node = document.querySelector<HTMLElement>(`[data-testid='yard-pet-${pet.id}']`);
      const box = node?.getBoundingClientRect();
      const near = Boolean(
        box &&
        clientX >= box.left - 42 &&
        clientX <= box.right + 42 &&
        clientY >= box.top - 42 &&
        clientY <= box.bottom + 42,
      );
      if (!near) return;
      const kind = personalityOf(pet);
      if (kind === "cuddly" || kind === "gentle") {
        patchLive(pet.id, (current) => ({
          mind: { ...current.mind, state: "happy" },
          wander: { ...current.wander, state: "happy", nextAt: Date.now() + 1400 },
        }));
      }
      if (kind === "shy" && !shyWarmedUp(session)) {
        hesitateUntilRef.current[pet.id] = Date.now() + 700;
        patchLive(pet.id, (current) => ({
          mind: { ...current.mind, state: "sit" },
          wander: {
            ...current.wander,
            state: "sit",
            targetX: current.wander.x,
            targetY: current.wander.y,
            nextAt: Date.now() + 700,
          },
        }));
      }
    });
  }

  function strokeAt(clientX: number, clientY: number) {
    reactToHand(clientX, clientY);
    const petId = petIdAt(clientX, clientY);
    if (!petId) {
      setStroking(false);
      return;
    }
    setStroking(true);
    if (strokeTimerRef.current) window.clearTimeout(strokeTimerRef.current);
    strokeTimerRef.current = window.setTimeout(() => setStroking(false), 420);
    const now = Date.now();
    if (now - (lastPetAtRef.current[petId] ?? 0) < 650) {
      patchLive(petId, (entry) => ({
        mind: { ...entry.mind, state: "happy" },
        wander: { ...entry.wander, state: "happy", nextAt: now + 900 },
      }));
      setPreviewHappyId(petId);
      return;
    }
    lastPetAtRef.current[petId] = now;
    petTarget(petId);
  }

  function chaserId(): string | null {
    if (focusedPetId && adoptedPets.some((session) => session.petId === focusedPetId)) return focusedPetId;
    if (adoptedPets[0]) return adoptedPets[0].petId;
    return previewPets[0]?.id ?? null;
  }

  function exitTool() {
    setActiveTool("none");
    setHeldCursor(null);
    setGroundItem(null);
    setItemBounce(false);
    setStroking(false);
    catchingRef.current = false;
  }

  function toggleTool(tool: YardTool) {
    if (activeTool === tool) {
      exitTool();
      return;
    }
    const nextChaser = chaserId();
    if (nextChaser && adoptedPets.some((session) => session.petId === nextChaser)) {
      onFocusPet(nextChaser);
    }
    setGroundItem(null);
    setItemBounce(false);
    setStroking(false);
    catchingRef.current = false;
    setActiveTool(tool);
    if (pointerRef.current) setHeldCursor(pointerRef.current);
  }

  function placeItem(clientX: number, clientY: number) {
    const yard = yardRef.current;
    const tool = activeToolRef.current;
    if (!yard || (tool !== "feed" && tool !== "ball")) return;
    const rect = yard.getBoundingClientRect();
    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((rect.bottom - clientY) / rect.height) * 100;
    const spot = clampBallSpot(rawX, rawY);
    const item: GroundItem = { kind: tool === "feed" ? "can" : "ball", ...spot };
    catchingRef.current = false;
    setGroundItem(item);
    setHeldCursor(null);
    setItemBounce(true);
    window.setTimeout(() => setItemBounce(false), 420);
    const petId = focusedRef.current ?? chaserId();
    if (petId && liveRef.current[petId]) {
      const pet = roster.find((item) => item.id === petId);
      const session = sessionForPet(adoptedRef.current, petId);
      const hesitate = pet ? shyHesitateMs(pet, session) : 0;
      chaseReadyAtRef.current[petId] = Date.now() + hesitate;
      patchLive(petId, (entry) => {
        const wander = {
          ...entry.wander,
          state: (hesitate ? "sit" : "walk") as "sit" | "walk",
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

  function catchItem(petId: string, item: GroundItem) {
    if (!groundItemRef.current) return;
    groundItemRef.current = null;
    setGroundItem(null);
    setSparkle(item);
    window.setTimeout(() => setSparkle(null), 800);
    if ((activeToolRef.current === "feed" || activeToolRef.current === "ball") && pointerRef.current) {
      setHeldCursor(pointerRef.current);
    }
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
    setPreviewHappyId(petId);
    window.setTimeout(() => setPreviewHappyId((current) => (current === petId ? null : current)), 1100);
    const session = sessionForPet(adoptedRef.current, petId);
    const caughtPet = roster.find((itemPet) => itemPet.id === petId);
    if (caughtPet) recordTraitInteraction(caughtPet.traits);
    if (session && !session.graduated) {
      if (item.kind === "can") {
        onSession({
          ...session,
          feeds: session.feeds + 1,
          trust: Math.min(100, session.trust + 4),
          hunger: Math.max(0, session.hunger - 22),
          habits: [...session.habits, { hour: new Date().getHours(), kind: "feed" as const, at: Date.now() }].slice(-40),
        });
      } else {
        onSession({
          ...session,
          plays: session.plays + 1,
          trust: Math.min(100, session.trust + 2),
          energy: Math.max(8, session.energy - 2),
        });
      }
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

  function summonDesktopPet(pet: ShelterPet, resetCooldown: boolean) {
    if (resetCooldown) saveDesktopCooldown(pet.id);
    const swapping = Boolean(desktopPetId && desktopPetId !== pet.id);
    if (desktopBridge()) {
      onDesktopPet(pet.id);
      setToast(swapping ? t("desktopSwapped", { name: petName(pet) }) : t("desktopAssigned", { name: petName(pet) }));
      setDesktopPickerOpen(false);
      setInstallPetName(null);
      return;
    }
    const name = petName(pet);
    summonAndWatchFocus(
      pet.id,
      name,
      pet.breedId,
      () => {
        setDesktopPickerOpen(true);
        setInstallPetName(name);
      },
      () => {
        onDesktopPet(pet.id);
        setInstallPetName(null);
        setDesktopPickerOpen(false);
      },
    );
  }

  return (
    <div className="courtyard-app">
      <header className="yard-top">
        <div>
          <p className="yard-kicker">{t("courtyardKicker")}</p>
          <h1>{t("brandSub")}</h1>
          <p className="yard-lead">
            {active
              ? t("yourCompanion", { name })
              : t("courtyardLead")}
          </p>
        </div>
        <button className="primary adopt-cta" data-testid="btn-adopt-open" onClick={() => setShowAdopt(true)}>
          {t("adoptCta")}
        </button>
      </header>

      <div
        className={`yard ${activeTool !== "none" ? "acting" : ""}`}
        data-testid="courtyard"
        ref={yardRef}
        onPointerMove={(event) => {
          pointerRef.current = { x: event.clientX, y: event.clientY };
          if (activeTool === "none") return;
          if ((activeTool === "feed" || activeTool === "ball") && groundItem) return;
          setHeldCursor({ x: event.clientX, y: event.clientY });
          if (activeTool === "pet") strokeAt(event.clientX, event.clientY);
        }}
        onPointerLeave={() => {
          setHeldCursor(null);
          setStroking(false);
        }}
        onPointerDown={(event) => {
          if (activeTool === "none" || event.button !== 0) return;
          if ((event.target as HTMLElement).closest(".theme-switcher, .yard-desktop-actions")) return;
          event.preventDefault();
          if (activeTool === "pet") {
            strokeAt(event.clientX, event.clientY);
            return;
          }
          placeItem(event.clientX, event.clientY);
        }}
      >
        <CourtyardScene
          pets={previewPets}
          style={theme}
          ball={groundItem}
          chaserId={!adoptedPets.length ? previewPets[0]?.id ?? null : null}
          happyId={previewHappyId}
          onCatch={() => {
            if (groundItemRef.current) catchItem(previewPets[0]?.id ?? "", groundItemRef.current);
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
              personality={personalityOf(pet)}
              dragEnabled={activeTool === "none"}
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
        {groundItem?.kind === "ball" && <GroundBall x={groundItem.x} y={groundItem.y} bouncing={itemBounce} />}
        {groundItem?.kind === "can" && <GroundCan x={groundItem.x} y={groundItem.y} bouncing={itemBounce} />}
        {sparkle && <CatchSparkle x={sparkle.x} y={sparkle.y} />}
        {toast && <p className="yard-toast" data-testid="desktop-toast">{toast}</p>}
        <div className="yard-desktop-actions">
          {desktopPetId && active && focusedPet && (
            <button
              type="button"
              className="yard-desktop-return"
              data-testid="btn-return-desktop"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                returnDesktopPet();
              }}
            >
              {t("returnToYard")}
            </button>
          )}
          <div className="yard-companion-btns">
            <button
              ref={webPetButtonRef}
              type="button"
              className="yard-desktop-btn yard-web-pet-btn"
              data-testid="btn-web-pet"
              aria-expanded={webPetMenuOpen}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                const rect = webPetButtonRef.current?.getBoundingClientRect();
                if (rect) {
                  setWebPetMenuAnchor({
                    right: Math.max(12, window.innerWidth - rect.right),
                    bottom: Math.max(12, window.innerHeight - rect.top + 10),
                  });
                }
                setWebPetMenuOpen((open) => !open);
              }}
            >
              <svg className="yard-desktop-icon" viewBox="0 0 24 24" aria-hidden="true">
                <ellipse cx="12" cy="15.2" rx="4.1" ry="3.3" fill="currentColor" />
                <circle cx="7.2" cy="10.2" r="1.7" fill="currentColor" />
                <circle cx="10.4" cy="7.6" r="1.7" fill="currentColor" />
                <circle cx="13.6" cy="7.6" r="1.7" fill="currentColor" />
                <circle cx="16.8" cy="10.2" r="1.7" fill="currentColor" />
                <path d="M18.6 4.2l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5z" fill="currentColor" />
              </svg>
              {t("webPetButton")}
            </button>
            {active && focusedPet && (
              <button
                type="button"
                className="yard-desktop-btn"
                data-testid="btn-desktop-pet"
                onPointerDown={(event) => event.stopPropagation()}
                onClick={(event) => {
                  event.stopPropagation();
                  setWebPetMenuOpen(false);
                  setDesktopPickerOpen(true);
                }}
              >
                <svg className="yard-desktop-icon" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 20h8M12 16v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
                {desktopPetId === focusedPet.id ? t("onDesktop") : t("sendToDesktop")}
              </button>
            )}
          </div>
        </div>
      </div>
      {activeTool === "pet" && heldCursor && <HeldHand x={heldCursor.x} y={heldCursor.y} stroking={stroking} />}
      {activeTool === "feed" && heldCursor && !groundItem && <HeldCan x={heldCursor.x} y={heldCursor.y} />}
      {activeTool === "ball" && heldCursor && !groundItem && <HeldBall x={heldCursor.x} y={heldCursor.y} />}

      <footer className="yard-hud">
        {adoptedPets.length > 0 && (
          <div className="pet-chips" data-testid="pet-chips">
            <span className="chip-label-inline">{t("yardPets", { n: adoptedPets.length, max: MAX_COURTYARD_PETS })}</span>
            {adoptedPets.map((session) => {
              const pet = roster.find((item) => item.id === session.petId);
              if (!pet) return null;
              return (
                <span
                  key={pet.id}
                  className={`chip pet-chip ${focusedPetId === pet.id ? "picked" : ""}`}
                >
                  <button
                    type="button"
                    className="chip-select"
                    data-testid={`chip-${pet.id}`}
                    onClick={() => {
                      onFocusPet(pet.id);
                      setFast(false);
                    }}
                  >
                    {petName(pet)}
                  </button>
                  <button
                    type="button"
                    className="chip-remove"
                    data-testid={`chip-remove-${pet.id}`}
                    aria-label={t("removePet", { name: petName(pet) })}
                    onClick={() => onReleasePet(pet.id)}
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        )}
        {active && focusedSession && focusedPet ? (
          <>
            <div className="controls">
              <button
                className={activeTool === "pet" ? "primary throw-active" : "ghost"}
                data-testid="btn-pet"
                aria-pressed={activeTool === "pet"}
                onClick={() => toggleTool("pet")}
              >
                {activeTool === "pet" ? t("stopPetting") : t("petPat")}
              </button>
              <button
                className={activeTool === "feed" ? "primary throw-active" : "ghost"}
                data-testid="btn-feed"
                aria-pressed={activeTool === "feed"}
                onClick={() => toggleTool("feed")}
              >
                {activeTool === "feed" ? t("stopFeeding") : t("feed")}
              </button>
              <button
                className={activeTool === "ball" ? "primary throw-active" : "ghost"}
                data-testid="btn-throw-ball"
                aria-pressed={activeTool === "ball"}
                onClick={() => toggleTool("ball")}
              >
                {activeTool === "ball" ? t("stopThrowing") : t("throwBall")}
              </button>
            </div>
            <p className="meta">{t("desktopLimit")}</p>
          </>
        ) : (
          <div className="controls">
            <button
              className={activeTool === "pet" ? "primary throw-active" : "ghost"}
              data-testid="btn-pet"
              aria-pressed={activeTool === "pet"}
              onClick={() => toggleTool("pet")}
            >
              {activeTool === "pet" ? t("stopPetting") : t("petPat")}
            </button>
            <button
              className={activeTool === "feed" ? "primary throw-active" : "ghost"}
              data-testid="btn-feed"
              aria-pressed={activeTool === "feed"}
              onClick={() => toggleTool("feed")}
            >
              {activeTool === "feed" ? t("stopFeeding") : t("feed")}
            </button>
            <button
              className={activeTool === "ball" ? "primary throw-active" : "ghost"}
              data-testid="btn-throw-ball"
              aria-pressed={activeTool === "ball"}
              onClick={() => toggleTool("ball")}
            >
              {activeTool === "ball" ? t("stopThrowing") : t("throwBall")}
            </button>
          </div>
        )}
      </footer>

      {webPetMenuOpen && (
        <WebPetMenu
          pets={webPetChoices}
          defaultPetId={defaultWebPetId}
          selectedPetId={webPetId}
          hidden={webPetHidden}
          anchor={webPetMenuAnchor}
          onSelect={onWebPetChange}
          onHidden={onWebPetHidden}
          onClose={() => setWebPetMenuOpen(false)}
        />
      )}
      {desktopPickerOpen && (
        <DesktopSummonModal
          pets={summonPets}
          focusedPetId={focusedPetId}
          installPetName={installPetName}
          onSummon={(pet) => summonDesktopPet(pet, true)}
          onWake={(pet) => summonDesktopPet(pet, false)}
          onClose={() => {
            setDesktopPickerOpen(false);
            setInstallPetName(null);
          }}
        />
      )}
      {showAdopt && (
        <AdoptPopup
          roster={roster}
          saved={prefs}
          adoptedIds={adoptedIds}
          courtyardFull={adoptedPets.filter((session) => !session.graduated).length >= MAX_COURTYARD_PETS}
          onSave={onSavePrefs}
          onAdopt={(next) => {
            onFoster(next);
          }}
          onClose={() => setShowAdopt(false)}
        />
      )}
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
