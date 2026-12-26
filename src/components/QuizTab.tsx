import { useMemo, useState } from "react";
import { t } from "../i18n";
import { formatMatchLine, matchPets } from "../ml/matchmaker";
import { spriteUrl } from "../pet/sprites";
import type { Lang, QuizAnswers, ShelterPet } from "../types";

const QUESTIONS: {
  key: keyof QuizAnswers;
  title: "q1" | "q2" | "q3" | "q4" | "q5";
  options: { value: string; label: "q1a" | "q1b" | "q1c" | "q2a" | "q2b" | "q2c" | "q3a" | "q3b" | "q3c" | "q4a" | "q4b" | "q4c" | "q5a" | "q5b" | "q5c" }[];
}[] = [
  { key: "rhythm", title: "q1", options: [{ value: "early", label: "q1a" }, { value: "night", label: "q1b" }, { value: "flex", label: "q1c" }] },
  { key: "activity", title: "q2", options: [{ value: "couch", label: "q2a" }, { value: "walks", label: "q2b" }, { value: "adventure", label: "q2c" }] },
  { key: "affection", title: "q3", options: [{ value: "space", label: "q3a" }, { value: "balanced", label: "q3b" }, { value: "velcro", label: "q3c" }] },
  { key: "space", title: "q4", options: [{ value: "apartment", label: "q4a" }, { value: "house", label: "q4b" }, { value: "yard", label: "q4c" }] },
  { key: "species", title: "q5", options: [{ value: "dog", label: "q5a" }, { value: "cat", label: "q5b" }, { value: "either", label: "q5c" }] },
];

interface Props {
  lang: Lang;
  roster: ShelterPet[];
  saved: QuizAnswers | null;
  onSave: (answers: QuizAnswers) => void;
  onFoster: (pet: ShelterPet) => void;
}

export default function QuizTab({ lang, roster, saved, onSave, onFoster }: Props) {
  const [step, setStep] = useState(saved ? 5 : 0);
  const [answers, setAnswers] = useState<Partial<QuizAnswers>>(saved ?? {});
  const complete = QUESTIONS.every((q) => answers[q.key]);
  const results = useMemo(() => {
    if (!complete) return [];
    return matchPets(answers as QuizAnswers, roster).slice(0, 6);
  }, [answers, complete, roster]);

  if (step >= 5 && complete) {
    return (
      <section className="card">
        <h2>{t(lang, "matchesTitle")}</h2>
        <p className="lead">{t(lang, "matchesLead")}</p>
        <div className="match-grid">
          {results.map((r, i) => (
            <article key={r.pet.id} className={`pet-card ${i === 0 ? "featured" : ""}`}>
              <img className="pixel" src={spriteUrl(r.pet.breedId, "sit")} alt="" />
              <h3 style={{ margin: "6px 0" }}>{lang === "zh" ? r.pet.nameZh : r.pet.name}</h3>
              <div className="meta">
                {lang === "zh" ? r.pet.breedZh : r.pet.breedEn} · {lang === "zh" ? r.pet.cityZh : r.pet.city}
              </div>
              <p><strong>{formatMatchLine(r, lang)}</strong></p>
              <span className={`badge ${r.urgency >= 0.58 ? "high" : ""}`}>
                {t(lang, "waiting")}: {r.pet.daysWaiting} {t(lang, "days")}
              </span>
              <p className="meta">{t(lang, "matchExplain")}</p>
              <ul className="meta">
                {(lang === "zh" ? r.reasonsZh : r.reasonsEn).slice(0, 3).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              <button className="primary" data-testid={`start-foster-${r.pet.id}`} onClick={() => onFoster(r.pet)}>{t(lang, "startFoster")}</button>
            </article>
          ))}
        </div>
        <p>
          <button className="ghost" onClick={() => { setStep(0); setAnswers({}); }}>{t(lang, "retake")}</button>
        </p>
      </section>
    );
  }

  const q = QUESTIONS[step];
  const current = answers[q.key];

  return (
    <section className="card">
      <h2>{t(lang, "quizTitle")}</h2>
      <p className="lead">{t(lang, "quizLead")}</p>
      <p className="meta">{t(lang, "quizProgress")} {step + 1} / 5</p>
      <h3>{t(lang, q.title)}</h3>
      {q.options.map((opt) => (
        <button
          key={opt.value}
          data-testid={`quiz-${q.key}-${opt.value}`}
          className={`option ${current === opt.value ? "picked" : ""}`}
          onClick={() => setAnswers((a) => ({ ...a, [q.key]: opt.value }))}
        >
          {t(lang, opt.label)}
        </button>
      ))}
      <div className="controls" style={{ marginTop: 12 }}>
        <button className="ghost" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>{t(lang, "back")}</button>
        {step < 4 ? (
          <button className="primary" data-testid="quiz-next" disabled={!current} onClick={() => setStep((s) => s + 1)}>{t(lang, "next")}</button>
        ) : (
          <button
            className="primary"
            data-testid="quiz-see-matches"
            disabled={!complete}
            onClick={() => {
              onSave(answers as QuizAnswers);
              setStep(5);
            }}
          >
            {t(lang, "seeMatches")}
          </button>
        )}
      </div>
    </section>
  );
}
