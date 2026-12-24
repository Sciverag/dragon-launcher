import "./DownloadDialog.css";

type DownloadDialogProps = {
  totalGames: number;
  completedAssets: number;
  totalAssets: number;
  error: string | null;
  onClose: () => void;
};

export default function DownloadDialog({
  totalGames,
  completedAssets,
  totalAssets,
  error,
  onClose,
}: DownloadDialogProps) {
  const progress =
    totalAssets > 0
      ? Math.min(100, Math.round((completedAssets / totalAssets) * 100))
      : 0;

  return (
    <div className="download-dialog-backdrop">
      <section
        className="download-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="download-dialog-title"
        aria-describedby="download-dialog-description"
      >
        <div className="download-dialog__header">
          <span className="material-symbols-outlined" aria-hidden="true">
            download
          </span>
          <div>
            <p className="download-dialog__eyebrow">Preparando juego</p>
            <h2 id="download-dialog-title">Descargando assets</h2>
          </div>
        </div>

        <p id="download-dialog-description" className="download-dialog__game">
          {totalGames} {totalGames === 1 ? "juego" : "juegos"}
        </p>

        <div className="download-dialog__progress">
          <div className="download-dialog__progress-label">
            <span>
              {error
                ? "No se pudo completar la descarga"
                : "Descargando assets de los juegos..."}
            </span>
            <span>
              {completedAssets}/{totalAssets}
            </span>
          </div>
          <progress
            value={progress}
            max="100"
            aria-label="Progreso de descarga de assets"
          />
          <p className="download-dialog__percentage">{progress}%</p>
        </div>

        {error ? (
          <>
            <p className="download-dialog__error" role="alert">
              {error}
            </p>
            <div className="download-dialog__actions">
              <button type="button" className="button" onClick={onClose}>
                Cerrar
              </button>
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
