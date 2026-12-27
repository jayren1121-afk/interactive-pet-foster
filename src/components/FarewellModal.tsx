import { useMemo } from "react";
import { t } from "../i18n";
import { spriteUrl } from "../pet/sprites";
import type { FosterSession, ShelterPet } from "../types";

interface Props {
  pet: ShelterPet;
  session: FosterSession;
  mode: "milestone" | "graduate";
  onExtend: () => void;
  onGraduate: () => void;
  onCloseGraduate: () => void;
}

export default function FarewellModal({ pet, session, mode, onExtend, onGraduate, onCloseGraduate }: Props) {
  const receiptId = useMemo(
    () => `FE-${pet.id.toUpperCase()}-${session.startedAt.toString().slice(-6)}-${session.cansGifted}`,
    [pet.id, session.startedAt, session.cansGifted],
  );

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
      ctx.fillText(`${pet.name} · Foster Diary`, 224, 70);
      ctx.font = "18px Nunito, sans-serif";
      ctx.fillText(`Day ${session.day} / ${session.maxDays} · ${session.cansGifted} cans gifted`, 224, 110);
      ctx.fillText(`${session.pets} pats · ${session.feeds} treats · ${session.plays} plays`, 224, 140);
      ctx.fillText(`Trust ${session.trust}/100`, 224, 170);
      ctx.fillText(pet.shelter, 224, 200);
      ctx.font = "16px Nunito, sans-serif";
      wrapText(ctx, pet.storyEn, 40, 250, 560, 22);
      ctx.fillStyle = "#c4653d";
      ctx.fillText("FurEver · PetFinder.my demo", 40, 370);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${pet.id}-foster-diary.png`;
      a.click();
    };
  }

  if (mode === "milestone") {
    return (
      <div className="modal-back" role="dialog" aria-modal="true" data-testid="milestone-modal">
        <div className="modal">
          <h2>{t("milestoneTitle", { day: session.maxDays })}</h2>
          <p>
            <strong>{pet.name}:</strong> {t("milestoneBody", { day: session.maxDays })}
          </p>
          <p>
            <span className="sim-tag">{t("simulated")}</span>
          </p>
          <p className="meta">{t("donateDirect")}</p>
          <div className="milestone-actions">
            <button className="primary" data-testid="btn-extend" onClick={onExtend}>
              {t("extendBtn")}
            </button>
            <button className="ghost" data-testid="btn-graduate" onClick={onGraduate}>
              {t("graduateBtn")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-back" role="dialog" aria-modal="true" data-testid="graduate-modal">
      <div className="modal">
        <div className="modal-head">
          <h2>{t("graduateTitle", { name: pet.name })}</h2>
          <button className="ghost" data-testid="graduate-close" onClick={onCloseGraduate}>{t("close")}</button>
        </div>
        <p>{t("graduateBody", { name: pet.name })}</p>
        <div className="diary">
          <img className="pixel" src={spriteUrl(pet.breedId, "happy")} alt="" width={96} height={96} />
          <h3>{t("diaryTitle")}</h3>
          <p className="meta">{t("shareHint")}</p>
          <p>
            {t("pats")}: {session.pets} · {t("treats")}: {session.feeds} · {t("plays")}: {session.plays} · {t("cans")}: {session.cansGifted} · {t("trust")}: {session.trust}
          </p>
          <ul>
            {session.memories.slice(-6).map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          <button className="ghost" onClick={downloadDiary}>{t("downloadDiary")}</button>
        </div>
        {session.cansGifted > 0 && (
          <div className="receipt" style={{ marginTop: 12 }}>
            <strong>{t("receiptTitle")}</strong>
            <p>{t("receiptBody", { name: pet.name })}</p>
            <p className="mono">{t("receiptId")}: {receiptId}</p>
          </div>
        )}
        <p>
          <a href="https://www.petfinder.my/" target="_blank" rel="noreferrer">
            {t("viewProfile")}
          </a>
          <span className="meta"> — {t("profilePlaceholder")}</span>
        </p>
        <p className="badge ok">{t("stampUnlocked")}</p>
        <div className="controls" style={{ marginTop: 12 }}>
          <button className="primary" data-testid="btn-foster-new" onClick={onCloseGraduate}>{t("startOver")}</button>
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
