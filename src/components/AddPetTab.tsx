import { useMemo, useState } from "react";
import { BREEDS, breedById } from "../data/breeds";
import { t } from "../i18n";
import { extractTraits, traitLabels } from "../ml/nlp";
import { scoreUrgency, urgencyBand } from "../ml/urgency";
import { spriteUrl } from "../pet/sprites";
import type { Lang, ShelterPet, Species } from "../types";

interface Props {
  lang: Lang;
  onAdd: (pet: ShelterPet) => void;
}

export default function AddPetTab({ lang, onAdd }: Props) {
  const [name, setName] = useState("Judge Pup");
  const [species, setSpecies] = useState<Species>("dog");
  const [breedId, setBreedId] = useState("dog_01_mixed_breed");
  const [ageMonths, setAgeMonths] = useState(30);
  const [city, setCity] = useState("Kuala Lumpur");
  const [story, setStory] = useState("Shy mixed-breed rescue, warming up after quiet evenings. Gentle and a little playful.");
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
      nameZh: name,
      species,
      breedId,
      breedEn: breed.nameEn,
      breedZh: breed.nameZh,
      ageMonths,
      gender: "female",
      city,
      cityZh: city,
      shelter: `${city} Shelter Desk`,
      shelterZh: `${city} 收容櫃台`,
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
      storyZh: story,
      traits,
      custom: true,
    };
  }, [name, species, breedId, ageMonths, city, story, vaccinated, dewormed, sterilized, health, traits]);

  const urgency = scoreUrgency(preview);
  const labels = traitLabels(traits, lang);

  return (
    <section className="card">
      <h2>{t(lang, "shelterTitle")}</h2>
      <p className="lead">{t(lang, "shelterLead")}</p>
      <div className="split">
        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            const pet: ShelterPet = {
              ...preview,
              id: `custom-${Date.now()}`,
            };
            onAdd(pet);
          }}
        >
          <label className="field">{t(lang, "fieldName")}
            <input data-testid="field-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label className="field">{t(lang, "fieldSpecies")}
            <select
              value={species}
              onChange={(e) => {
                const next = e.target.value as Species;
                setSpecies(next);
                setBreedId(next === "dog" ? "dog_01_mixed_breed" : "cat_01_domestic_short_hair");
              }}
            >
              <option value="dog">{t(lang, "dog")}</option>
              <option value="cat">{t(lang, "cat")}</option>
            </select>
          </label>
          <label className="field">{t(lang, "fieldBreed")}
            <select value={breedId} onChange={(e) => setBreedId(e.target.value)}>
              {breeds.map((b) => (
                <option key={b.id} value={b.id}>{lang === "zh" ? b.nameZh : b.nameEn}</option>
              ))}
            </select>
          </label>
          <label className="field">{t(lang, "fieldAge")}
            <input type="number" min={1} max={240} value={ageMonths} onChange={(e) => setAgeMonths(Number(e.target.value))} />
          </label>
          <label className="field">{t(lang, "fieldCity")}
            <input value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label className="field">{t(lang, "fieldHealth")}
            <select value={health} onChange={(e) => setHealth(Number(e.target.value) as 1 | 2 | 3)}>
              <option value={1}>{t(lang, "health1")}</option>
              <option value={2}>{t(lang, "health2")}</option>
              <option value={3}>{t(lang, "health3")}</option>
            </select>
          </label>
          <label className="field" style={{ gridColumn: "1 / -1" }}>{t(lang, "fieldStory")}
            <textarea data-testid="field-story" value={story} onChange={(e) => setStory(e.target.value)} placeholder={t(lang, "placeholderStory")} />
          </label>
          <div className="checkrow" style={{ gridColumn: "1 / -1" }}>
            <label><input type="checkbox" checked={vaccinated} onChange={(e) => setVaccinated(e.target.checked)} /> {t(lang, "fieldVacc")}</label>
            <label><input type="checkbox" checked={dewormed} onChange={(e) => setDewormed(e.target.checked)} /> {t(lang, "fieldDeworm")}</label>
            <label><input type="checkbox" checked={sterilized} onChange={(e) => setSterilized(e.target.checked)} /> {t(lang, "fieldSterile")}</label>
          </div>
          <div style={{ gridColumn: "1 / -1" }}>
            <button className="primary" type="submit" data-testid="btn-add-pet">{t(lang, "addPet")}</button>
          </div>
        </form>
        <aside className="pet-card">
          <img className="pixel" src={spriteUrl(breedId, "sit")} alt="" />
          <h3>{name || "—"}</h3>
          <p className="meta">{t(lang, "nlpPreview")}</p>
          <div>
            {labels.length ? labels.map((l) => <span className="badge" key={l}>{l}</span>) : <span className="badge">balanced</span>}
          </div>
          <p className="mono">
            E {traits.energy.toFixed(2)} · A {traits.affection.toFixed(2)} · C {traits.calm.toFixed(2)} · S {traits.shyness.toFixed(2)}
          </p>
          <p>
            <strong>{t(lang, "urgencyPreview")}: {(urgency.blended * 100).toFixed(0)}%</strong>
            <span className={`badge ${urgencyBand(urgency.blended) === "high" ? "high" : ""}`}>
              {urgencyBand(urgency.blended)}
            </span>
          </p>
          <p className="meta">P(slow adopt) {(urgency.probability * 100).toFixed(1)}%</p>
        </aside>
      </div>
    </section>
  );
}
