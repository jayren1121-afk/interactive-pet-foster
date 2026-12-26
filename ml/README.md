# FurEver ML pipeline

Reproducible, zero-token models for the **FurEver 5-Day Foster** prototype
(Kaggle *PetFinder.my - AI Fur Good*).

## What is trained

| Model | Role in the product | Why it is here |
| --- | --- | --- |
| Adoption Urgency | `P(AdoptionSpeed ≥ 3)` — pets that historically wait more than 30 days | Shelter priority in the matchmaker and Tab 4 transparency |
| Compatibility ranker | Cosine similarity of quiz traits vs pet traits | Soulmate match %, no LLM |

The deployed urgency model is **standardized logistic regression**. Gradient
boosting is trained as the tuned comparison. Logistic weights export to
`src/ml/modelWeights.json` and run in the browser.

## Data

The script looks for the official PetFinder.my Adoption Prediction table:

- `$PETFINDER_TRAIN_CSV`
- `ml/data/train.csv`
- `/kaggle/input/petfinder-adoption-prediction/train/train.csv`
- `/kaggle/input/petfinder-ai-fur-good/petfinder-adoption-prediction/train/train.csv`

If none of those files exist, it synthesizes a **PetFinder-schema** table
(same columns: `Type`, `Age`, `Breed1`, `Breed2`, `Vaccinated`, `Dewormed`,
`Sterilized`, `Health`, `Fee`, `PhotoAmt`, `VideoAmt`, `Quantity`,
`MaturitySize`, `FurLength`, `Description`, `AdoptionSpeed`) with published
shelter priors: older, mixed-breed, injured, poorly photographed, and
higher-fee listings wait longer.

**Do not commit the raw Kaggle starter CSVs.** Competition rules allow a
small demo subset with credit to PetFinder.my, and forbid offering the raw
datasets for download.

## Run locally

```bash
python3 -m pip install -r ml/requirements.txt
python3 ml/train_models.py
```

Outputs:

- `src/ml/modelWeights.json` — drop-in browser weights
- `ml/artifacts/metrics.json` — CV metrics and error analysis

## Kaggle Notebook

1. New notebook on *PetFinder.my - AI Fur Good*.
2. Add the starter dataset `petfinder-adoption-prediction`.
3. Copy `ml/train_models.py` into the notebook (or `%run` it).
4. The official `train.csv` path is detected automatically.
5. Attach the printed CV table, error analysis, and exported JSON.

## Feature engineering

Urgency features (all derivable from a shelter form, no paid vision/NLP API):

- `age_months`, `senior` (≥ 84 months), `young` (≤ 4 months)
- `is_dog`, `is_mixed` (mixed/domestic breed ids or `Breed2 > 0`)
- `vaccinated_yes`, `dewormed_yes`, `sterilized_yes`
- `health_issue`, `serious_injury`
- `fee`, `photo_amt`, `video_amt`, `quantity`, `desc_len`
- `maturity_large`, `fur_long`

The web app then blends model probability with `daysWaiting` (capped at 90)
so newly listed shelter pets with a long kennel stay still surface.

## Compatibility

Five quiz answers become a 6-d trait vector
(`energy`, `affection`, `calm`, `independence`, `play`, `shyness`).
Each roster pet has the same vector from personality + story NLP.
Match score:

```
compat  = cosine(user, pet)
urgency = blend(model_p, days_waiting)
score   = 0.73 * compat + 0.27 * urgency   # minus species mismatch
```

The ranker is evaluated on synthetic users (Hit@3 vs random, NDCG@5).

## Cost

Training is CPU-only and finishes in seconds. Inference is a dot product in
JavaScript. There is no hosted model endpoint.
