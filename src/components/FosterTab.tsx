import { useEffect, useMemo, useRef, useState } from "react";
import { t } from "../i18n";
import { BREEDS } from "../data/breeds";
import {
  applyInteraction,
  dayCaption,
  initialMind,
  markovWeights,
  tickMind,
  type BehaviorMind,
} from "../pet/behavior";
import { spriteUrl } from "../pet/sprites";
import type { FosterSession, Lang, ShelterPet } from "../types";
import FarewellModal from "./FarewellModal";
import PixelPet from "./PixelPet";

interface Props {
  lang: Lang;
  pet: ShelterPet | null;
  session: FosterSession | null;
  album: string[];
  onGoQuiz: () => void;
  onSession: (session: FosterSession) => void;
  onGraduate: (breedId: string) => void;
  onStartOver: () => void;
}

export default function FosterTab({
  lang, pet, session, album, onGoQuiz, onSession, onGraduate, onStartOver,
}: Props) {
  const [mind, setMind] = useState<BehaviorMind>(initialMind);
  const [cursorX, setCursorX] = useState<number | null>(null);
  const [fast, setFast] = useState(false);
  const [showFarewell, setShowFarewell] = useState(false);
  const sessionRef = useRef(session);
  const petRef = useRef(pet);
  const fastRef = useRef(fast);
  sessionRef.current = session;
  petRef.current = pet;
  fastRef.current = fast;

  useEffect(() => {
    setMind(initialMind());
    setShowFarewell(Boolean(session && session.day >= 5 && !session.farewellSeen));
  }, [pet?.id]);

  useEffect(() => {
    if (!pet || !session) return;
    const id = window.setInterval(() => {
      const currentPet = petRef.current;
      const currentSession = sessionRef.current;
      if (!currentPet || !currentSession) return;
      setMind((m) => tickMind(m, currentPet, currentSession, lang, cursorX));
      if (!fastRef.current) {
        onSession({
          ...currentSession,
          hunger: Math.min(100, currentSession.hunger + 1),
          energy: Math.max(8, currentSession.energy - (currentSession.day >= 5 ? 0 : 0.4)),
        });
      }
    }, 2800);
    return () => window.clearInterval(id);
  }, [pet?.id, lang, cursorX, onSession]);

  useEffect(() => {
    if (!fast) return;
    const tmr = window.setInterval(() => {
      const current = sessionRef.current;
      if (!current) return;
      if (current.day >= 5) {
        setFast(false);
        setShowFarewell(true);
        onGraduate(petRef.current?.breedId ?? "");
        onSession({ ...current, farewellSeen: true, graduated: true, trust: Math.min(100, current.trust + 8) });
        return;
      }
      onSession({
        ...current,
        day: current.day + 1,
        trust: Math.min(100, current.trust + 14),
        memories: [...current.memories, dayCaption(current.day + 1, lang)],
      });
    }, 2800);
    return () => window.clearInterval(tmr);
  }, [fast, lang, onSession, onGraduate]);

  useEffect(() => {
    if (session && session.day >= 5 && !session.farewellSeen && !fast) {
      setShowFarewell(true);
    }
  }, [session, fast]);

  const weights = useMemo(() => {
    if (!pet || !session) return null;
    return markovWeights(pet, session, mind);
  }, [pet, session, mind]);

  if (!pet || !session) {
    return (
      <section className="card">
        <h2>{t(lang, "fosterTitle")}</h2>
        <p>{t(lang, "noFoster")}</p>
        <button className="primary" onClick={onGoQuiz}>{t(lang, "goQuiz")}</button>
      </section>
    );
  }

  const name = lang === "zh" ? pet.nameZh : pet.name;

  function interact(kind: "pet" | "feed" | "play") {
    const result = applyInteraction(mind, kind);
    setMind(result.mind);
    if (!result.accepted || !session) return;
    const next: FosterSession = {
      ...session,
      pets: session.pets + (kind === "pet" ? 1 : 0),
      feeds: session.feeds + (kind === "feed" ? 1 : 0),
      plays: session.plays + (kind === "play" ? 1 : 0),
      trust: Math.min(100, session.trust + (kind === "pet" ? 3 : 4)),
      hunger: kind === "feed" ? Math.max(0, session.hunger - 22) : session.hunger,
      energy: kind === "play" ? Math.max(8, session.energy - 10) : Math.min(100, session.energy + 4),
      habits: [...session.habits, { hour: new Date().getHours(), kind, at: Date.now() }].slice(-40),
      memories: [...session.memories, `${kind} · ${name}`].slice(-12),
    };
    onSession(next);
  }

  return (
    <section className="card">
      <div className="split">
        <div>
          <h2>{t(lang, "fosterTitle")} · {name}</h2>
          <p className="lead">{dayCaption(session.day, lang)}</p>
          <div className="day-pips">
            {[1, 2, 3, 4, 5].map((d) => (
              <span key={d} className={`pip ${session.day >= d ? "on" : ""}`} />
            ))}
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
          <p className="meta">{t(lang, "dragHint")}</p>
          <div className="meters">
            <Meter label={t(lang, "trust")} value={session.trust} kind="trust" />
            <Meter label={t(lang, "hunger")} value={session.hunger} kind="hunger" />
            <Meter label={t(lang, "energy")} value={session.energy} kind="energy" />
          </div>
          <div className="controls">
            <button className="primary" data-testid="btn-pet" onClick={() => interact("pet")}>{t(lang, "petPat")}</button>
            <button className="ghost" onClick={() => interact("feed")}>{t(lang, "feed")}</button>
            <button className="ghost" onClick={() => interact("play")}>{t(lang, "play")}</button>
            <button className="ghost" onClick={() => setMind((m) => ({ ...m, parked: true, x: 88, state: "sit" }))}>{t(lang, "park")}</button>
            <button className="ghost" data-testid="btn-fast-forward" onClick={() => setFast(true)} disabled={fast || session.day >= 5}>
              {fast ? t(lang, "fastForwarding") : t(lang, "fastForward")}
            </button>
            <button className="ghost" onClick={onStartOver}>{t(lang, "startOver")}</button>
          </div>
        </div>
        <aside>
          <h3>{t(lang, "behavior")}</h3>
          <p className="meta">{mind.state} · {lang === "zh" ? pet.breedZh : pet.breedEn}</p>
          {weights && (
            <table className="weights">
              <thead><tr><th>{t(lang, "markov")}</th><th></th></tr></thead>
              <tbody>
                {Object.entries(weights).map(([k, v]) => (
                  <tr key={k}><td>{k}</td><td>{v.toFixed(2)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          <h3 style={{ marginTop: 18 }}>{t(lang, "album")}</h3>
          <p className="meta">{t(lang, "albumLead")}</p>
          <div className="album-grid">
            {BREEDS.map((b) => {
              const got = album.includes(b.id);
              return (
                <div key={b.id} className={`stamp ${got ? "got" : ""}`}>
                  <img className="pixel" src={spriteUrl(b.id, got ? "happy" : "sit")} alt="" />
                  <small>{lang === "zh" ? b.nameZh : b.nameEn}</small>
                </div>
              );
            })}
          </div>
          {album.length === 0 && <p className="meta">{t(lang, "emptyAlbum")}</p>}
        </aside>
      </div>
      {showFarewell && (
        <FarewellModal
          lang={lang}
          pet={pet}
          session={session}
          onClose={() => {
            setShowFarewell(false);
            onSession({ ...session, farewellSeen: true, graduated: true });
            onGraduate(pet.breedId);
          }}
          onDonate={() => {
            onSession({ ...session, donated: true, farewellSeen: true, graduated: true });
            onGraduate(pet.breedId);
          }}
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
