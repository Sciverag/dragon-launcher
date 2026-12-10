import { useNavigate, useParams } from "react-router-dom";
import "./playing.css";
import { useContext, useEffect, useState } from "react";
import { ThemeContext } from "../../userContext";
import { useLibraryStore } from "../../stores/libraryStore";
import { navigateWithTransition } from "../../utils/animations";

const PLAYING_SELECTORS = [
  ".playing-container",
  ".icon-playing",
  ".icon-riples",
  ".return-container",
];
const ANIMATION_DURATION = 1000;

export default function Playing() {
  const { icon, logo } = useContext(ThemeContext);
  const { gameId, gameName } = useParams();
  const orientation = useLibraryStore((state) => state.orientation);
  const naviagte = useNavigate();
  const [hasInitialized, setHasInitialized] = useState<boolean>(false);
  const [iconHasError, setIconHasError] = useState<boolean>(false);
  const [logoHasError, setLogoHasError] = useState<boolean>(false);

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
      window.location.href = `steam://launch/${gameId}/dialog`;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasInitialized(true);
    }
  }, [hasInitialized, gameId]);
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
          se esta ejecutando.
        </h1>
        <button onClick={handleNavigation} className="returnTo-button button">
          Volver a la libreria
        </button>
      </section>
    </main>
  );
}
