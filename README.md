# FurEver 5-Day Foster

Zero-token virtual foster pet and web sandbox for the Kaggle competition
[PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

A visitor answers five personality questions. A client-side matchmaker
(cosine trait similarity + a PetFinder-schema **Adoption Urgency** model)
pairs them with a shelter dog or cat. The pixel pet lives with them in
**5-day stays**. At Day 5, Day 10, Day 15, and later milestones, the pet
asks to head back — unless the visitor treats them to a simulated **$3 can
of food** and stays **5 more days**. The gift is labeled as a demo payment
and is 100% directed to PetFinder.my / the shelter.

**Operating cost:** $0 LLM tokens, $0 GPU, static hosting only.

## Dual mode, one codebase

| Mode | Command | What judges get |
| --- | --- | --- |
| Static web sandbox | `npm run build` → `dist/` | Zero-install demo on GitHub Pages / Cloudflare Pages |
| Desktop pet | `npm run desktop` | Transparent, frameless, always-on-top Electron window |

Windows packaging config is in `package.json` (`electron-builder --win`).

## Quick start

```bash
npm install
npm run dev          # http://127.0.0.1:5173
npm run build        # static dist/
npm run desktop      # Electron pet + companion UI
python3 -m pip install -r ml/requirements.txt
python3 ml/train_models.py
```

The UI is English throughout.

## What to click (fresh-input path)

1. **Match** — five questions → ranked shelter roster with explainability
   (`94% Soulmate Match · High Shelter Priority`).
2. **Foster** — pat, feed, play, drag, park. Use
   **Fast-Forward → Day 5** to reach the first milestone in under 30 seconds.
3. On the milestone card, either **Treat to a can of food ($3) — Stay +5 more days!**
   or **Send off with love (Graduate)**.
4. After extending, the desk shows `Day 6 / 10` and **Fast-Forward → Day 10**.
5. **Shelter Desk** — type a brand-new pet. Trait NLP and urgency run in the
   browser; you can foster that listing immediately.
6. **Cost & Models** — live urgency features, logistic coefficients, Markov
   behavior weights, and the $0 cost table.

Graduating opens the downloadable Foster Diary, a PetFinder.my profile
placeholder, and a Foster Album stamp. Reaching Day 5 also unlocks the stamp,
even if the visitor keeps extending.

## Sprites

`public/sprites/` holds 72 transparent 256×256 pixel-art PNGs (18 breeds ×
`sit` / `walk` / `happy` / `sleep`) plus `manifest.json`. Mixed Breed and
Domestic Short Hair are listed first.

## ML

See [`ml/README.md`](ml/README.md). `ml/train_models.py` trains on official
`train.csv` when present, otherwise on a PetFinder-schema synthetic table,
then writes `src/ml/modelWeights.json` for browser inference.

Credit PetFinder.my for the Adoption Prediction schema. This repo does not
redistribute the raw Kaggle starter CSVs.

## Simulated payment

The $3 hook is a **competition demo**. No card is charged. Milestone copy:

> Day 5 is here — time for me to head back… Save the price of a cup of coffee ($3) to treat me to a can of food, and I can stay with you for 5 more days!

This repeatable +5-day loop is a voluntary alternative to a forced subscription.

## License

MIT. Pixel sprites in `public/sprites/` are original to this prototype.
