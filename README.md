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

The rendered UI is currently **Taiwan Traditional Chinese** for review (`LOCALE = "zh"` in `src/i18n.ts` and `electron/locale.cjs`). Flip both constants to `"en"` to restore the English Kaggle UI. English strings stay in the locale tables.

## What to click (fresh-input path)

1. **配對測驗** — five questions → ranked shelter roster with explainability.
2. **寄養桌寵** — 摸摸牠, 餵零食, 一起玩, drag, 停靠角落. Use
   **快轉 → 第 5 天** to reach the first milestone in under 30 seconds.
3. On the milestone card, either **請牠吃一個罐罐（$3）— 再多待 5 天！**
   or **溫柔送牠畢業（領取寄養日記卡）**.
4. After extending, the desk shows `第 6 / 10 天` and **快轉 → 第 10 天**.
5. **收容所建檔** — type a brand-new pet. Trait NLP and urgency run in the
   browser; you can foster that listing immediately.
6. **成本與模型** — live urgency features, logistic coefficients, Markov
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

> 第 5 天到了，我差不多要回去了……省下一杯咖啡的錢（$3），請我吃一個罐罐，我就能再陪你多待 5 天！

This repeatable +5-day loop is a voluntary alternative to a forced subscription.

## License

MIT. Pixel sprites in `public/sprites/` are original to this prototype.
