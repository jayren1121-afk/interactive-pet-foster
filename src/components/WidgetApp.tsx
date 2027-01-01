import { useEffect, useMemo, useRef, useState } from "react";
import { breedById } from "../data/breeds";
import { breedSpriteSize } from "../data/breedScale";
import { petName } from "../data/display";
import { SEED_ROSTER } from "../data/roster";
import { htmlLang, t, type StringKey } from "../i18n";
import { applyInteraction, initialMind, type BehaviorMind } from "../pet/behavior";
import { personalityOf, shyWarmedUp } from "../pet/personality";
import { desktopRoamBox, desktopRoamSpeed, pickRoamTarget, stepToward } from "../pet/roam";
import { nextWanderDelay, pickWanderAction } from "../pet/wander";
import {
  addDesktopClockInteraction,
  applySimulateDay5Clock,
  desktopClockAtMilestone,
  ensureLocalDesktopClock,
  extendDesktopClock,
  markDesktopClockPendingReset,
  persistDesktopClock,
  syncDesktopClock,
  type DesktopFosterClock,
} from "../desktopClock";
import {
  desktopLeaveRemaining,
  loadCustomName,
  loadState,
  newSession,
  recordTraitInteraction,
  saveCustomName,
  saveState,
  sessionForPet,
  startDesktopLeaveCooldown,
} from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import PixelPet from "./PixelPet";
import { GroundCan } from "./CourtyardTools";
import { GroundBall } from "./ThrowBall";

interface SummonPayload {
  petId: string;
  name?: string;
  breedId?: string;
}

type DeskAction = "pet" | "feed" | "ball";

function readSummonFromQuery(): SummonPayload | null {
  const params = new URLSearchParams(window.location.search);
  const petId = params.get("pet");
  if (!petId) return null;
  return {
    petId,
    name: params.get("name") || "",
    breedId: params.get("breed") || "",
  };
}

function synthesizePet(summon: SummonPayload): ShelterPet {
  const breedId = summon.breedId || "dog_01_mixed_breed";
  let species: ShelterPet["species"] = breedId.startsWith("cat") ? "cat" : "dog";
  try {
    species = breedById(breedId).species;
  } catch {
    // Keep the prefix guess when the summon carries an unknown breed id.
  }
  return {
    id: summon.petId,
    name: summon.name || summon.petId,
    species,
    breedId,
    breedEn: breedId,
    ageMonths: 24,
    gender: "female",
    city: "",
    shelter: "",
    vaccinated: true,
    dewormed: true,
    sterilized: true,
    health: 1,
    fee: 0,
    photoAmt: 1,
    videoAmt: 0,
    daysWaiting: 1,
    mixed: false,
    storyEn: "",
    traits: { energy: 0.5, affection: 0.5, calm: 0.5, independence: 0.5, play: 0.5, shyness: 0.3 },
  };
}

function rosterPet(petId: string | null, customPets: ShelterPet[], summon: SummonPayload | null): ShelterPet | null {
  const roster = [...SEED_ROSTER, ...customPets];
  if (petId) {
    const found = roster.find((item) => item.id === petId);
    if (found) {
      return summon?.name ? { ...found, name: summon.name } : found;
    }
  }
  if (summon?.petId) return synthesizePet(summon);
  return roster[0] ?? null;
}

function displayName(pet: ShelterPet, customName: string | null): string {
  return customName || petName(pet);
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

export default function WidgetApp() {
  const querySummon = readSummonFromQuery();
  const [customPets, setCustomPets] = useState<ShelterPet[]>(() => loadState().customPets);
  const [summon, setSummon] = useState<SummonPayload | null>(() => {
    if (querySummon) return querySummon;
    const state = loadState();
    return state.desktopPetId ? { petId: state.desktopPetId } : null;
  });
  const [session, setSession] = useState<FosterSession | null>(() => {
    const state = loadState();
    const petId = querySummon?.petId ?? state.desktopPetId;
    return sessionForPet(state.adoptedPets, petId) ?? (petId ? newSession(petId) : null);
  });
  const [clock, setClock] = useState<DesktopFosterClock>(() => {
    const state = loadState();
    return ensureLocalDesktopClock(state.adoptedPets, desktopLeaveRemaining() > 0, true);
  });
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const [customName, setCustomName] = useState<string | null>(() => {
    const petId = querySummon?.petId ?? loadState().desktopPetId;
    return petId ? loadCustomName(petId) : null;
  });
  const [namingOpen, setNamingOpen] = useState(false);
  const [pointerBusy, setPointerBusy] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [actionOpen, setActionOpen] = useState(false);
  const [bubble, setBubble] = useState<string | null>(null);
  const [day5Open, setDay5Open] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [roamPreset, setRoamPreset] = useState("full");
  const [prop, setProp] = useState<"ball" | "can" | null>(null);
  const [helperCarry, setHelperCarry] = useState<"file" | "parcel" | null>(null);
  const [helperConfirm, setHelperConfirm] = useState(false);
  const [helperHop, setHelperHop] = useState(false);
  const [fileDragOver, setFileDragOver] = useState(false);
  const [parcelReady, setParcelReady] = useState(false);
  const drag = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
    ready: boolean;
  } | null>(null);
  const mindRef = useRef(mind);
  const nextAtRef = useRef(Date.now() + 600 + Math.random() * 1400);
  const roamTargetRef = useRef<{ x: number; y: number } | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const chaseBusyRef = useRef(false);
  const motionBusyRef = useRef(false);
  const leavingRef = useRef(false);
  const petClickRef = useRef<() => void>(() => undefined);
  const sessionRef = useRef(session);
  const clockRef = useRef(clock);
  mindRef.current = mind;
  sessionRef.current = session;
  clockRef.current = clock;
  leavingRef.current = leaving;

  const pet = rosterPet(summon?.petId ?? null, customPets, summon);
  const shownName = pet ? displayName(pet, customName) : "";

  useEffect(() => {
    document.documentElement.classList.add("desktop-pet");
    document.body.classList.add("desktop-pet");
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.documentElement.lang = htmlLang();
    document.title = t("brandSub");
  }, []);

  useEffect(() => {
    if (!window.desktopPet?.setIgnoreMouse) return;
    const interactive = (target: EventTarget | null) => {
      const node = target instanceof Element ? target : null;
      return Boolean(node?.closest(".desktop-speech, .desktop-action-box, .desktop-pet-hit"));
    };
    const onMove = (event: PointerEvent) => {
      window.desktopPet?.setIgnoreMouse(!interactive(event.target));
    };
    const onLeave = () => window.desktopPet?.setIgnoreMouse(true);
    window.desktopPet.setIgnoreMouse(true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  useEffect(() => {
    if (!pet) return;
    const stored = loadCustomName(pet.id);
    setCustomName(stored);
    const live = session ?? sessionForPet(loadState().adoptedPets, pet.id) ?? newSession(pet.id);
    if (!session) persistSession(live);
    const readyClock = applySimulateDay5Clock(clockRef.current);
    if (readyClock.day !== clockRef.current.day) {
      setClock(readyClock);
      void persistDesktopClock(readyClock);
    }
    if (desktopClockAtMilestone(readyClock)) setDay5Open(true);
    window.desktopPet?.setPetPersonality?.({
      personality: personalityOf(pet),
      warmed: shyWarmedUp(live),
    });
    void window.desktopPet?.getDesktopSettings?.().then((settings) => {
      if (settings?.roamPreset) setRoamPreset(settings.roamPreset);
    });
  }, [pet?.id]);

  useEffect(() => {
    if (namingOpen) nameInputRef.current?.focus();
  }, [namingOpen]);

  useEffect(() => {
    const busy = Boolean(actionOpen || namingOpen || day5Open || leaving || bubble || pointerBusy || helperConfirm);
    window.desktopPet?.setPetBusy?.(busy);
  }, [actionOpen, namingOpen, day5Open, leaving, bubble, pointerBusy, helperConfirm]);

  useEffect(() => {
    if (helperConfirm || fileDragOver) window.desktopPet?.setIgnoreMouse?.(false);
  }, [helperConfirm, fileDragOver]);

  useEffect(() => {
    const stopSummon = window.desktopPet?.onDesktopPet?.((payload) => {
      if (!payload?.petId) return;
      setSummon(payload);
      const latest = loadState();
      setCustomPets(latest.customPets);
      const nextSession = sessionForPet(latest.adoptedPets, payload.petId) ?? newSession(payload.petId);
      setSession(nextSession);
      saveState({
        ...latest,
        desktopPetId: payload.petId,
        adoptedPets: latest.adoptedPets.some((item) => item.petId === nextSession.petId)
          ? latest.adoptedPets
          : [...latest.adoptedPets, nextSession],
      });
      const nextClock = applySimulateDay5Clock(clockRef.current);
      setClock(nextClock);
      void persistDesktopClock(nextClock);
      setMind(initialMind());
      setCustomName(loadCustomName(payload.petId));
      setNamingOpen(false);
      setActionOpen(false);
      setBubble(null);
      setDay5Open(desktopClockAtMilestone(nextClock));
      roamTargetRef.current = null;
      nextAtRef.current = Date.now() + nextWanderDelay();
    });
    const stopCommand = window.desktopPet?.onPetCommand?.((command) => {
      if (command === "rename") {
        setActionOpen(false);
        setNamingOpen(true);
        setNameDraft(customName ?? "");
        return;
      }
      if (command === "pet") interact("pet");
      if (command === "feed" || command === "ball") startPlacement(command);
    });
    const stopHidden = window.desktopPet?.onDesktopHidden?.(() => {
      if (!leavingRef.current && desktopClockAtMilestone(clockRef.current)) declineDay5();
    });
    const stopSettings = window.desktopPet?.onDesktopSettings?.((settings) => {
      if (settings?.roamPreset) setRoamPreset(settings.roamPreset);
    });
    const stopMotion = window.desktopPet?.onDesktopMotion?.((payload) => {
      motionBusyRef.current = Boolean(payload?.active);
      if (!payload?.active) {
        if (payload?.heart) speak(t("deskCursorHeart"));
        if (payload?.state) setMind((current) => ({ ...current, state: payload.state === "walk" ? "sit" : payload.state ?? "sit" }));
        nextAtRef.current = Date.now() + nextWanderDelay(pet ?? undefined);
        return;
      }
      setMind((current) => ({
        ...current,
        state: payload.state === "happy" ? "happy" : payload.state === "sit" ? "sit" : "walk",
        facing: payload.facing === -1 ? -1 : 1,
      }));
    });
    const stopHover = window.desktopPet?.onDesktopFileHover?.((over) => {
      setFileDragOver(Boolean(over));
    });
    const stopClick = window.desktopPet?.onDesktopPetClick?.(() => {
      petClickRef.current();
    });
    const stopHelper = window.desktopPet?.onDesktopHelper?.((payload) => {
      const phase = payload?.phase;
      if (phase === "confirm-trash") {
        setHelperConfirm(true);
        setFileDragOver(false);
        setActionOpen(false);
        setBubble(null);
        window.desktopPet?.setIgnoreMouse?.(false);
        return;
      }
      if (phase === "carry-file" || phase === "toss-file") {
        setHelperConfirm(false);
        setHelperCarry("file");
        setParcelReady(false);
        setMind((current) => ({ ...current, state: "walk" }));
        speak(payload.count && payload.count > 1 ? t("deskTrashCarryMany", { n: payload.count }) : t("deskTrashCarry"));
        return;
      }
      if (phase === "trash-done") {
        setHelperCarry(null);
        setMind((current) => ({ ...current, state: "happy" }));
        speak(t("deskTrashDone"));
        window.setTimeout(() => setBubble(null), 2200);
        return;
      }
      if (phase === "trash-fail") {
        setHelperCarry(null);
        speak(t("deskTrashFail"));
        window.setTimeout(() => setBubble(null), 2600);
        return;
      }
      if (phase === "trash-cancel") {
        setHelperConfirm(false);
        setHelperCarry(null);
        speak(t("deskTrashNope"));
        window.setTimeout(() => setBubble(null), 1800);
        return;
      }
      if (phase === "recycle-run") {
        setHelperCarry(null);
        setMind((current) => ({ ...current, state: "walk" }));
        return;
      }
      if (phase === "recycle-happy") {
        setMind((current) => ({ ...current, state: "happy" }));
        setHelperHop(true);
        speak(t("deskRecycleHappy"));
        window.setTimeout(() => setHelperHop(false), 500);
        window.setTimeout(() => setBubble(null), 2200);
        return;
      }
      if (phase === "carry-parcel") {
        setHelperCarry("parcel");
        setParcelReady(false);
        setMind((current) => ({ ...current, state: "walk" }));
        speak(t("deskDownload"));
        return;
      }
      if (phase === "parcel-ready") {
        setHelperCarry("parcel");
        setParcelReady(true);
        setMind((current) => ({ ...current, state: "happy" }));
        speak(t("deskParcelHint"));
        window.setTimeout(() => setBubble(null), 4000);
        return;
      }
      if (phase === "idle") {
        setHelperCarry(null);
        setParcelReady(false);
        setHelperConfirm(false);
        setHelperHop(false);
        setBubble(null);
      }
    });
    const stopChase = window.desktopPet?.onDesktopChase?.((payload) => {
      if (payload.phase === "placing" || payload.phase === "waiting") {
        chaseBusyRef.current = true;
        roamTargetRef.current = null;
        setActionOpen(false);
        setNamingOpen(false);
        setProp(null);
        setMind((current) => ({
          ...current,
          state: payload.phase === "waiting" ? "sit" : current.state,
        }));
        return;
      }
      if (payload.phase === "running") {
        chaseBusyRef.current = true;
        setMind((current) => ({
          ...current,
          state: "walk",
          facing: payload.facing === -1 ? -1 : 1,
        }));
        return;
      }
      chaseBusyRef.current = false;
      roamTargetRef.current = null;
      nextAtRef.current = Date.now() + nextWanderDelay(pet ?? undefined);
      if (payload.phase === "arrived") {
        celebrateChase(payload.mode === "treat" ? "feed" : "ball");
      }
    });
    return () => {
      stopSummon?.();
      stopCommand?.();
      stopChase?.();
      stopHidden?.();
      stopSettings?.();
      stopMotion?.();
      stopHelper?.();
      stopHover?.();
      stopClick?.();
    };
  }, [session, pet, customName]);

  useEffect(() => {
    if (!pet) return;
    let frame = 0;
    let last = performance.now();
    let moving = false;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const stamp = Date.now();
      if (!drag.current && !chaseBusyRef.current && !motionBusyRef.current && !roamTargetRef.current && stamp >= nextAtRef.current) {
        const action = pickWanderAction(pet);
        if (action === "walk") {
          roamTargetRef.current = { x: Number.NaN, y: Number.NaN };
          setMind((current) => ({ ...current, state: "walk" }));
        } else {
          nextAtRef.current = stamp + nextWanderDelay(pet);
          setMind((current) => ({ ...current, state: action }));
        }
      }
      if (!drag.current && !chaseBusyRef.current && !motionBusyRef.current && !moving && roamTargetRef.current && window.desktopPet) {
        moving = true;
        Promise.all([
          window.desktopPet.getPetWindowBounds(),
          window.desktopPet.getRoamLimits?.() ?? window.desktopPet.getScreenWorkArea().then((work) => desktopRoamBox(work)),
        ]).then(([bounds, roam]) => {
          const box = "minX" in roam ? roam : desktopRoamBox(roam, bounds.width, bounds.height);
          if (!Number.isFinite(roamTargetRef.current?.x) || !Number.isFinite(roamTargetRef.current?.y)) {
            roamTargetRef.current = pickRoamTarget(bounds.x, bounds.y, box);
          }
          const target = roamTargetRef.current;
          if (!target) return null;
          const speed = desktopRoamSpeed(personalityOf(pet), shyWarmedUp(sessionRef.current));
          const stepped = stepToward(bounds.x, bounds.y, target.x, target.y, speed * dt, box);
          return window.desktopPet?.movePetWindow(stepped.x, stepped.y, stepped.facing).then((result) => ({
            result,
            stepped,
          }));
        }).then((payload) => {
          const moved = payload?.result;
          if (!moved) return;
          setMind((m) => ({ ...m, state: "walk", facing: moved.facing }));
          if (payload.stepped.arrived) {
            roamTargetRef.current = null;
            nextAtRef.current = Date.now() + nextWanderDelay(pet);
            setMind((m) => ({ ...m, state: "sit" }));
          }
        }).catch(() => undefined).finally(() => {
          moving = false;
        });
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [pet]);

  function persistSession(next: FosterSession) {
    const latest = loadState();
    setSession(next);
    saveState({
      ...latest,
      desktopPetId: next.petId,
      adoptedPets: latest.adoptedPets.some((item) => item.petId === next.petId)
        ? latest.adoptedPets.map((item) => (item.petId === next.petId ? next : item))
        : [...latest.adoptedPets, next],
    });
  }

  function speak(line: string) {
    setBubble(withName(shownName || petName(pet!), line));
  }

  function startPlacement(kind: "feed" | "ball") {
    if (!pet) return;
    setActionOpen(false);
    setNamingOpen(false);
    if (!window.desktopPet?.startDesktopTargetPlacement) {
      interact(kind);
      return;
    }
    chaseBusyRef.current = true;
    window.desktopPet.startDesktopTargetPlacement(kind === "feed" ? "treat" : "ball", {
      personality: personalityOf(pet),
      warmed: shyWarmedUp(session),
    });
  }

  function celebrateChase(kind: "feed" | "ball") {
    if (!pet) return;
    const result = applyInteraction(mindRef.current, kind === "ball" ? "play" : kind);
    setMind({ ...result.mind, state: "happy" });
    nextAtRef.current = Date.now() + 1800;
    const live = session ?? newSession(pet.id);
    const next: FosterSession = {
      ...live,
      feeds: live.feeds + (kind === "feed" ? 1 : 0),
      plays: live.plays + (kind === "ball" ? 1 : 0),
      trust: Math.min(100, live.trust + (kind === "feed" ? 4 : 2)),
      hunger: kind === "feed" ? Math.max(0, live.hunger - 22) : live.hunger,
    };
    persistSession(next);
    const nextClock = addDesktopClockInteraction(clockRef.current, kind === "feed" ? "treat" : "ball");
    setClock(nextClock);
    void persistDesktopClock(nextClock);
    recordTraitInteraction(pet.traits);
    speak(t(kind === "feed" ? "deskChaseTreat" : "deskChaseBall"));
    if (desktopClockAtMilestone(nextClock)) setDay5Open(true);
  }

  function interact(kind: DeskAction) {
    if (!pet) return;
    setActionOpen(false);
    setNamingOpen(false);
    const result = applyInteraction(mind, kind === "ball" ? "play" : kind);
    setMind({ ...result.mind, state: "happy" });
    nextAtRef.current = Date.now() + 1800;
    setProp(kind === "ball" ? "ball" : kind === "feed" ? "can" : null);
    window.setTimeout(() => setProp(null), 900);
    const live = session ?? newSession(pet.id);
    const next: FosterSession = {
      ...live,
      pets: live.pets + (kind === "pet" ? 1 : 0),
      feeds: live.feeds + (kind === "feed" ? 1 : 0),
      plays: live.plays + (kind === "ball" ? 1 : 0),
      trust: Math.min(100, live.trust + (kind === "pet" ? 3 : kind === "feed" ? 4 : 2)),
      hunger: kind === "feed" ? Math.max(0, live.hunger - 22) : live.hunger,
    };
    persistSession(next);
    const nextClock = addDesktopClockInteraction(clockRef.current, kind);
    setClock(nextClock);
    void persistDesktopClock(nextClock);
    recordTraitInteraction(pet.traits);
    speak(t(joyKey(pet, next, kind)));
    if (desktopClockAtMilestone(nextClock)) setDay5Open(true);
  }

  function confirmName() {
    if (!pet) return;
    const saved = saveCustomName(pet.id, nameDraft);
    if (!saved) return;
    setCustomName(saved);
    setNamingOpen(false);
    setActionOpen(false);
    setMind((current) => ({ ...current, state: "happy" }));
    setBubble(t("deskNameDone", { name: saved }));
    if (desktopClockAtMilestone(clockRef.current)) {
      window.setTimeout(() => {
        setBubble(null);
        setDay5Open(true);
      }, 1800);
    }
  }

  function onPetClick() {
    if (!pet) return;
    if (!customName) {
      setNamingOpen(true);
      setActionOpen(false);
      setDay5Open(false);
      setBubble(null);
      setNameDraft("");
      return;
    }
    if (desktopClockAtMilestone(clock) && !day5Open && !bubble) {
      setDay5Open(true);
      setActionOpen(false);
      return;
    }
    if (day5Open && desktopClockAtMilestone(clock)) {
      setActionOpen((open) => !open);
      return;
    }
    setActionOpen((open) => !open);
    setNamingOpen(false);
  }
  petClickRef.current = onPetClick;

  function giveCan() {
    if (!pet || !session) return;
    const nextClock = extendDesktopClock(clockRef.current);
    setClock(nextClock);
    void persistDesktopClock(nextClock);
    persistSession({
      ...session,
      cansGifted: session.cansGifted + 1,
      donated: true,
      hunger: 0,
      trust: Math.min(100, session.trust + 14),
      energy: Math.min(100, session.energy + 12),
    });
    setDay5Open(false);
    setActionOpen(false);
    setMind((current) => ({ ...current, state: "happy" }));
    speak(t("deskThankCan"));
  }

  function declineDay5() {
    if (!pet || leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    setDay5Open(false);
    setActionOpen(false);
    setNamingOpen(false);
    setMind((current) => ({ ...current, state: "sit" }));
    speak(t("deskDay5Goodbye"));
    const pending = markDesktopClockPendingReset(clockRef.current);
    setClock(pending);
    void persistDesktopClock(pending);
    startDesktopLeaveCooldown(pet.id);
    void window.desktopPet?.startLeaveCooldown?.(pet.id);
    const latest = loadState();
    saveState({ ...latest, desktopPetId: null });
    window.setTimeout(() => {
      window.desktopPet?.hidePet();
      setSummon(null);
      setLeaving(false);
    }, 2400);
  }

  function roamLabel(preset: string) {
    if (preset === "bottom") return t("roamBottom");
    if (preset === "left") return t("roamLeft");
    if (preset === "right") return t("roamRight");
    if (preset === "custom") return t("roamCustom");
    return t("roamFull");
  }

  function cycleRoamArea() {
    const order = ["full", "bottom", "left", "right"];
    const next = order[(Math.max(0, order.indexOf(roamPreset)) + 1) % order.length];
    setRoamPreset(next);
    void window.desktopPet?.setRoamPreset?.(next);
  }

  const day5Line = useMemo(() => {
    return withName(
      shownName,
      t("deskDay5Ask", { days: clock.maxDays, pets: clock.pets, balls: clock.plays }),
    );
  }, [clock, shownName]);

  useEffect(() => {
    const latest = loadState();
    void syncDesktopClock(latest.adoptedPets, desktopLeaveRemaining() > 0, true).then((next) => {
      setClock(next);
      if (desktopClockAtMilestone(next)) setDay5Open(true);
    });
  }, [pet?.id]);

  if (!pet) return null;

  const size = Math.min(132, Math.max(72, breedSpriteSize(pet.breedId, 108)));
  const showDay5 = Boolean(day5Open && desktopClockAtMilestone(clock) && customName);

  return (
    <div
      className="widget-root"
      data-testid="desktop-pet-root"
      data-desktop-day={clock.day}
      data-desktop-max-days={clock.maxDays}
      onDragEnter={(event) => {
        event.preventDefault();
        window.desktopPet?.setIgnoreMouse?.(false);
        setFileDragOver(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
        window.desktopPet?.setIgnoreMouse?.(false);
      }}
      onDragLeave={(event) => {
        if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        setFileDragOver(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setFileDragOver(false);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        window.desktopPet?.showPetMenu();
      }}
    >
      {(namingOpen || bubble || showDay5 || helperConfirm || fileDragOver) && (
        <div className="desktop-speech" data-testid="desktop-speech">
          {namingOpen ? (
            <>
              <p data-testid="desktop-name-ask">{t("deskNameAsk")}</p>
              <form
                className="desktop-name-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  confirmName();
                }}
              >
                <input
                  ref={nameInputRef}
                  data-testid="desktop-name-input"
                  value={nameDraft}
                  maxLength={12}
                  placeholder={t("deskNamePlaceholder")}
                  onChange={(event) => setNameDraft(event.target.value)}
                />
                <button className="primary" type="submit" data-testid="desktop-name-save">
                  {t("deskNameSave")}
                </button>
              </form>
            </>
          ) : helperConfirm ? (
            <>
              <p data-testid="desktop-trash-ask">{t("deskTrashAsk")}</p>
              <div className="desktop-trash-confirm">
                <button
                  className="primary"
                  type="button"
                  data-testid="desktop-trash-yes"
                  onClick={() => {
                    setHelperConfirm(false);
                    window.desktopPet?.answerTrashConfirm?.(true);
                  }}
                >
                  {t("deskTrashYes")}
                </button>
                <button
                  className="ghost"
                  type="button"
                  data-testid="desktop-trash-no"
                  onClick={() => {
                    setHelperConfirm(false);
                    window.desktopPet?.answerTrashConfirm?.(false);
                  }}
                >
                  {t("deskTrashNo")}
                </button>
              </div>
            </>
          ) : fileDragOver && !showDay5 ? (
            <p data-testid="desktop-drop-cue">{t("deskDropCue")}</p>
          ) : showDay5 ? (
            <>
              <p data-testid="desktop-day5-ask">{day5Line}</p>
              <div className="desktop-day5-actions">
                <button className="primary" type="button" data-testid="desktop-day5-can" onClick={giveCan}>
                  {t("deskDay5Can")}
                </button>
                <button className="ghost" type="button" data-testid="desktop-day5-decline" onClick={declineDay5}>
                  {t("deskDay5Decline")}
                </button>
                <button className="ghost" type="button" data-testid="desktop-day5-close" onClick={declineDay5}>
                  {t("deskDay5Close")}
                </button>
              </div>
            </>
          ) : (
            <p data-testid="desktop-happy-bubble">{bubble}</p>
          )}
        </div>
      )}

      {actionOpen && customName && (
        <div className="desktop-action-box" data-testid="desktop-action-box">
          <button type="button" data-testid="desktop-act-pet" onClick={() => interact("pet")}>{t("petPat")}</button>
          <button type="button" data-testid="desktop-act-feed" onClick={() => startPlacement("feed")}>{t("feed")}</button>
          <button type="button" data-testid="desktop-act-ball" onClick={() => startPlacement("ball")}>{t("throwBall")}</button>
          <button
            type="button"
            className="desktop-rename"
            data-testid="desktop-act-rename"
            onClick={() => {
              setActionOpen(false);
              setNamingOpen(true);
              setNameDraft(customName);
            }}
          >
            {t("deskRename")}
          </button>
          {window.desktopPet?.setRoamPreset && (
            <>
              <button
                type="button"
                className="desktop-rename"
                data-testid="desktop-act-roam"
                onClick={cycleRoamArea}
              >
                {t("deskRoamArea", { area: roamLabel(roamPreset) })}
              </button>
              <button
                type="button"
                className="desktop-rename"
                data-testid="desktop-act-roam-draw"
                onClick={() => window.desktopPet?.startRoamDraw?.()}
              >
                {t("deskRoamDraw")}
              </button>
            </>
          )}
        </div>
      )}

      <div
        className={`desktop-pet-hit${helperHop ? " hop" : ""}${fileDragOver ? " drop-ready" : ""}`}
        data-testid="desktop-pet-body"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
          drag.current = {
            startX: event.screenX,
            startY: event.screenY,
            originX: 0,
            originY: 0,
            moved: false,
            ready: false,
          };
          setPointerBusy(true);
          window.desktopPet?.getPetWindowBounds().then((bounds) => {
            if (!drag.current) return;
            drag.current.originX = bounds.x;
            drag.current.originY = bounds.y;
            drag.current.ready = true;
          });
        }}
        onPointerMove={(event) => {
          if (!drag.current?.ready) return;
          const dx = event.screenX - drag.current.startX;
          const dy = event.screenY - drag.current.startY;
          if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.current.moved = true;
          if (!drag.current.moved) return;
          window.desktopPet?.movePetWindow(
            Math.round(drag.current.originX + dx),
            Math.round(drag.current.originY + dy),
          );
        }}
        onPointerUp={() => {
          const current = drag.current;
          drag.current = null;
          setPointerBusy(false);
          roamTargetRef.current = null;
          nextAtRef.current = Date.now() + nextWanderDelay(pet);
          if (current?.moved) window.desktopPet?.clampPetWindow();
          if (current && !current.moved) onPetClick();
        }}
        onPointerCancel={() => {
          drag.current = null;
          setPointerBusy(false);
        }}
      >
        <span className="desktop-pet-shadow" />
        {fileDragOver && (
          <span className="desktop-drop-paws" data-testid="desktop-drop-paws" aria-hidden="true">
            <span />
            <span />
          </span>
        )}
        {prop === "ball" && <GroundBall x={62} y={18} bouncing />}
        {prop === "can" && <GroundCan x={62} y={18} bouncing />}
        <PixelPet
          breedId={pet.breedId}
          coat={pet.custom ? pet.coat : null}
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
        {helperCarry === "file" && (
          <span className="desktop-carry" data-testid="desktop-carry-file" aria-hidden="true">
            <span className="desktop-carry-file" />
          </span>
        )}
        {helperCarry === "parcel" && (
          <button
            type="button"
            className="desktop-carry parcel"
            data-testid="desktop-carry-parcel"
            aria-label={t("deskParcelHint")}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              if (parcelReady) window.desktopPet?.openDownloadParcel?.();
            }}
          >
            <span className="desktop-carry-parcel" />
          </button>
        )}
      </div>
    </div>
  );
}
