import { useMemo, useState } from "react";
import { petBreed, petName } from "../data/display";
import { t } from "../i18n";
import { matchPetsFromPrefs } from "../ml/matchmaker";
import { traitLabels } from "../ml/nlp";
import { urgencyBand } from "../ml/urgency";
import type { AdoptPrefs, PersonalityChip, RhythmPref, ShelterPet, SpeciesPref } from "../types";
import PetSprite from "./PetSprite";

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
  courtyardFull?: boolean;
  onSave: (prefs: AdoptPrefs) => void;
  onAdopt: (pet: ShelterPet) => void;
  onClose: () => void;
}

export default function AdoptPopup({ roster, saved, adoptedIds = [], courtyardFull = false, onSave, onAdopt, onClose }: Props) {
  const [species, setSpecies] = useState<SpeciesPref>(saved?.species ?? "either");
  const [personalities, setPersonalities] = useState<PersonalityChip[]>(saved?.personalities ?? []);
  const [rhythm, setRhythm] = useState<RhythmPref>(saved?.rhythm ?? "flex");
  const [step, setStep] = useState<"prefs" | "results">("prefs");

  const prefs: AdoptPrefs = { species, personalities, rhythm };
  const results = useMemo(() => {
    const ranked = matchPetsFromPrefs(prefs, roster);
    const top = ranked.slice(0, 5);
    const extras = ranked.filter((row) => {
      if (!row.pet.custom) return false;
      if (top.some((item) => item.pet.id === row.pet.id)) return false;
      return prefs.species === "either" || prefs.species === row.pet.species;
    });
    return [...top, ...extras];
  }, [prefs, roster]);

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

            <section className="adopt-section" data-testid="adopt-species">
              <h3>{t("speciesSection")}</h3>
              <div className="species-tabs" role="group" aria-label={t("speciesSection")}>
                {([
                  ["either", "speciesAll"],
                  ["dog", "speciesDogs"],
                  ["cat", "speciesCats"],
                ] as [SpeciesPref, "speciesAll" | "speciesDogs" | "speciesCats"][]).map(([id, key]) => (
                  <button
                    key={id}
                    type="button"
                    data-testid={`pref-species-${id}`}
                    className={`species-tab ${species === id ? "picked" : ""}`}
                    aria-pressed={species === id}
                    onClick={() => setSpecies(id)}
                  >
                    {t(key)}
                  </button>
                ))}
              </div>
            </section>

            <section className="adopt-section" data-testid="adopt-prefs">
              <h3>{t("prefsSection")}</h3>
              <div className="adopt-subsection">
                <p className="chip-label">{t("personalityTraits")}</p>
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
              </div>
              <div className="adopt-subsection">
                <p className="chip-label">{t("homeActivity")}</p>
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
              </div>
            </section>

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
            <section className="adopt-section">
              <h3>{t("resultsSection")}</h3>
              <p className="lead">{t("aiResultsLead")}</p>
              {courtyardFull && <p className="adopt-full-note" data-testid="yard-full-note">{t("yardFullNote")}</p>}
              <div className="rank-list">
                {results.map((r, i) => {
                  const band = urgencyBand(r.urgency);
                  const tags = traitLabels(r.pet.traits).slice(0, 3);
                  const already = adoptedIds.includes(r.pet.id);
                  const blocked = !already && courtyardFull;
                  return (
                    <article key={r.pet.id} className={`rank-card ${i === 0 ? "featured" : ""}`}>
                      <PetSprite breedId={r.pet.breedId} pose="sit" coat={r.pet.custom ? r.pet.coat : null} />
                      <div>
                        <strong>{petName(r.pet)}</strong>
                        <div className="rank-identity">
                          <span className={`badge species-badge ${r.pet.species}`} data-testid={`species-badge-${r.pet.id}`}>
                            {t(r.pet.species === "dog" ? "speciesDogs" : "speciesCats")}
                          </span>
                          <span className="meta">{petBreed(r.pet)}</span>
                        </div>
                        <div className="rank-tags">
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
                          disabled={already || blocked}
                          onClick={() => onAdopt(r.pet)}
                        >
                          {already ? t("alreadyInYard") : blocked ? t("yardFull") : t("bringHome")}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
            <button className="ghost" onClick={() => setStep("prefs")}>{t("backToPrefs")}</button>
          </div>
        )}
      </div>
    </div>
  );
}
