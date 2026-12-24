import type { Update } from "@tauri-apps/plugin-updater";
import "./UpdateDialog.css";

type UpdateDialogProps = {
  update: Pick<Update, "version" | "currentVersion" | "body">;
  isDownloading: boolean;
  progress: number | null;
  error: string | null;
  onDownload: () => void;
  onReject: () => void;
};

export default function UpdateDialog({
  update,
  isDownloading,
  progress,
  error,
  onDownload,
  onReject,
}: UpdateDialogProps) {
  const changelog =
    update.body
      ?.trim()
      .replace(/^##\s+changelog\s*(?:\r?\n|$)/i, "")
      .trim() || "No hay notas de versión disponibles.";

  return (
    <div className="update-dialog-backdrop">
      <section
        className="update-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-dialog-title"
        aria-describedby="update-dialog-description"
      >
        <div className="update-dialog__header">
          <span className="material-symbols-outlined" aria-hidden="true">
            system_update
          </span>
          <div>
            <p className="update-dialog__eyebrow">Nueva actualización</p>
            <h2 id="update-dialog-title">Dragon Launcher {update.version}</h2>
          </div>
        </div>

        <p id="update-dialog-description" className="update-dialog__version">
          Versión actual: {update.currentVersion}
        </p>

        <div className="update-dialog__changelog">
          <h3>Changelog</h3>
          <p>{changelog}</p>
        </div>

        {isDownloading ? (
          <div className="update-dialog__progress">
            <div className="update-dialog__progress-label">
              <span>Descargando actualización...</span>
              {progress !== null ? <span>{Math.round(progress)}%</span> : null}
            </div>
            <progress
              value={progress ?? undefined}
              max="100"
              aria-label="Progreso de descarga"
            />
          </div>
        ) : null}

        {error ? (
          <p className="update-dialog__error" role="alert">
            {error}
          </p>
        ) : null}

        <div className="update-dialog__actions">
          <button
            type="button"
            className="secondary-button"
            onClick={onReject}
            disabled={isDownloading}
          >
            Rechazar
          </button>
          <button
            type="button"
            className="button update-dialog__download"
            onClick={onDownload}
            disabled={isDownloading || Boolean(error)}
          >
            {isDownloading ? "Descargando..." : "Descargar actualización"}
          </button>
        </div>
      </section>
    </div>
  );
}
