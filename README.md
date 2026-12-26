# FurEver 5-Day Foster

Zero-token virtual foster pet and web sandbox for the Kaggle competition
[PetFinder.my - AI Fur Good](https://www.kaggle.com/competitions/petfinder-ai-fur-good).

A visitor answers five personality questions. A client-side matchmaker
(cosine trait similarity + a PetFinder-schema **Adoption Urgency** model)
pairs them with a shelter dog or cat. The pixel pet lives with them for
**five days**, then says goodbye and offers a simulated **$3 coffee → canned
food** gift, labeled as a demo payment, 100% directed to PetFinder.my / the
shelter.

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

Default language is English. Use **繁體中文** in the header to switch.

## What to click (fresh-input path)

1. **Match** — five questions → ranked shelter roster with explainability
   (`94% Soulmate Match · High Shelter Priority`).
2. **Foster** — pat, feed, play, drag, park. Use
   **Fast-Forward Day 1 → Day 5** to see the farewell card in under 30 seconds.
3. **Shelter Desk** — type a brand-new pet. Trait NLP and urgency run in the
   browser; you can foster that listing immediately.
4. **Cost & Models** — live urgency features, logistic coefficients, Markov
   behavior weights, and the $0 cost table.

The Day 5 card includes the simulated donation, a gratitude receipt, a
PetFinder.my profile placeholder, a downloadable diary card, and a Foster
Album stamp.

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

The $3 hook is a **competition demo**. No card is charged. Copy on the card:

- EN: Save the price of a cup of coffee ($3) — treat [Name] to a can of food!
- 繁中: 省下一杯咖啡的錢，送牠一個罐罐

## License

MIT. Pixel sprites in `public/sprites/` are original to this prototype.
