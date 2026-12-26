import { useMemo, useState } from "react";
import { t } from "../i18n";
import { spriteUrl } from "../pet/sprites";
import type { FosterSession, Lang, ShelterPet } from "../types";

interface Props {
  lang: Lang;
  pet: ShelterPet;
  session: FosterSession;
  onClose: () => void;
  onDonate: () => void;
}

export default function FarewellModal({ lang, pet, session, onClose, onDonate }: Props) {
  const name = lang === "zh" ? pet.nameZh : pet.name;
  const [receipt, setReceipt] = useState(session.donated);
  const receiptId = useMemo(() => `FE-${pet.id.toUpperCase()}-${session.startedAt.toString().slice(-6)}`, [pet.id, session.startedAt]);

  function downloadDiary() {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#fbf4e8";
    ctx.fillRect(0, 0, 640, 400);
    ctx.fillStyle = "#1b2433";
    ctx.fillRect(24, 24, 180, 180);
    const img = new Image();
    img.src = spriteUrl(pet.breedId, "happy");
    img.onload = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 40, 40, 148, 148);
      ctx.fillStyle = "#3c3028";
      ctx.font = "bold 28px Nunito, sans-serif";
      ctx.fillText(`${name} · 5-Day Foster`, 224, 70);
      ctx.font = "18px Nunito, sans-serif";
      ctx.fillText(`${session.pets} pats · ${session.feeds} treats · ${session.plays} plays`, 224, 110);
      ctx.fillText(`Trust ${session.trust}/100`, 224, 140);
      ctx.fillText(lang === "zh" ? pet.shelterZh : pet.shelter, 224, 170);
      ctx.font = "16px Nunito, sans-serif";
      const story = lang === "zh" ? pet.storyZh : pet.storyEn;
      wrapText(ctx, story, 40, 240, 560, 22);
      ctx.fillStyle = "#c4653d";
      ctx.fillText("FurEver · PetFinder.my demo", 40, 370);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${pet.id}-foster-diary.png`;
      a.click();
    };
  }

  return (
    <div className="modal-back" role="dialog" aria-modal="true" data-testid="farewell-modal">
      <div className="modal">
        <div className="modal-head">
          <h2>{t(lang, "farewellTitle")}</h2>
          <button className="ghost" onClick={onClose}>{t(lang, "close")}</button>
        </div>
        <p>
          <strong>{name}:</strong> {t(lang, "farewellBody")}
        </p>
        <div className="diary">
          <img className="pixel" src={spriteUrl(pet.breedId, "happy")} alt="" width={96} height={96} />
          <h3>{t(lang, "diaryTitle")}</h3>
          <p className="meta">{t(lang, "shareHint")}</p>
          <p>
            {t(lang, "pats")}: {session.pets} · {t(lang, "treats")}: {session.feeds} · {t(lang, "plays")}: {session.plays} · {t(lang, "trust")}: {session.trust}
          </p>
          <ul>
            {session.memories.slice(-5).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <button className="ghost" onClick={downloadDiary}>{t(lang, "downloadDiary")}</button>
        </div>
        <p style={{ marginTop: 16 }}>
          <span className="sim-tag">{t(lang, "simulated")}</span>
        </p>
        <p>
          <strong>{lang === "zh" ? t(lang, "coffeeCta") : t(lang, "coffeeCta", { name })}</strong>
        </p>
        <p className="meta">{t(lang, "coffeeZhNote")}</p>
        <p className="meta">{t(lang, "donateDirect")}</p>
        {!receipt ? (
          <button
            className="primary"
            data-testid="btn-donate"
            onClick={() => {
              onDonate();
              setReceipt(true);
            }}
          >
            {t(lang, "donateBtn")}
          </button>
        ) : (
          <div className="receipt">
            <strong>{t(lang, "receiptTitle")}</strong>
            <p>{t(lang, "receiptBody", { name })}</p>
            <p className="mono">{t(lang, "receiptId")}: {receiptId}</p>
          </div>
        )}
        <p>
          <a href="https://www.petfinder.my/" target="_blank" rel="noreferrer">
            {t(lang, "viewProfile")}
          </a>
          <span className="meta"> — {t(lang, "profilePlaceholder")}</span>
        </p>
        <p className="badge ok">{t(lang, "stampUnlocked")}</p>
        <div className="controls" style={{ marginTop: 12 }}>
          <button className="ghost" data-testid="farewell-close" onClick={onClose}>{t(lang, "close")}</button>
        </div>
      </div>
    </div>
  );
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
  const chars = text.split("");
  let line = "";
  let yy = y;
  for (const ch of chars) {
    const test = line + ch;
    if (ctx.measureText(test).width > maxWidth) {
      ctx.fillText(line, x, yy);
      line = ch;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  ctx.fillText(line, x, yy);
}
