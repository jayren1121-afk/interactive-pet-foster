import { useMemo, useState } from "react";
import { petBreed, petName } from "../data/display";
import { t } from "../i18n";
import { matchPetsFromPrefs } from "../ml/matchmaker";
import { traitLabels } from "../ml/nlp";
import { urgencyBand } from "../ml/urgency";
import { spriteUrl } from "../pet/sprites";
import type { AdoptPrefs, PersonalityChip, RhythmPref, ShelterPet, SpeciesPref } from "../types";

const PERSONALITIES: { id: PersonalityChip; label: "chipPlayful" | "chipGentle" | "chipQuiet" | "chipShy" | "chipCuddly" | "chipSteady" }[] = [
  { id: "playful", label: "chipPlayful" },
  { id: "gentle", label: "chipGentle" },
  { id: "quiet", label: "chipQuiet" },
  { id: "shy", label: "chipShy" },
  { id: "cuddly", label: "chipCuddly" },
  { id: "steady", label: "chipSteady" },
];

interface Props {
  roster: ShelterPet[];
  saved: AdoptPrefs | null;
  adoptedIds?: string[];
  onSave: (prefs: AdoptPrefs) => void;
  onAdopt: (pet: ShelterPet) => void;
  onClose: () => void;
}

export default function AdoptPopup({ roster, saved, adoptedIds = [], onSave, onAdopt, onClose }: Props) {
  const [species, setSpecies] = useState<SpeciesPref>(saved?.species ?? "either");
  const [personalities, setPersonalities] = useState<PersonalityChip[]>(saved?.personalities ?? []);
  const [rhythm, setRhythm] = useState<RhythmPref>(saved?.rhythm ?? "flex");
  const [step, setStep] = useState<"prefs" | "results">(saved ? "prefs" : "prefs");

  const prefs: AdoptPrefs = { species, personalities, rhythm };
  const results = useMemo(() => matchPetsFromPrefs(prefs, roster).slice(0, 5), [prefs, roster]);

  function toggleChip(id: PersonalityChip) {
    setPersonalities((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  }

  return (
    <div className="adopt-back" role="dialog" aria-modal="true" data-testid="adopt-popup">
      <div className="adopt-card">
        <div className="modal-head">
          <h2>{step === "prefs" ? t("adoptPopupTitle") : t("aiResultsTitle")}</h2>
          <button className="ghost" data-testid="adopt-close" onClick={onClose}>{t("closePopup")}</button>
        </div>

        {step === "prefs" ? (
          <>
            <p className="lead">{t("adoptPopupLead")}</p>
            <p className="chip-label">{t("wantPet")}</p>
            <div className="chip-row">
              {([
                ["either", "anyPet"],
                ["dog", "q5a"],
                ["cat", "q5b"],
              ] as [SpeciesPref, "anyPet" | "q5a" | "q5b"][]).map(([id, key]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`pref-species-${id}`}
                  className={`chip ${species === id ? "picked" : ""}`}
                  onClick={() => setSpecies(id)}
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <p className="chip-label">{t("likedPersonality")}</p>
            <div className="chip-row">
              {PERSONALITIES.map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  data-testid={`pref-chip-${chip.id}`}
                  className={`chip ${personalities.includes(chip.id) ? "picked" : ""}`}
                  onClick={() => toggleChip(chip.id)}
                >
                  {t(chip.label)}
                </button>
              ))}
            </div>
            <p className="chip-label">{t("lifePace")}</p>
            <div className="chip-row">
              {([
                ["early", "paceEarly"],
                ["night", "paceNight"],
                ["flex", "paceFlex"],
              ] as [RhythmPref, "paceEarly" | "paceNight" | "paceFlex"][]).map(([id, key]) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`pref-rhythm-${id}`}
                  className={`chip ${rhythm === id ? "picked" : ""}`}
                  onClick={() => setRhythm(id)}
                >
                  {t(key)}
                </button>
              ))}
            </div>
            <button
              className="primary adopt-go"
              data-testid="btn-ai-recommend"
              onClick={() => {
                onSave(prefs);
                setStep("results");
              }}
            >
              {t("aiRecommend")}
            </button>
          </>
        ) : (
          <div data-testid="adopt-results">
            <p className="lead">{t("aiResultsLead")}</p>
            <div className="rank-list">
              {results.map((r, i) => {
                const band = urgencyBand(r.urgency);
                const tags = traitLabels(r.pet.traits).slice(0, 3);
                const already = adoptedIds.includes(r.pet.id);
                return (
                  <article key={r.pet.id} className={`rank-card ${i === 0 ? "featured" : ""}`}>
                    <img className="pixel" src={spriteUrl(r.pet.breedId, "sit")} alt="" />
                    <div>
                      <strong>{petName(r.pet)}</strong>
                      <div className="meta">{petBreed(r.pet)}</div>
                      <div>
                        {tags.map((tag) => <span className="badge" key={tag}>{tag}</span>)}
                      </div>
                      <div className="rank-meta">
                        <span className="badge ok">{t("matchScore", { n: r.percent })}</span>
                        {(band === "high" || r.pet.daysWaiting >= 90) && <span className="badge high">{t("urgentCompany")}</span>}
                        <span className="badge">{t("waiting")} {r.pet.daysWaiting} {t("days")}</span>
                      </div>
                      <button
                        className="primary"
                        data-testid={`start-foster-${r.pet.id}`}
                        disabled={already}
                        onClick={() => onAdopt(r.pet)}
                      >
                        {already ? t("alreadyInYard") : t("bringHome")}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <button className="ghost" onClick={() => setStep("prefs")}>{t("backToPrefs")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
