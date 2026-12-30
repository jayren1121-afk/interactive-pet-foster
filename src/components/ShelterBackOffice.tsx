import { useEffect, useMemo, useState } from "react";
import { BREEDS, breedById, breedLabel } from "../data/breeds";
import { t } from "../i18n";
import {
  COAT_COLORS,
  assignLook,
  mergePhotoColors,
  type LookInput,
} from "../ml/coatStyle";
import { extractTraits, traitLabels } from "../ml/nlp";
import { extractPhotoColors } from "../pet/recolor";
import { courtyardHref } from "../shelter/route";
import { downloadRoster, mergeCustomPets, parseRosterJson } from "../shelter/rosterIo";
import type {
  CoatColorId,
  CoatSize,
  FurLength,
  PersonalityChip,
  ShelterPet,
  Species,
  TraitVector,
} from "../types";
import PetSprite from "./PetSprite";

const PERSONALITIES: { id: PersonalityChip; label: "chipPlayful" | "chipGentle" | "chipQuiet" | "chipShy" | "chipCuddly" | "chipSteady" }[] = [
  { id: "playful", label: "chipPlayful" },
  { id: "gentle", label: "chipGentle" },
  { id: "quiet", label: "chipQuiet" },
  { id: "shy", label: "chipShy" },
  { id: "cuddly", label: "chipCuddly" },
  { id: "steady", label: "chipSteady" },
];

const CHIP_TRAITS: Record<PersonalityChip, Partial<TraitVector>> = {
  playful: { energy: 0.82, play: 0.86, calm: 0.28 },
  gentle: { affection: 0.84, calm: 0.7, shyness: 0.22 },
  quiet: { calm: 0.8, independence: 0.72, energy: 0.32 },
  shy: { shyness: 0.82, affection: 0.46, independence: 0.4 },
  cuddly: { affection: 0.9, independence: 0.22, play: 0.5 },
  steady: { calm: 0.78, energy: 0.4, play: 0.42 },
};

interface Props {
  pets: ShelterPet[];
  onChange: (pets: ShelterPet[]) => void;
}

export default function ShelterBackOffice({ pets, onChange }: Props) {
  const [name, setName] = useState("");
  const [species, setSpecies] = useState<Species>("dog");
  const [ageMonths, setAgeMonths] = useState(24);
  const [gender, setGender] = useState<"male" | "female">("female");
  const [size, setSize] = useState<CoatSize>("medium");
  const [furLength, setFurLength] = useState<FurLength>("short");
  const [colors, setColors] = useState<CoatColorId[]>(["brown"]);
  const [traitsPicked, setTraitsPicked] = useState<PersonalityChip[]>([]);
  const [story, setStory] = useState("");
  const [photoName, setPhotoName] = useState("");
  const [photoColors, setPhotoColors] = useState<string[]>([]);
  const [reroll, setReroll] = useState(0);
  const [overrideBreedId, setOverrideBreedId] = useState<string | null>(null);
  const [overrideColors, setOverrideColors] = useState<CoatColorId[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const lookColors = overrideColors ?? mergePhotoColors(colors, photoColors);
  const lookInput: LookInput = { species, size, furLength, colors: lookColors };
  const assigned = useMemo(
    () => assignLook(lookInput, reroll, overrideBreedId),
    [species, size, furLength, lookColors.join(","), reroll, overrideBreedId],
  );
  const breeds = BREEDS.filter((breed) => breed.species === species);
  const traits = useMemo(() => blendTraits(story, ageMonths, traitsPicked), [story, ageMonths, traitsPicked]);
  const labels = traitLabels(traits);

  useEffect(() => {
    setReroll(0);
    setOverrideBreedId(null);
  }, [species, size, furLength, colors.join(","), photoColors.join(",")]);

  function toggleColor(id: CoatColorId) {
    setOverrideColors(null);
    setColors((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id].slice(0, 3)));
  }

  function toggleTrait(id: PersonalityChip) {
    setTraitsPicked((list) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]));
  }

  async function onPhoto(file: File | undefined) {
    if (!file) {
      setPhotoName("");
      setPhotoColors([]);
      return;
    }
    setPhotoName(file.name);
    const extracted = await extractPhotoColors(file);
    setPhotoColors(extracted);
  }

  function saveAnimal() {
    const trimmed = name.trim();
    if (!trimmed) {
      setNotice(t("officeNameRequired"));
      return;
    }
    const breed = breedById(assigned.breedId);
    const pet: ShelterPet = {
      id: `shelter-${Date.now()}`,
      name: trimmed,
      species,
      breedId: assigned.breedId,
      breedEn: breed.nameEn,
      ageMonths,
      gender,
      city: "",
      shelter: t("officeShelterName"),
      vaccinated: true,
      dewormed: true,
      sterilized: false,
      health: 1,
      fee: 0,
      photoAmt: photoName ? 1 : 0,
      videoAmt: 0,
      daysWaiting: 1,
      mixed: breed.mixed,
      storyEn: story.trim() || t("officeDefaultStory", { name: trimmed }),
      traits,
      custom: true,
      coat: assigned.coat,
    };
    onChange([...pets, pet]);
    setName("");
    setStory("");
    setPhotoName("");
    setPhotoColors([]);
    setNotice(t("officeSaved", { name: trimmed }));
  }

  async function onImport(file: File | undefined) {
    if (!file) return;
    try {
      const incoming = parseRosterJson(await file.text());
      onChange(mergeCustomPets(pets, incoming));
      setNotice(t("officeImported", { n: incoming.length }));
    } catch {
      setNotice(t("officeImportFailed"));
    }
  }

  return (
    <div className="office-app" data-testid="shelter-office">
      <header className="office-top">
        <div>
          <p className="yard-kicker">{t("officeKicker")}</p>
          <h1>{t("officeTitle")}</h1>
          <p className="lead">{t("officeLead")}</p>
        </div>
        <a className="ghost office-back" href={courtyardHref()} data-testid="office-back">
          {t("officeBack")}
        </a>
      </header>

      <div className="office-grid">
        <section className="card">
          <h2>{t("officeAddTitle")}</h2>
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              saveAnimal();
            }}
          >
            <label className="field">{t("fieldName")}
              <input data-testid="field-name" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="field">{t("fieldSpecies")}
              <select
                data-testid="field-species"
                value={species}
                onChange={(event) => setSpecies(event.target.value as Species)}
              >
                <option value="dog">{t("dog")}</option>
                <option value="cat">{t("cat")}</option>
              </select>
            </label>
            <label className="field">{t("fieldAge")}
              <input
                data-testid="field-age"
                type="number"
                min={1}
                max={240}
                value={ageMonths}
                onChange={(event) => setAgeMonths(Number(event.target.value))}
              />
            </label>
            <label className="field">{t("fieldGender")}
              <select data-testid="field-gender" value={gender} onChange={(event) => setGender(event.target.value as "male" | "female")}>
                <option value="female">{t("genderFemale")}</option>
                <option value="male">{t("genderMale")}</option>
              </select>
            </label>
            <label className="field">{t("fieldSize")}
              <select data-testid="field-size" value={size} onChange={(event) => setSize(event.target.value as CoatSize)}>
                <option value="small">{t("sizeSmall")}</option>
                <option value="medium">{t("sizeMedium")}</option>
                <option value="large">{t("sizeLarge")}</option>
              </select>
            </label>
            <label className="field">{t("fieldFur")}
              <select data-testid="field-fur" value={furLength} onChange={(event) => setFurLength(event.target.value as FurLength)}>
                <option value="short">{t("furShort")}</option>
                <option value="medium">{t("furMedium")}</option>
                <option value="long">{t("furLong")}</option>
              </select>
            </label>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <span>{t("fieldColors")}</span>
              <div className="chip-row">
                {COAT_COLORS.map((color) => (
                  <button
                    key={color.id}
                    type="button"
                    data-testid={`color-${color.id}`}
                    className={`chip ${colors.includes(color.id) ? "picked" : ""}`}
                    onClick={() => toggleColor(color.id)}
                  >
                    {color.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ gridColumn: "1 / -1" }}>
              <span>{t("personalityTraits")}</span>
              <div className="chip-row">
                {PERSONALITIES.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={`office-chip-${chip.id}`}
                    className={`chip ${traitsPicked.includes(chip.id) ? "picked" : ""}`}
                    onClick={() => toggleTrait(chip.id)}
                  >
                    {t(chip.label)}
                  </button>
                ))}
              </div>
            </div>
            <label className="field" style={{ gridColumn: "1 / -1" }}>{t("fieldStoryOptional")}
              <textarea
                data-testid="field-story"
                value={story}
                onChange={(event) => setStory(event.target.value)}
                placeholder={t("placeholderStory")}
              />
            </label>
            <label className="field" style={{ gridColumn: "1 / -1" }}>{t("fieldPhoto")}
              <input
                data-testid="field-photo"
                type="file"
                accept="image/*"
                onChange={(event) => void onPhoto(event.target.files?.[0])}
              />
              <span className="meta">{photoName ? t("officePhotoReady", { name: photoName }) : t("officePhotoHint")}</span>
            </label>
            <div style={{ gridColumn: "1 / -1" }}>
              <button className="primary" type="submit" data-testid="btn-save-animal">{t("officeSave")}</button>
            </div>
          </form>
        </section>

        <aside className="card office-preview" data-testid="look-preview">
          <h2>{t("officeLookTitle")}</h2>
          <p className="lead">{t("officeLookLead")}</p>
          <PetSprite breedId={assigned.breedId} pose="sit" coat={assigned.coat} width={128} height={128} />
          <h3 data-testid="look-name">{name.trim() || t("officeUnnamed")}</h3>
          <p className="meta" data-testid="look-breed">{assigned.breedEn}</p>
          <p className="meta" data-testid="look-coat">
            {assigned.coat.colors.map((id) => COAT_COLORS.find((color) => color.id === id)?.label ?? id).join(" / ")}
            {" · "}
            {t(assigned.coat.furLength === "long" ? "furLong" : assigned.coat.furLength === "medium" ? "furMedium" : "furShort")}
          </p>
          <div>
            {labels.length ? labels.map((label) => <span className="badge" key={label}>{label}</span>) : <span className="badge">{t("balanced")}</span>}
          </div>
          <div className="office-look-actions">
            <button
              className="ghost"
              type="button"
              data-testid="btn-reroll-look"
              onClick={() => {
                setOverrideBreedId(null);
                setReroll((value) => value + 1);
              }}
            >
              {t("officeReroll")}
            </button>
          </div>
          <label className="field">{t("officeOverrideBreed")}
            <select
              data-testid="override-breed"
              value={assigned.breedId}
              onChange={(event) => setOverrideBreedId(event.target.value)}
            >
              {breeds.map((breed) => (
                <option key={breed.id} value={breed.id}>{breedLabel(breed)}</option>
              ))}
            </select>
          </label>
          <div className="field">
            <span>{t("officeOverrideColors")}</span>
            <div className="chip-row">
              {COAT_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  data-testid={`override-color-${color.id}`}
                  className={`chip ${(overrideColors ?? lookColors).includes(color.id) ? "picked" : ""}`}
                  onClick={() => {
                    const current = overrideColors ?? lookColors;
                    const next = current.includes(color.id)
                      ? current.filter((item) => item !== color.id)
                      : [...current, color.id].slice(0, 3);
                    setOverrideColors(next.length ? next : current);
                  }}
                >
                  {color.label}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <section className="card office-roster" data-testid="shelter-roster">
        <div className="office-roster-head">
          <h2>{t("officeRosterTitle")}</h2>
          <div className="office-roster-actions">
            <button className="ghost" type="button" data-testid="btn-export-roster" onClick={() => downloadRoster(pets)}>
              {t("officeExport")}
            </button>
            <label className="ghost office-import">
              {t("officeImport")}
              <input
                data-testid="field-import-roster"
                type="file"
                accept="application/json"
                onChange={(event) => void onImport(event.target.files?.[0])}
              />
            </label>
          </div>
        </div>
        <p className="lead">{t("officeRosterLead")}</p>
        {notice && <p className="office-notice" data-testid="office-notice">{notice}</p>}
        {pets.length === 0 ? (
          <p data-testid="office-empty">{t("officeEmpty")}</p>
        ) : (
          <div className="office-roster-list">
            {pets.map((pet) => (
              <article key={pet.id} className="office-roster-card" data-testid={`roster-pet-${pet.id}`} data-name={pet.name}>
                <PetSprite breedId={pet.breedId} pose="sit" coat={pet.coat} width={72} height={72} />
                <div>
                  <strong>{pet.name}</strong>
                  <p className="meta">{pet.breedEn}</p>
                </div>
                <button
                  className="ghost"
                  type="button"
                  data-testid={`remove-pet-${pet.id}`}
                  onClick={() => onChange(pets.filter((item) => item.id !== pet.id))}
                >
                  {t("officeRemove")}
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function blendTraits(story: string, ageMonths: number, chips: PersonalityChip[]): TraitVector {
  const base = extractTraits(story, ageMonths);
  if (!chips.length) return base;
  const next = { ...base };
  for (const chip of chips) {
    const patch = CHIP_TRAITS[chip];
    (Object.keys(patch) as (keyof TraitVector)[]).forEach((key) => {
      const value = patch[key];
      if (value == null) return;
      next[key] = Math.max(0.08, Math.min(0.96, next[key] * 0.45 + value * 0.55));
    });
  }
  return next;
}
