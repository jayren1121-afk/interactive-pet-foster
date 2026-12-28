import { useEffect, useMemo, useRef, useState } from "react";
import { t, extensionBadge, stateLabel } from "../i18n";
import { BREEDS, breedLabel } from "../data/breeds";
import { petBreed, petName } from "../data/display";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  markovWeights,
  tickMind,
  type BehaviorMind,
} from "../pet/behavior";
import { spriteUrl } from "../pet/sprites";
import { atMilestone, extendStay } from "../storage";
import type { FosterSession, ShelterPet } from "../types";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";

interface Props {
  pet: ShelterPet | null;
  session: FosterSession | null;
  album: string[];
  onGoQuiz: () => void;
  onSession: (session: FosterSession) => void;
  onGraduate: (breedId: string) => void;
  onStartOver: () => void;
}

export default function FosterTab({
  pet, session, album, onGoQuiz, onSession, onGraduate, onStartOver,
}: Props) {
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const [cursorX, setCursorX] = useState<number | null>(null);
  const [fast, setFast] = useState(false);
  const [showMilestone, setShowMilestone] = useState(false);
  const [showGraduate, setShowGraduate] = useState(false);
  const sessionRef = useRef(session);
  const petRef = useRef(pet);
  const fastRef = useRef(fast);
  sessionRef.current = session;
  petRef.current = pet;
  fastRef.current = fast;

  useEffect(() => {
    setMind(initialMind());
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

  const weights = useMemo(() => {
    if (!pet || !session) return null;
    return markovWeights(pet, session, mind);
  }, [pet, session, mind]);

  if (!pet || !session) {
    return (
      <section className="card">
        <h2>{t("fosterTitle")}</h2>
        <p>{t("noFoster")}</p>
        <button className="primary" onClick={onGoQuiz}>{t("goQuiz")}</button>
      </section>
    );
  }

  const name = petName(pet);
  const badge = extensionBadge(session.cansGifted);
  const tummy = Math.max(0, 100 - session.hunger);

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
    <section className="card">
      <div className="split">
        <div>
          <h2>{t("fosterTitle")} · {name}</h2>
          <p className="lead">{session.graduated ? t("stayEnded") : dayCaption(session.day, session.maxDays)}</p>
          <div className="stay-row">
            <strong data-testid="day-progress">{t("dayProgress", { day: session.day, max: session.maxDays })}</strong>
            {badge && <span className="badge ok" data-testid="extend-badge">{badge}</span>}
          </div>
          <div className="day-pips">
            {Array.from({ length: 5 }, (_, i) => {
              const windowStart = session.maxDays - 4;
              const dayNum = windowStart + i;
              return <span key={dayNum} className={`pip ${session.day >= dayNum ? "on" : ""}`} />;
            })}
          </div>
          <div
            className="stage"
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setCursorX(((e.clientX - rect.left) / rect.width) * 100);
            }}
            onMouseLeave={() => setCursorX(null)}
          >
            <div className="stage-floor" />
            <PixelPet
              breedId={pet.breedId}
              state={mind.state}
              facing={mind.facing}
              x={mind.x}
              bubble={mind.bubble}
              onPat={() => interact("pet")}
              onDrag={(x) => setMind((m) => ({ ...m, x, parked: false }))}
            />
          </div>
          <p className="meta">{t("dragHint")}</p>
          <div className="meters">
            <Meter label={t("trust")} value={session.trust} kind="trust" />
            <Meter label={t("hunger")} value={tummy} kind="hunger" />
            <Meter label={t("energy")} value={session.energy} kind="energy" />
          </div>
          <div className="controls">
            <button className="primary" data-testid="btn-pet" onClick={() => interact("pet")} disabled={session.graduated}>{t("petPat")}</button>
            <button className="ghost" onClick={() => interact("feed")} disabled={session.graduated}>{t("feed")}</button>
            <button className="ghost" onClick={() => interact("play")} disabled={session.graduated}>{t("play")}</button>
            <button className="ghost" onClick={() => setMind((m) => ({ ...m, parked: true, x: 88, state: "sit" }))}>{t("park")}</button>
            <button
              className="ghost"
              data-testid="btn-fast-forward"
              onClick={() => setFast(true)}
              disabled={fast || session.graduated || atMilestone(session)}
            >
              {fast ? t("fastForwarding", { max: session.maxDays }) : t("fastForward", { max: session.maxDays })}
            </button>
            <button className="ghost" onClick={onStartOver}>{t("startOver")}</button>
          </div>
        </div>
        <aside>
          <h3>{t("behavior")}</h3>
          <p className="meta">{stateLabel(mind.state)} · {petBreed(pet)}</p>
          {weights && (
            <table className="weights">
              <thead><tr><th>{t("markov")}</th><th></th></tr></thead>
              <tbody>
                {Object.entries(weights).map(([k, v]) => (
                  <tr key={k}><td>{stateLabel(k)}</td><td>{v.toFixed(2)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <h3 style={{ marginTop: 18 }}>{t("album")}</h3>
          <p className="meta">{t("albumLead")}</p>
          <div className="album-grid">
            {BREEDS.map((b) => {
              const got = album.includes(b.id);
              return (
                <div key={b.id} className={`stamp ${got ? "got" : ""}`}>
                  <img className="pixel" src={spriteUrl(b.id, got ? "happy" : "sit")} alt="" />
                  <small>{breedLabel(b)}</small>
                </div>
              );
            })}
          </div>
          {album.length === 0 && <p className="meta">{t("emptyAlbum")}</p>}
        </aside>
      </div>
      {showMilestone && !session.graduated && (
        <FarewellModal
          pet={pet}
          session={session}
          mode="milestone"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={onStartOver}
        />
      )}
      {showGraduate && session.graduated && (
        <FarewellModal
          pet={pet}
          session={session}
          mode="graduate"
          onExtend={handleExtend}
          onGraduate={handleGraduate}
          onCloseGraduate={onStartOver}
        />
      )}
    </section>
  );
}

function Meter({ label, value, kind }: { label: string; value: number; kind: string }) {
  return (
    <div className="meter">
      <label><span>{label}</span><span>{Math.round(value)}</span></label>
      <div className={`bar ${kind}`}><span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>
    </div>
  );
}
