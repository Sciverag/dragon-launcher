import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { game } from "../../types/game";
import { existsInCache, getCachedImage } from "../../stores/cacheStore";
import { readFile } from "@tauri-apps/plugin-fs";
import { getGameAssets } from "../../services/gameService";
import { ThemeContext } from "../../userContext";
import "./LibraryCard.css";

interface LibraryCardProps {
  game: game;
  index: number;
  libraryOrientation: string;
  selectedIndex: number;
  shouldLoadAssets: boolean;
  themeSyncTick: number;
  activeIndex: number;
  suppressSelection?: boolean;
  preloadOnly?: boolean;
  handleGamePageNav: (clickedIndex: number) => void;
  setHoveredIndex: (value: number | null) => void;
  setSelectedIndexState: Dispatch<SetStateAction<number>>;
  setSelectedGameId: Dispatch<SetStateAction<string | number | null>>;
  onAssetDownload?: TrackAssetDownload;
}

type AssetSources = {
  cover?: string;
  logo?: string;
  background?: string;
  icon?: string;
};

export type DownloadAsset = "cover" | "background" | "logo" | "icon";

type AssetDownloadTask = (
  reportAsset: (asset: DownloadAsset) => void,
) => Promise<void>;

export type TrackAssetDownload = (
  game: game,
  task: AssetDownloadTask,
) => Promise<void>;

const EMPTY_COVER_DATA_URI =
  "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=";

export default function LibraryCard({
  game,
  index,
  libraryOrientation,
  selectedIndex,
  shouldLoadAssets,
  themeSyncTick,
  activeIndex,
  suppressSelection = false,
  preloadOnly = false,
  handleGamePageNav,
  setHoveredIndex,
  setSelectedIndexState,
  setSelectedGameId,
  onAssetDownload,
}: LibraryCardProps) {
  const [hasInitialized, setHasInitialized] = useState<boolean>(false);
  const [hasLoadedDetails, setHasLoadedDetails] = useState<boolean>(false);
  const [coverPath, setCoverPath] = useState<string>(game.cover as string);
  const [iconPath, setIconPath] = useState<string>(game.icon as string);
  const [backgroundPath, setBackgroundPath] = useState<string>(
    game.background as string,
  );
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [assetSources, setAssetSources] = useState<AssetSources>({
    cover: game.cover,
    logo: game.logo,
    background: game.background,
    icon: game.icon,
  });
  const [failedCoverSrc, setFailedCoverSrc] = useState<string | null>(null);
  const [failedBackgroundSrc, setFailedBackgroundSrc] = useState<string | null>(
    null,
  );
  const liRef = useRef<HTMLLIElement | null>(null);
  const isLoadingCoverRef = useRef(false);
  const isLoadingDetailsRef = useRef(false);
  const latestActiveIndexRef = useRef(activeIndex);
  const { setBackground, setLogo, setIcon } = useContext(ThemeContext) as {
    setBackground: (path: string) => void;
    setLogo: (path: string) => void;
    setIcon: (path: string) => void;
  };

  useEffect(() => {
    latestActiveIndexRef.current = activeIndex;
  }, [activeIndex]);

  const obtainGameCache = useCallback(
    async (
      loadDetails: boolean,
      sources: AssetSources,
      onAssetComplete?: (asset: DownloadAsset) => void,
    ) => {
      async function loadImage(
        type: "covers" | "background" | "logo" | "icon",
        source: string | undefined,
        setPath: (path: string) => void,
        reportAsset?: (asset: DownloadAsset) => void,
      ) {
        try {
          const local = await getCachedImage(
            game.id as number,
            type,
            source,
            game.platform,
          );

          const data = await readFile(local);

          const blob = new Blob([data]);
          const url = URL.createObjectURL(blob);
          setPath(url);
        } finally {
          reportAsset?.(type === "covers" ? "cover" : type);
        }
      }

      async function loadCover(reportAsset?: (asset: DownloadAsset) => void) {
        try {
          await loadImage("covers", sources.cover, setCoverPath, reportAsset);
        } catch (error) {
          console.warn("Optional game cover is unavailable", {
            gameId: game.id,
            error,
          });
        }
      }

      async function loadBackground(
        reportAsset?: (asset: DownloadAsset) => void,
      ) {
        try {
          await loadImage(
            "background",
            sources.background,
            setBackgroundPath,
            reportAsset,
          );
        } catch (error) {
          console.warn("Optional game background is unavailable", {
            gameId: game.id,
            error,
          });
        }
      }

      async function loadLogo(reportAsset?: (asset: DownloadAsset) => void) {
        try {
          await loadImage("logo", sources.logo, setLogoPath, reportAsset);
        } catch (error) {
          console.warn("Optional game logo is unavailable", {
            gameId: game.id,
            error,
          });
        }
      }

      async function loadIcon(reportAsset?: (asset: DownloadAsset) => void) {
        try {
          await loadImage("icon", sources.icon, setIconPath, reportAsset);
        } catch (error) {
          console.warn("Optional game icon is unavailable", {
            gameId: game.id,
            error,
          });
        }
      }

      await loadCover(onAssetComplete);

      if (!loadDetails) {
        return;
      }

      await Promise.all([
        loadIcon(onAssetComplete),
        loadBackground(onAssetComplete),
        loadLogo(onAssetComplete),
      ]);
    },
    [game.id, game.platform],
  );

  const obtainGameData = useCallback(
    async (loadDetails: boolean) => {
      if (loadDetails) {
        if (isLoadingDetailsRef.current) return;
        isLoadingDetailsRef.current = true;
      } else {
        if (isLoadingCoverRef.current) return;
        isLoadingCoverRef.current = true;
      }

      const resolveSourcesFromAssets = (assets: {
        libraryCapsule?: string;
        logo?: string;
        background?: string;
        icon?: string;
      }) => ({
        cover: assetSources.cover || assets.libraryCapsule,
        logo: assetSources.logo || assets.logo,
        background: assetSources.background || assets.background,
        icon: assetSources.icon || assets.icon,
      });

      try {
        const gameIsInCache = await existsInCache(
          game.id as number,
          game.platform,
        );

        const loadAssets = async (
          reportAsset?: (asset: DownloadAsset) => void,
        ) => {
          let resolvedSources = assetSources;

          if (!gameIsInCache) {
            const assets = await getGameAssets(game.id, game.platform);
            resolvedSources = resolveSourcesFromAssets(assets);
            setAssetSources(resolvedSources);
          }

          try {
            await obtainGameCache(loadDetails, resolvedSources, reportAsset);
          } catch {
            const assets = await getGameAssets(game.id, game.platform);
            resolvedSources = resolveSourcesFromAssets(assets);
            setAssetSources(resolvedSources);
            await obtainGameCache(loadDetails, resolvedSources, reportAsset);
          }
        };

        if (!gameIsInCache && onAssetDownload) {
          await onAssetDownload(game, loadAssets);
        } else {
          await loadAssets();
        }

        if (loadDetails) {
          setHasLoadedDetails(true);
        }
      } catch (error) {
        console.error("Error loading game assets", {
          gameId: game.id,
          platform: game.platform,
          loadDetails,
          error,
        });
      } finally {
        if (loadDetails) {
          isLoadingDetailsRef.current = false;
        } else {
          isLoadingCoverRef.current = false;
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [assetSources, game.id, game.platform, obtainGameCache, onAssetDownload],
  );

  const calculateAnimationDelay = useCallback(() => {
    if (selectedIndex === index) {
      return "0s";
    }
    if (selectedIndex > index) {
      return `${(selectedIndex - index) * 0.08}s`;
    }
    return `${(index - selectedIndex) * 0.08}s`;
  }, [index, selectedIndex]);

  useEffect(() => {
    const current = liRef.current;

    if (!current) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          observer.disconnect();
        }
      },
      {
        rootMargin: "500px",
      },
    );

    observer.observe(current);

    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!hasInitialized && (shouldLoadAssets || activeIndex === index)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void obtainGameData(true);

      setHasInitialized(true);
    }
  }, [
    game.id,
    hasInitialized,
    shouldLoadAssets,
    activeIndex,
    index,
    obtainGameData,
  ]);

  useEffect(() => {
    if (
      hasInitialized &&
      !hasLoadedDetails &&
      (shouldLoadAssets || activeIndex === index)
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void obtainGameData(true);
    }
  }, [
    activeIndex,
    index,
    hasInitialized,
    hasLoadedDetails,
    shouldLoadAssets,
    obtainGameData,
  ]);

  useEffect(() => {
    if (
      activeIndex === index &&
      latestActiveIndexRef.current === index &&
      hasLoadedDetails &&
      backgroundPath
    ) {
      setBackground(backgroundPath);
    }
  }, [
    backgroundPath,
    activeIndex,
    hasLoadedDetails,
    index,
    setBackground,
    themeSyncTick,
  ]);

  useEffect(() => {
    if (
      activeIndex === index &&
      latestActiveIndexRef.current === index &&
      hasLoadedDetails &&
      logoPath
    ) {
      setLogo(logoPath);
    }
  }, [logoPath, activeIndex, hasLoadedDetails, index, setLogo, themeSyncTick]);

  useEffect(() => {
    if (
      activeIndex === index &&
      latestActiveIndexRef.current === index &&
      hasLoadedDetails &&
      iconPath
    ) {
      setIcon(iconPath);
    }
  }, [iconPath, activeIndex, hasLoadedDetails, index, setIcon, themeSyncTick]);

  const hasValidCover = Boolean(coverPath) && coverPath !== failedCoverSrc;
  const hasValidBackground =
    Boolean(backgroundPath) && backgroundPath !== failedBackgroundSrc;
  const displayCoverSrc = hasValidCover
    ? coverPath
    : hasValidBackground
      ? backgroundPath
      : EMPTY_COVER_DATA_URI;

  return (
    <li
      key={`${game.id}-${index}`}
      onClick={() => handleGamePageNav(index)}
      aria-label={game.name}
      title={game.name}
      className={`game-card glass ${activeIndex === index && !suppressSelection ? "selected" : ""} ${!game.isLocal ? "not-installed" : ""} ${preloadOnly ? "preload-only" : ""}`}
      style={{
        animationDelay: calculateAnimationDelay(),
      }}
      data-index={index}
      ref={liRef}
      role="option"
      aria-selected={selectedIndex === index}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => {
        setHoveredIndex(null);
        if (libraryOrientation === "grid") {
          setSelectedIndexState(index);
          setSelectedGameId(game.id);
        }
      }}
    >
      <img
        className="game-cover"
        src={displayCoverSrc}
        onError={() => {
          if (displayCoverSrc === coverPath && coverPath) {
            setFailedCoverSrc(coverPath);
            return;
          }

          if (displayCoverSrc === backgroundPath && backgroundPath) {
            setFailedBackgroundSrc(backgroundPath);
          }
        }}
        alt={game.name}
      />
    </li>
  );
}
