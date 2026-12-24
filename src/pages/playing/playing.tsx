import { useNavigate, useParams } from "react-router-dom";
import "./playing.css";
import { useContext, useEffect, useState } from "react";
import { ThemeContext } from "../../userContext";
import { useLibraryStore } from "../../stores/libraryStore";
import { navigateWithTransition } from "../../utils/animations";
import { launchGame } from "../../services/gameLauncher";

const PLAYING_SELECTORS = [
  ".playing-container",
  ".icon-playing",
  ".icon-riples",
  ".return-container",
];
const ANIMATION_DURATION = 1000;

export default function Playing() {
  const { icon, logo } = useContext(ThemeContext);
  const { gameId, gameName, gamePlatform } = useParams();
  const orientation = useLibraryStore((state) => state.orientation);
  const naviagte = useNavigate();
  const [hasInitialized, setHasInitialized] = useState<boolean>(false);
  const [iconHasError, setIconHasError] = useState<boolean>(false);
  const [logoHasError, setLogoHasError] = useState<boolean>(false);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const handleNavigation = () => {
    navigateWithTransition(
      PLAYING_SELECTORS,
      () => {
        naviagte("/library", { state: { fromPlaying: true, gameId: gameId } });
      },
      ANIMATION_DURATION,
    );
  };

  useEffect(() => {
    if (!hasInitialized) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasInitialized(true);
      void launchGame(gamePlatform, gameId).catch((error: unknown) => {
        console.error("Failed to launch game:", error);
        setLaunchError(
          error instanceof Error
            ? error.message
            : "No se pudo abrir el juego.",
        );
      });
    }
  }, [gameId, gamePlatform, hasInitialized]);
  return (
    <main className="playing-container">
      {icon && !iconHasError && (
        <>
          <img
            src={icon}
            className={`icon-playing ${orientation}`}
            onError={() => setIconHasError(true)}
          ></img>
          <div className="icon-riples"></div>
        </>
      )}

      <section className="return-container">
        <h1 className="playingnow-text">
          {logo && !logoHasError ? (
            <img
              src={logo}
              className="logo-playing"
              onError={() => {
                setLogoHasError(true);
              }}
            ></img>
          ) : (
            <>{gameName}</>
          )}{" "}
          {launchError ? "no se pudo iniciar." : "se esta ejecutando."}
        </h1>
        {launchError && (
          <p className="launch-error" role="alert">
            {launchError}
          </p>
        )}
        <button onClick={handleNavigation} className="returnTo-button button">
          Volver a la libreria
        </button>
      </section>
    </main>
  );
}
