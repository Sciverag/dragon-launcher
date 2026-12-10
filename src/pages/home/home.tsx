import { useNavigate } from "react-router-dom";
import { playAnimationSequence, toggleClass } from "../../utils/animations";
import "./home.css";

const SELECTORS_TO_ANIMATE = [".ripple-circles"];
const ANIMATION_DURATION = 1000;

function Home() {
  const navigate = useNavigate();

  function handlePlayButtonClick() {
    playAnimationSequence(SELECTORS_TO_ANIMATE, (selector) => {
      toggleClass(selector, "visible", "");
    });
    setTimeout(() => {
      navigate("/library", { state: { fromHome: true } });
    }, ANIMATION_DURATION);
  }

  return (
    <main className="launcher-shell">
      <section className="launcher-card">
        <div className="launcher-center">
          <button
            type="button"
            className="button play-button"
            onClick={handlePlayButtonClick}
          >
            <span>▶︎</span>
          </button>
          <div className="play-button-riples"></div>
        </div>
      </section>
      <h2 className="start-text">Presiona el botón para empezar</h2>

      <div className="ocean home-ocean">
        <div className="wave"></div>
        <div className="wave"></div>
      </div>

      <div className="ripple-circles">
        <div className="ripple"></div>
        <div className="ripple"></div>
        <div className="ripple"></div>
        <div className="ripple"></div>
      </div>
    </main>
  );
}

export default Home;
