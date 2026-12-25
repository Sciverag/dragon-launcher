import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./LibraryGames.css";
import type { game } from "../../types/game";
import LibraryCard, {
  type TrackAssetDownload,
} from "../LibraryCard/LibraryCard";
import { ThemeContext } from "../../userContext";
import { useLibraryStore } from "../../stores/libraryStore";

const HORIZONTAL_GAME_LIMIT = 15;
type OrientationCard = "grid" | "list";

interface LibraryGamesProps {
  libraryOrientation: "grid" | "list";
  searchQuery: string;
  games: game[];
  onAssetDownload?: TrackAssetDownload;
  onAssetSettled?: () => void;
}

export default function LibraryGames({
  libraryOrientation,
  searchQuery,
  games,
  onAssetDownload,
  onAssetSettled,
}: LibraryGamesProps) {
  const location = useLocation();
  const isLibraryRoute = location.pathname === "/library";
  const lastSelId = (location.state as { gameId?: number })?.gameId ?? null;
  const { logo } = useContext(ThemeContext) as {
    logo: string;
  };
  const [selectedIndexState, setSelectedIndexState] = useState(0);
  const [selectedOrientationCard, setSelectedOrientationCard] =
    useState<OrientationCard | null>(null);
  const [, setSelectedGameId] = useState<string | number | null>(lastSelId);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [isHoverSelectionEnabled, setIsHoverSelectionEnabled] =
    useState(true);
  const [hasInitialized, setHasInitialized] = useState<boolean>(false);
  const [logoHasError, setLogoHasError] = useState<boolean>(false);
  const [themeSyncTick, setThemeSyncTick] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gamesListRef = useRef<HTMLUListElement | null>(null);
  const hasNotifiedAssetRef = useRef(false);
  const navigate = useNavigate();
  const setOrientation = useLibraryStore((state) => state.setOrientation);
  const fromGame =
    (location.state as { fromGame?: boolean } | null)?.fromGame ?? false;
  const [cancelAnimation, setCancelAnimation] = useState(fromGame);
  const notifyAssetSettled = useCallback(() => {
    if (hasNotifiedAssetRef.current) {
      return;
    }

    hasNotifiedAssetRef.current = true;
    onAssetSettled?.();
  }, [onAssetSettled]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedGameId(lastSelId);
  }, [lastSelId]);
  useEffect(() => {
    if (!fromGame) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setCancelAnimation(true);
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [fromGame]);

  useEffect(() => {
    if (cancelAnimation) {
      setTimeout(() => {
        setCancelAnimation(false);
      }, 1000);
    }
  }, [cancelAnimation]);

  const filteredGames = games.filter((game) =>
    game.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const hasMoreGames = filteredGames.length > HORIZONTAL_GAME_LIMIT;
  const loadOrder = useMemo(() => {
    const orderedIndexes = filteredGames.map((_, index) => index);

    const priorityIndex = filteredGames.findIndex(
      (game) => game.id == lastSelId,
    );

    if (priorityIndex > 0) {
      orderedIndexes.sort((a, b) => {
        const distanceA = Math.abs(a - priorityIndex);
        const distanceB = Math.abs(b - priorityIndex);
        return distanceA - distanceB;
      });
      orderedIndexes.splice(priorityIndex, 1);
      orderedIndexes.unshift(priorityIndex);
    }

    return orderedIndexes;
  }, [filteredGames, lastSelId]);

  const loadRankByIndex = useMemo(() => {
    const rankMap = new Map<number, number>();

    loadOrder.forEach((index, rank) => {
      rankMap.set(index, rank);
    });

    return rankMap;
  }, [loadOrder]);

  const [loadStep, setLoadStep] = useState(0);

  const handleSelectedChange = () => {
    setLogoHasError(false);
    setThemeSyncTick((current) => current + 1);
    const game_logo = document.querySelector(".game-logo");
    const game_name = document.querySelector(".game-name");
    if (game_logo) {
      game_logo.classList.add("hidden");
      setTimeout(() => {
        game_logo.classList.remove("hidden");
      }, 1);
    }

    if (game_name) {
      game_name.classList.add("hidden");
      setTimeout(() => {
        game_name.classList.remove("hidden");
      }, 1);
    }
  };

  const animateOrientationChange = () => {
    const games_list = document.querySelector(".games-list");
    if (games_list) {
      games_list.classList.add("hidden");
      setTimeout(() => {
        games_list.classList.remove("hidden");
      }, 1);
    }
  };

  const playPlatingAnimations = () => {
    playTransitionAnimations();
    const game_logo = document.querySelector(".game-logo");
    const game_name = document.querySelector(".game-name");
    if (game_logo) {
      game_logo.classList.add("reverse-animation");
      game_logo.classList.add("hidden");
      setTimeout(() => {
        game_logo.classList.remove("hidden");
      }, 1);
    }
    if (game_name) {
      game_name.classList.add("reverse-animation");
      game_name.classList.add("hidden");
      setTimeout(() => {
        game_logo?.classList.remove("hidden");
      }, 1);
    }
  };

  const playTransitionAnimations = () => {
    const library_header = document.querySelector(".library-header");
    if (library_header) {
      library_header.classList.add("reverse-animation");
      library_header.classList.add("hidden");
      setTimeout(() => {
        library_header.classList.remove("hidden");
      }, 1);
    }
    const games_list = document.querySelector(".games-list");
    if (games_list) {
      games_list.classList.add("reverse-animation");
      games_list.classList.add("hidden");
      setTimeout(() => {
        games_list.classList.remove("hidden");
      }, 1);
    }
    const scroll_buttons = document.querySelectorAll(".scroll-button");
    if (scroll_buttons) {
      scroll_buttons.forEach((scroll_button) => {
        scroll_button.classList.add("reverse-animation");
        scroll_button.classList.add("hidden");
        setTimeout(() => {
          scroll_button.classList.remove("hidden");
        }, 1);
      });
    }
    const library_ocean = document.querySelector(".library-ocean");
    if (library_ocean) {
      library_ocean.classList.add("reverse-animation");
      library_ocean.classList.add("hidden");
      setTimeout(() => {
        library_ocean.classList.remove("hidden");
      }, 1);
    }
    const game_button = document.querySelector(".game-button");
    if (game_button) {
      game_button.classList.add("reverse-animation");
      game_button.classList.add("hidden");
      setTimeout(() => {
        game_button.classList.remove("hidden");
      }, 1);
    }
  };

  const handlePlay = () => {
    playPlatingAnimations();
    setTimeout(() => {
      navigate(
        `/playing/${filteredGames[activeIndex].id}/${filteredGames[activeIndex].name}/${filteredGames[activeIndex].platform}`,
      );
    }, 1000);
  };

  const handleGamePageNav = (clickedIndex: number) => {
    const targetGame = filteredGames[clickedIndex];

    if (!targetGame) {
      return;
    }

    setSelectedIndexState(clickedIndex);
    setSelectedGameId(targetGame.id);
    playTransitionAnimations();
    setTimeout(() => {
      navigate(`/game/${targetGame.id}/${targetGame.platform}`);
    }, 1000);
  };

  const handleOrientationChange = (orientation: "grid" | "list") => {
    if (
      orientation === "list" &&
      selectedIndexState >= HORIZONTAL_GAME_LIMIT
    ) {
      const firstVisibleGame = filteredGames[0];
      setSelectedIndexState(0);
      setSelectedGameId(firstVisibleGame?.id ?? null);
    }

    setSelectedOrientationCard(null);
    setOrientation(orientation);
  };

  const handleOrientationCardKeyDown = (
    event: KeyboardEvent<HTMLLIElement>,
    orientation: "grid" | "list",
  ) => {
    if (event.key !== "Enter" && event.key !== " ") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    handleOrientationChange(orientation);
  };

  const handleGameHoverChange = (index: number | null) => {
    if (index !== null) {
      setIsHoverSelectionEnabled(true);
    }

    setHoveredIndex(index);
  };

  const handleOrientationCardHover = (orientation: OrientationCard) => {
    setSelectedOrientationCard(orientation);
    setIsHoverSelectionEnabled(false);
    setHoveredIndex(null);
  };

  const selectLeftGame = (includeOrientationCard = false) => {
    setIsHoverSelectionEnabled(false);
    setHoveredIndex(null);

    if (includeOrientationCard && selectedOrientationCard === "grid") {
      setSelectedOrientationCard(null);
      const previousIndex = Math.min(
        selectedIndex,
        Math.min(filteredGames.length - 1, HORIZONTAL_GAME_LIMIT - 1),
      );
      setSelectedIndexState(previousIndex);
      setSelectedGameId(filteredGames[previousIndex]?.id ?? null);
      return;
    }

    if (
      includeOrientationCard &&
      libraryOrientation === "grid" &&
      selectedIndex === 0
    ) {
      setSelectedOrientationCard("list");
      return;
    }

    setSelectedOrientationCard(null);
    const nextIndex = Math.max(selectedIndex - 1, 0);

    if (nextIndex === selectedIndex) {
      return;
    }

    setSelectedIndexState(nextIndex);
    setSelectedGameId(filteredGames[nextIndex]?.id ?? null);
  };

  const selectRightGame = (includeOrientationCard = false) => {
    setIsHoverSelectionEnabled(false);
    setHoveredIndex(null);

    if (includeOrientationCard && selectedOrientationCard === "list") {
      setSelectedOrientationCard(null);
      setSelectedIndexState(0);
      setSelectedGameId(filteredGames[0]?.id ?? null);
      return;
    }

    if (
      includeOrientationCard &&
      libraryOrientation === "list" &&
      selectedIndex === HORIZONTAL_GAME_LIMIT - 1 &&
      hasMoreGames
    ) {
      setSelectedOrientationCard("grid");
      return;
    }

    if (includeOrientationCard && selectedOrientationCard === "grid") {
      return;
    }

    setSelectedOrientationCard(null);
    const maxSelectableIndex =
      libraryOrientation === "list"
        ? Math.min(filteredGames.length - 1, HORIZONTAL_GAME_LIMIT - 1)
        : filteredGames.length - 1;
    const nextIndex = Math.min(selectedIndex + 1, maxSelectableIndex);

    if (nextIndex === selectedIndex) {
      return;
    }

    setSelectedIndexState(nextIndex);
    setSelectedGameId(filteredGames[nextIndex]?.id ?? null);
  };

  const rawSelectedIndex =
    filteredGames.length > 0
      ? Math.min(selectedIndexState, filteredGames.length - 1)
      : 0;
  const selectedIndex =
    libraryOrientation === "list"
      ? Math.min(rawSelectedIndex, HORIZONTAL_GAME_LIMIT - 1)
      : rawSelectedIndex;
  const normalizedHoveredIndex =
    isHoverSelectionEnabled &&
    hoveredIndex !== null &&
    hoveredIndex < filteredGames.length
      ? hoveredIndex
      : null;

  const lastSelectedIndex = filteredGames.findIndex(
    (game) => game.id == lastSelId,
  );
  const visibleLastSelectedIndex =
    libraryOrientation === "list" &&
    lastSelectedIndex >= HORIZONTAL_GAME_LIMIT
      ? -1
      : lastSelectedIndex;

  const activeIndex =
    normalizedHoveredIndex !== null
      ? normalizedHoveredIndex
      : visibleLastSelectedIndex !== selectedIndex &&
          !hasInitialized &&
          visibleLastSelectedIndex !== -1
        ? visibleLastSelectedIndex
        : selectedIndex;

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadStep(0);
  }, [loadOrder.length, searchQuery]);

  useEffect(() => {
    if (
      filteredGames.length <= 1 ||
      loadStep >= filteredGames.length - 1
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setLoadStep((current) => {
        if (current >= filteredGames.length - 1) {
          window.clearInterval(intervalId);
          return current;
        }

        return current + 1;
      });
    }, 120);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [filteredGames.length, libraryOrientation, loadStep]);

  useEffect(() => {
    if (
      lastSelectedIndex !== -1 &&
      filteredGames.length !== 0 &&
      !hasInitialized
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedIndexState(lastSelectedIndex);
      setSelectedGameId(filteredGames[lastSelectedIndex]?.id ?? lastSelId);
      setHasInitialized(true);
    } else {
      return;
    }
  }, [filteredGames, hasInitialized, lastSelId, lastSelectedIndex]);

  useEffect(() => {
    containerRef.current?.focus();
    const game_background = document.querySelector(".game-background");
    if (
      game_background &&
      game_background.classList.contains("reverse-animation")
    ) {
      game_background.classList.add("hidden");
      game_background.classList.remove("reverse-animation");

      setTimeout(() => {
        game_background.classList.remove("hidden");
      }, 100);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    handleSelectedChange();
  }, [activeIndex]);

  useEffect(() => {
    if (logo) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLogoHasError(false);
    }
  }, [logo]);

  useEffect(() => {
    containerRef.current?.focus();
    animateOrientationChange();
  }, [libraryOrientation]);

  useEffect(() => {
    if (!isLibraryRoute) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      containerRef.current?.focus();
      setHoveredIndex(null);
      if (fromGame && lastSelId !== null) {
        setSelectedGameId(lastSelId);
      }
      handleSelectedChange();
      window.requestAnimationFrame(() => {
        containerRef.current?.focus();
      });
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLibraryRoute]);

  useEffect(() => {
    const list = gamesListRef.current;
    if (!list) {
      return;
    }

    const selectedItem = selectedOrientationCard
      ? (list.querySelector(
          `[data-orientation-card="${selectedOrientationCard}"]`,
        ) as HTMLLIElement | null)
      : (list.querySelector(
          `[data-index="${selectedIndex}"]`,
        ) as HTMLLIElement | null);

    if (!selectedItem) {
      return;
    }

    const itemLeft = selectedItem.offsetLeft;
    const itemWidth = selectedItem.offsetWidth;
    const containerWidth = list.clientWidth;
    const targetScrollLeft = Math.max(
      0,
      itemLeft - (containerWidth - itemWidth) / 2,
    );

    list.scrollTo({
      left: targetScrollLeft,
      behavior: "smooth",
    });
  }, [selectedIndex, selectedOrientationCard]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (filteredGames.length === 0) {
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      selectRightGame(true);
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      selectLeftGame(true);
    }

    if (event.key === "Enter") {
      event.preventDefault();
      if (selectedOrientationCard) {
        handleOrientationChange(selectedOrientationCard);
        return;
      }

      handleGamePageNav(selectedIndex);
    }
  };

  return (
    <div
      className="library-games"
      ref={containerRef}
      tabIndex={0}
      onClick={() => containerRef.current?.focus()}
      onKeyDown={handleKeyDown}
      aria-label="Lista de juegos"
    >
      {filteredGames.length === 0 ? (
        <p className="notfound-text">No se encontraron juegos.</p>
      ) : (
        <>
          {filteredGames[activeIndex] && (
            <>
              {logo && !logoHasError && (
                <img
                  className={`game-logo ${cancelAnimation ? "cancel-animation" : ""}`}
                  src={logo}
                  onError={() => {
                    setLogoHasError(true);
                  }}
                />
              )}
            </>
          )}
          {filteredGames[activeIndex] && (
            <button onClick={handlePlay} className="button game-button">
              {filteredGames[activeIndex].isLocal ? "Jugar" : "Instalar"}
            </button>
          )}
          <div className="scrollbutton-container">
            <button
              className="scroll-button button"
              onClick={() => selectLeftGame()}
            >
              <span className="material-symbols-outlined">arrow_left</span>
            </button>
            <button
              className="scroll-button button"
              onClick={() => selectRightGame()}
            >
              <span className="material-symbols-outlined">arrow_right</span>
            </button>
          </div>
          <ul ref={gamesListRef} className={`games-list ${libraryOrientation}`}>
            {libraryOrientation === "grid" && (
              <li
                className={`game-card glass orientation-card ${
                  selectedOrientationCard === "list" ? "selected" : ""
                }`}
                role="button"
                tabIndex={0}
                aria-label="Volver a la vista horizontal"
                data-orientation-card="list"
                aria-pressed={selectedOrientationCard === "list"}
                onClick={() => handleOrientationChange("list")}
                onMouseEnter={() => handleOrientationCardHover("list")}
                onMouseLeave={() => setSelectedOrientationCard(null)}
                onFocus={() => setSelectedOrientationCard("list")}
                onKeyDown={(event) =>
                  handleOrientationCardKeyDown(event, "list")
                }
              >
                <span className="material-symbols-outlined">view_carousel</span>
                <span>Vista horizontal</span>
              </li>
            )}
            {filteredGames.map((game, index) => (
              <LibraryCard
                key={`${game.id}-${game.platform}`}
                aria-label={game.name}
                game={game}
                index={index}
                libraryOrientation={libraryOrientation}
                selectedIndex={selectedIndex}
                themeSyncTick={themeSyncTick}
                activeIndex={activeIndex}
                suppressSelection={selectedOrientationCard !== null}
                preloadOnly={
                  libraryOrientation === "list" &&
                  index >= HORIZONTAL_GAME_LIMIT
                }
                handleGamePageNav={handleGamePageNav}
                setHoveredIndex={handleGameHoverChange}
                setSelectedIndexState={setSelectedIndexState}
                setSelectedGameId={setSelectedGameId}
                onAssetDownload={onAssetDownload}
                onAssetSettled={notifyAssetSettled}
                shouldLoadAssets={
                  activeIndex === index ||
                  (loadRankByIndex.get(index) ?? Number.MAX_SAFE_INTEGER) <=
                    loadStep
                }
              />
            ))}
            {libraryOrientation === "list" && hasMoreGames && (
              <li
                className={`game-card glass orientation-card ${
                  selectedOrientationCard === "grid" ? "selected" : ""
                }`}
                role="button"
                tabIndex={0}
                aria-label="Ver todos los juegos"
                data-orientation-card="grid"
                aria-pressed={selectedOrientationCard === "grid"}
                onClick={() => handleOrientationChange("grid")}
                onMouseEnter={() => handleOrientationCardHover("grid")}
                onMouseLeave={() => setSelectedOrientationCard(null)}
                onFocus={() => setSelectedOrientationCard("grid")}
                onKeyDown={(event) =>
                  handleOrientationCardKeyDown(event, "grid")
                }
              >
                <span className="material-symbols-outlined">grid_view</span>
                <span>Ver todos</span>
              </li>
            )}
          </ul>
        </>
      )}
    </div>
  );
}
