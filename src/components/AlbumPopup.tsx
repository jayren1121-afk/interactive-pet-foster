import { BREEDS, breedLabel } from "../data/breeds";
import { t } from "../i18n";
import { spriteUrl } from "../pet/sprites";

interface Props {
  stamps: string[];
  onClose: () => void;
}

export default function AlbumPopup({ stamps, onClose }: Props) {
  return (
    <div className="adopt-back" role="dialog" aria-modal="true" data-testid="album-popup">
      <div className="adopt-card album-card">
        <div className="modal-head">
          <h2>{t("album")}</h2>
          <button className="ghost" onClick={onClose}>{t("closePopup")}</button>
        </div>
        <p className="lead">{t("albumLead")}</p>
        <div className="album-grid">
          {BREEDS.map((b) => {
            const got = stamps.includes(b.id);
            return (
              <div key={b.id} className={`stamp ${got ? "got" : ""}`}>
                <img className="pixel" src={spriteUrl(b.id, got ? "happy" : "sit")} alt="" />
                <small>{breedLabel(b)}</small>
              </div>
            );
          })}
        </div>
        {stamps.length === 0 && <p className="meta">{t("emptyAlbum")}</p>}
      </div>
    </div>
  );
}
