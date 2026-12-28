import { useState } from "react";
import { t } from "../i18n";

interface Props {
  petName: string;
  onRetry: () => void;
  onStay: () => void;
}

export default function DesktopInstallModal({ petName, onRetry, onStay }: Props) {
  const [previewNote, setPreviewNote] = useState(false);

  return (
    <div className="adopt-back desktop-install-back" role="dialog" aria-modal="true" data-testid="desktop-install-modal">
      <div className="adopt-card desktop-install-card">
        <h2>{t("desktopInstallTitle", { petName })}</h2>
        <p className="lead">{t("desktopInstallBody")}</p>
        <div className="desktop-install-actions">
          <button
            className="primary"
            type="button"
            data-testid="btn-desktop-download"
            onClick={() => setPreviewNote(true)}
          >
            {t("desktopInstallDownload")}
          </button>
          {previewNote && (
            <p className="desktop-install-note" data-testid="desktop-install-note">
              {t("desktopInstallPreviewNote")}
            </p>
          )}
          <button className="ghost" type="button" data-testid="btn-desktop-retry" onClick={onRetry}>
            {t("desktopInstallRetry")}
          </button>
          <button className="ghost" type="button" data-testid="btn-desktop-stay" onClick={onStay}>
            {t("desktopInstallStay")}
          </button>
        </div>
      </div>
    </div>
  );
}
