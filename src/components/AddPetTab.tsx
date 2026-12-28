import { useMemo, useState } from "react";
import { BREEDS, breedById, breedLabel } from "../data/breeds";
import { bandLabel, t } from "../i18n";
import { extractTraits, traitLabels } from "../ml/nlp";
import { scoreUrgency, urgencyBand } from "../ml/urgency";
import { spriteUrl } from "../pet/sprites";
import type { ShelterPet, Species } from "../types";

interface Props {
  onAdd: (pet: ShelterPet) => void;
}

export default function AddPetTab({ onAdd }: Props) {
  const [name, setName] = useState(t("defaultJudgeName"));
  const [species, setSpecies] = useState<Species>("dog");
  const [breedId, setBreedId] = useState("dog_01_mixed_breed");
  const [ageMonths, setAgeMonths] = useState(30);
  const [city, setCity] = useState(t("defaultJudgeCity"));
  const [story, setStory] = useState(t("defaultJudgeStory"));
  const [vaccinated, setVaccinated] = useState(true);
  const [dewormed, setDewormed] = useState(true);
  const [sterilized, setSterilized] = useState(false);
  const [health, setHealth] = useState<1 | 2 | 3>(1);

  const breeds = BREEDS.filter((b) => b.species === species);
  const traits = useMemo(() => extractTraits(story, ageMonths), [story, ageMonths]);
  const preview: ShelterPet = useMemo(() => {
    const breed = breedById(breedId);
    return {
      id: "preview",
      name,
      species,
      breedId,
      breedEn: breed.nameEn,
      ageMonths,
      gender: "female",
      city,
      shelter: t("shelterDeskSuffix", { city }),
      vaccinated,
      dewormed,
      sterilized,
      health,
      fee: 0,
      photoAmt: 1,
      videoAmt: 0,
      daysWaiting: 7,
      mixed: breed.mixed,
      storyEn: story,
      traits,
      custom: true,
    };
  }, [name, species, breedId, ageMonths, city, story, vaccinated, dewormed, sterilized, health, traits]);

  const urgency = scoreUrgency(preview);
  const labels = traitLabels(traits);
  const band = urgencyBand(urgency.blended);

  return (
    <section className="card">
      <h2>{t("shelterTitle")}</h2>
      <p className="lead">{t("shelterLead")}</p>
      <div className="split">
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            onAdd({ ...preview, id: `custom-${Date.now()}` });
          }}
        >
          <label className="field">{t("fieldName")}
            <input data-testid="field-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="field">{t("fieldSpecies")}
            <select
              value={species}
              onChange={(e) => {
                const next = e.target.value as Species;
                setSpecies(next);
                setBreedId(next === "dog" ? "dog_01_mixed_breed" : "cat_01_domestic_short_hair");
              }}
            >
              <option value="dog">{t("dog")}</option>
              <option value="cat">{t("cat")}</option>
            </select>
          </label>
          <label className="field">{t("fieldBreed")}
            <select value={breedId} onChange={(e) => setBreedId(e.target.value)}>
              {breeds.map((b) => (
                <option key={b.id} value={b.id}>{breedLabel(b)}</option>
              ))}
            </select>
          </label>
          <label className="field">{t("fieldAge")}
            <input type="number" min={1} max={240} value={ageMonths} onChange={(e) => setAgeMonths(Number(e.target.value))} />
          </label>
          <label className="field">{t("fieldCity")}
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label className="field">{t("fieldHealth")}
            <select value={health} onChange={(e) => setHealth(Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>{t("health1")}</option>
              <option value={2}>{t("health2")}</option>
              <option value={3}>{t("health3")}</option>
            </select>
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>{t("fieldStory")}
            <textarea data-testid="field-story" value={story} onChange={(e) => setStory(e.target.value)} placeholder={t("placeholderStory")} />
          </label>
          <div className="checkrow" style={{ gridColumn: "1 / -1" }}>
            <label><input type="checkbox" checked={vaccinated} onChange={(e) => setVaccinated(e.target.checked)} /> {t("fieldVacc")}</label>
            <label><input type="checkbox" checked={dewormed} onChange={(e) => setDewormed(e.target.checked)} /> {t("fieldDeworm")}</label>
            <label><input type="checkbox" checked={sterilized} onChange={(e) => setSterilized(e.target.checked)} /> {t("fieldSterile")}</label>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <button className="primary" type="submit" data-testid="btn-add-pet">{t("addPet")}</button>
          </div>
        </form>
        <aside className="pet-card">
          <img className="pixel" src={spriteUrl(breedId, "sit")} alt="" />
          <h3>{name || "—"}</h3>
          <p className="meta">{t("nlpPreview")}</p>
          <div>
            {labels.length ? labels.map((l) => <span className="badge" key={l}>{l}</span>) : <span className="badge">{t("balanced")}</span>}
          </div>
          <p className="mono">
            {t("traitEnergy")} {traits.energy.toFixed(2)} · {t("traitAffection")} {traits.affection.toFixed(2)} · {t("traitCalm")} {traits.calm.toFixed(2)} · {t("traitShy")} {traits.shyness.toFixed(2)}
          </p>
          <p>
            <strong>{t("urgencyPreview")}: {(urgency.blended * 100).toFixed(0)}%</strong>
            {" "}
            <span className={`badge ${band === "high" ? "high" : ""}`}>
              {bandLabel(band)}
            </span>
          </p>
          <p className="meta">{t("slowAdopt")} {(urgency.probability * 100).toFixed(1)}%</p>
        </aside>
      </div>
    </section>
  );
}
