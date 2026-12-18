import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useParams, useNavigate } from "react-router-dom";
import type {
  game_detail,
  SteamPlayerAchievementsResponse,
} from "../../types/game";
import axios from "axios";
import "./game.css";
import { useLibraryStore } from "../../stores/libraryStore";
import { useAuthStore } from "../../stores/authStore";
import VideoPlayer from "../../components/VideoPlayer/VideoPlayer";
import { ThemeContext } from "../../userContext";
import Achievements from "../../components/Achievements/Achievements";
import { createPortal } from "react-dom";
import {
  getGameDetails,
  getGameAssets,
  getSteamPlayerAchievements,
  hasValidSteamAchievements,
} from "../../services/gameService";
import {
  calculateTotalXpFromStoredAchievements,
  getLevelProgress,
  saveAchievementSnapshot,
} from "../../utils/leveling";
import {
  ensureMinimumBrightness,
  extractDominantColor,
  enlightenColor,
} from "../../utils/colors";
import {
  toggleClass,
  removeClasses,
} from "../../utils/animations";

const ANIMATION_DURATION = 1000;
const ACHIEVEMENT_ANIMATION_DELAY = 100;
const ESCAPE_KEY = "Escape";
const STEAM_PLATFORM = "Steam";
const DEFAULT_BACKGROUND_COLOR = "#8B4513";

const ACHIEVEMENT_TIERS = {
  NEUTRAL: { min: 0, max: 0, tier: "neutral" },
  BRONZE: { min: 1, max: 40, tier: "bronce" },
  SILVER: { min: 41, max: 80, tier: "plata" },
  GOLD: { min: 81, max: 99, tier: "oro" },
  PLATINUM: { min: 100, max: 100, tier: "platino" },
} as const;

const SELECTORS_TO_ANIMATE = [
  ".game-container",
  ".name-game-detail",
  ".logo-game-detail",
  ".secondary-info-container",
  ".game-buttons-container",
  ".description-container",
  ".achievprogr-container",
  ".video-container",
];

const playForwardTransitionAnimations = (orientation: "grid" | "list") => {
  SELECTORS_TO_ANIMATE.forEach((selector) => {
    toggleClass(selector, "reverse-animation", "");
    
    if (selector === ".game-container") {
      toggleClass(selector, "hidden", "");
      setTimeout(() => removeClasses(selector, "hidden"), 1);
    } else if (selector === ".name-game-detail" || selector === ".logo-game-detail") {
      removeClasses(selector, "to-trophy");
      if (orientation === "grid") {
        toggleClass(selector, "grid", "");
      }
    }
  });
};

const playReverseTransitionAnimations = () => {
  SELECTORS_TO_ANIMATE.forEach((selector) => {
    removeClasses(selector, "reverse-animation");
  });

  toggleClass(".game-container", "hidden", "");
  setTimeout(() => removeClasses(".game-container", "hidden"), 1);
};

const playPlayPressedAnimations = () => {
  playForwardTransitionAnimations("grid");
  toggleClass(".name-game-detail", "grid", "");
  toggleClass(".logo-game-detail", "grid", "");
};

const playShowTrophyAnimations = () => {
  playForwardTransitionAnimations("list");
  toggleClass(".name-game-detail", "to-trophy", "");
  removeClasses(".name-game-detail", "reverse-animation", "grid");
  toggleClass(".logo-game-detail", "to-trophy", "");
  removeClasses(".logo-game-detail", "reverse-animation", "grid");
  removeClasses(".achievprogr-container", "reverse-animation");
  toggleClass(".achievprogr-container", "cancel-animation", "");
};

const playShowTrophyReverseAnimations = () => {
  playReverseTransitionAnimations();
  toggleClass(".name-game-detail", "to-trophy", "");
  toggleClass(".name-game-detail", "reverse-animation", "");
  toggleClass(".logo-game-detail", "to-trophy", "");
  toggleClass(".logo-game-detail", "reverse-animation", "");
  removeClasses(".achievprogr-container", "reverse-animation");
  toggleClass(".achievprogr-container", "cancel-animation", "");
};

const getUrlForPlatform = (
  platform: string | undefined,
  gameId: string | undefined,
): string | null => {
  if (!gameId) return null;
  switch (platform) {
    case "Epic":
      return `/api/epic/games/${gameId}`;
    default:
      return `/api/games/${gameId}`;
  }
};

const extractGameDetails = (
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  gameData: any,
  resolvedBackground: string,
  playedMinutes?: number,
) => {
  const firstMovie = gameData.movies?.[0];
  const trailerUrl =
    firstMovie?.hls_h264 ?? firstMovie?.dash_h264 ?? firstMovie?.dash_av1 ?? "";

  return {
    id: gameData.steam_appid as string,
    name: gameData.name as string,
    background: resolvedBackground,
    description: gameData.detailed_description,
    developer: gameData.developers?.join(", ") || "",
    genres:
      gameData.genres?.map(
        (genre: { description: string }) => genre.description,
      ) ?? [],
    release: gameData.release_date.date,
    played_time: formatPlayedTime(playedMinutes),
    trailer: trailerUrl,
    trailerPoster: firstMovie?.thumbnail || "",
    achievements: gameData.achievements,
  };
};

const calculateAchievementPercent = (
  playerAchievements: number,
  totalAchievements: number,
): number =>
  totalAchievements
    ? Math.min(100, Math.round((playerAchievements / totalAchievements) * 100))
    : 0;

const getAchievementTier = (percent: number): string => {
  for (const tier of Object.values(ACHIEVEMENT_TIERS)) {
    if (percent >= tier.min && percent <= tier.max) {
      return tier.tier;
    }
  }
  return "neutral";
};

const formatPlayedTime = (minutes?: number): string => {
  if (minutes === undefined || minutes === null) {
    return "Sin datos";
  }

  const totalMinutes = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(totalMinutes / 60);
  const remainingMinutes = totalMinutes % 60;

  if (hours === 0) {
    return `${remainingMinutes} min`;
  }

  if (remainingMinutes === 0) {
    return `${hours} h`;
  }

  return `${hours} h ${remainingMinutes} min`;
};

function Game() {
  const { logo, background } = useContext(ThemeContext) as {
    logo: string;
    background: string;
  };
  const { gameId, gamePlatform } = useParams();
  const orientation = useLibraryStore((state) => state.orientation);
  const libraryGames = useLibraryStore((state) => state.games);
  const updateUser = useAuthStore((state) => state.updateUser);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [game, setGame] = useState<game_detail | null>(null);
  const [playerAchievements, setPlayerAchievements] = useState<number>(0);
  const [playerAchievementData, setPlayerAchievementData] =
    useState<SteamPlayerAchievementsResponse | null>(null);
  const [dominantColor, setDominantColor] = useState<string>(
    DEFAULT_BACKGROUND_COLOR,
  );
  const [logoHasError, setLogoHasError] = useState<boolean>(false);
  const [showAchievements, setShowAchievements] = useState<boolean>(false);
  const [gameHasReleased, setGameHasReleased] = useState<boolean>(true);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const hasInitialized = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    containerRef.current?.focus();
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === ESCAPE_KEY) {
      event.preventDefault();
      if (showAchievements) {
        setShowAchievements(false);
        playShowTrophyReverseAnimations();
        containerRef.current?.focus();
        return;
      }
      handleNavigationChange();
    }
  };

  const handleExtractDominantColor = useCallback(async (imageUrl: string) => {
    try {
      const color = await extractDominantColor.extract(imageUrl);
      if (color) {
        const brightColor = ensureMinimumBrightness(color);
        setDominantColor(brightColor);
      }
    } catch (error) {
      console.error("Failed to extract dominant color:", error);
    }
  }, []);

  const handleFetchAchievements = useCallback(
    async (gameIdParam: string) => {
      try {
        const playerStats = await getSteamPlayerAchievements(gameIdParam);
        setPlayerAchievementData(playerStats);
        setPlayerAchievements(playerStats.unlockedCount);

        const normalizedGameId = String(gameIdParam);
        if (typeof window !== "undefined") {
          try {
            saveAchievementSnapshot(normalizedGameId, playerStats.achievements);
            const nextXp = calculateTotalXpFromStoredAchievements();
            const nextLevelProgress = getLevelProgress(nextXp);
            updateUser({ xp: nextXp, level: nextLevelProgress.level });
          } catch (storageError) {
            console.error("Failed to persist achievement XP:", storageError);
          }
        }
      } catch (error) {
        console.error("Failed to fetch player achievements:", error);
        setPlayerAchievementData(null);
        setPlayerAchievements(0);
      }
    },
    [updateUser],
  );

  const handlePlayPressed = () => {
    playPlayPressedAnimations();
    setTimeout(() => {
      navigate(`/playing/${gameId}/${game?.name}/${gamePlatform}`);
    }, ANIMATION_DURATION);
  };

  const handleNavigationChange = () => {
    if (showAchievements) {
      setShowAchievements(false);
      return;
    }
    playForwardTransitionAnimations(orientation);
    setTimeout(() => {
      navigate("/library", { state: { fromGame: true, gameId: gameId } });
    }, ANIMATION_DURATION);
  };

  const handleShowThrophy = () => {
    playShowTrophyAnimations();
    setTimeout(() => {
      setShowAchievements(true);
      containerRef.current?.focus();
    }, ACHIEVEMENT_ANIMATION_DELAY);
  };

  const fetchGameDetails = useCallback(async () => {
    try {
      if (!gameId) {
        return;
      }

      const url = getUrlForPlatform(gamePlatform, gameId);
      const gameData =
        gamePlatform === STEAM_PLATFORM
          ? await getGameDetails(gameId)
          : url
            ? (await axios.get(url)).data[gameId].data
            : null;

      if (!gameData) {
        return;
      }

      const selectedGame = libraryGames.find(
        (entry) => String(entry.id) === String(gameId),
      );

      let resolvedBackground =
        background ||
        (typeof gameData.background_raw === "string"
          ? gameData.background_raw
          : typeof gameData.background === "string"
            ? gameData.background
            : typeof gameData.header_image === "string"
              ? gameData.header_image
              : "");
      if (!resolvedBackground && gameId && gamePlatform) {
        try {
          const assets = await getGameAssets(gameId, gamePlatform);
          resolvedBackground = assets.background ?? "";
        } catch {
          resolvedBackground = "";
        }
      }

      setGameHasReleased(gameData.release_date?.coming_soon === false);
      setIsInstalled(selectedGame?.isLocal ?? false);

      const gameDetails = extractGameDetails(
        gameData,
        resolvedBackground,
        selectedGame?.played_minutes,
      );
      setGame(gameDetails);

      if (gameDetails.background) {
        handleExtractDominantColor(gameDetails.background);
      }

      if (
        gamePlatform === STEAM_PLATFORM &&
        gameId
      ) {
        await handleFetchAchievements(gameId);
      }
    } catch (error) {
      console.error("Failed to fetch game details:", error);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    background,
    gameId,
    gamePlatform,
    handleExtractDominantColor,
    libraryGames,
  ]);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    fetchGameDetails();
  }, [fetchGameDetails]);

  const hasValidAchievements =
    hasValidSteamAchievements(game?.achievements) ||
    (playerAchievementData?.totalCount ?? 0) > 0;

  const totalAchievements =
    playerAchievementData?.totalCount ?? game?.achievements?.total ?? 0;

  const achievementPercent = calculateAchievementPercent(
    playerAchievements,
    totalAchievements,
  );

  const playerAchievementQuality = getAchievementTier(achievementPercent);

  return (
    <main
      ref={containerRef}
      tabIndex={0}
      onClick={() => containerRef.current?.focus()}
      onKeyDown={handleKeyDown}
      aria-label="gameContainer"
      className="game-container"
    >
      <section className="game-details-container">
        {logo && !logoHasError ? (
          <img
            src={logo}
            className={`logo-game-detail ${orientation}`}
            onError={() => setLogoHasError(true)}
          ></img>
        ) : (
          <h1 className={`name-game-detail ${orientation}`}>{game?.name}</h1>
        )}
        <section className="secondary-info-container">
          <div className="developer-info">
            <h1>{game?.developer}</h1>
            <p>{game?.release}</p>
          </div>
          <div className="time-info">
            <h1>Tiempo Jugado</h1>
            <p>{game?.played_time}</p>
          </div>
          <div className="genre-info">
            {game?.genres.map((genre, index) => (
              <p className={`genre`} key={index}>
                {genre}
              </p>
            ))}
          </div>
        </section>
        <section className="game-buttons-container">
          {gameHasReleased && (
            <button onClick={handlePlayPressed} className="button">
              {isInstalled ? <>Jugar</> : <>Instalar</>}
            </button>
          )}
          {hasValidAchievements && (
            <button onClick={handleShowThrophy} className="button">
              <span className="material-symbols-outlined">trophy</span>
            </button>
          )}
          <button className="button">
            <span className="material-symbols-outlined">image</span>
          </button>
          <button className="button" onClick={() => navigate("/settings")}>
            <span className="material-symbols-outlined">settings</span>
          </button>
        </section>
        <div
          className="description-container"
          dangerouslySetInnerHTML={{ __html: game?.description ?? "" }}
        ></div>
      </section>
      <section className="miscelania-container">
        {hasValidAchievements && (
          <div className="achievprogr-container">
            <div className="achievement-info">
              <span
                className={`material-symbols-outlined achievement-info__trophy achievement-info__trophy--${playerAchievementQuality}`}
              >
                trophy
              </span>
              <p className="achievement-count">
                {playerAchievements} / {totalAchievements}
              </p>
            </div>
            <div
              className="progress-bar"
              role="progressbar"
              aria-valuenow={playerAchievements}
              aria-valuemax={totalAchievements}
              aria-valuetext={`${achievementPercent}% completado`}
            >
              <div
                className="progress-bar__fill"
                style={{
                  width: `${achievementPercent}%`,
                  background: `linear-gradient(to right, ${enlightenColor.enlighten(dominantColor, 20)}, ${dominantColor})`,
                }}
              />
            </div>
          </div>
        )}

        {game?.trailer && (
          <VideoPlayer
            videoUrl={game.trailer}
            videoPoster={game.trailerPoster}
            gameBackground={game.background}
            accentColor={dominantColor}
          />
        )}
      </section>
      {showAchievements &&
        createPortal(
          <Achievements
            achievements={playerAchievementData?.achievements ?? []}
            gameId={gameId}
            gameName={game?.name}
          />,
          document.body,
        )}
    </main>
  );
}

export default Game;
