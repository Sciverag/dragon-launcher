import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useLocation } from "react-router-dom";
import { LibraryHeader } from "../../components/LibraryHeader/LibraryHeader";
import "./library.css";
import LibraryGames from "../../components/LibraryGames/LibraryGames";
import DownloadDialog from "../../components/DownloadDialog/DownloadDialog";
import type {
  DownloadAsset,
  TrackAssetDownload,
} from "../../components/LibraryCard/LibraryCard";
import { useLibraryStore } from "../../stores/libraryStore";
import { useAuthStore } from "../../stores/authStore";
import {
  getSteamLibrary,
  getSteamLocalLibrary,
  mergeLibraries,
} from "../../services/libraryService";

const ASSETS_PER_GAME = 4;

type DownloadProgress = {
  totalGames: number;
  totalAssets: number;
  completedAssets: number;
  activeDownloads: number;
  error: string | null;
};

const INITIAL_DOWNLOAD_PROGRESS: DownloadProgress = {
  totalGames: 0,
  totalAssets: 0,
  completedAssets: 0,
  activeDownloads: 0,
  error: null,
};

function Library() {
  const location = useLocation();
  const isLibraryRoute = location.pathname === "/library";
  const containerRef = useRef<HTMLDivElement | null>(null);
  const orientation = useLibraryStore((state) => state.orientation);
  const games = useLibraryStore((state) => state.games);
  const hasLoadedGames = useLibraryStore((state) => state.hasLoadedGames);
  const setGames = useLibraryStore((state) => state.setGames);
  const user = useAuthStore((state) => state.user);
  const currentSteamId = user?.steamId ?? null;
  const [searchQuery, setSearchQuery] = useState("");
  const fromPlaying =
    (location.state as { fromPlaying?: boolean })?.fromPlaying ?? false;
  const shouldReloadLibrary =
    !hasLoadedGames ||
    fromPlaying ||
    (currentSteamId !== null && games.length === 0);
  const [loading, setLoading] = useState<boolean>(shouldReloadLibrary);
  const [showRipples, setShowRipples] = useState(false);
  const [hasSettledAsset, setHasSettledAsset] = useState(false);
  const [downloadProgress, setDownloadProgress] =
    useState<DownloadProgress | null>(null);
  const handleAssetSettled = useCallback(() => {
    setHasSettledAsset(true);
  }, []);

  const handleSearch = (query: string) => {
    setSearchQuery(query);
  };

  const trackAssetDownload: TrackAssetDownload = useCallback(
    async (_game, task) => {
      const completedAssets = new Set<DownloadAsset>();

      setDownloadProgress((current) => {
        const progress = current ?? INITIAL_DOWNLOAD_PROGRESS;
        return {
          ...progress,
          totalGames: progress.totalGames + 1,
          totalAssets: progress.totalAssets + ASSETS_PER_GAME,
          activeDownloads: progress.activeDownloads + 1,
          error: null,
        };
      });

      const reportAsset = (asset: DownloadAsset) => {
        if (completedAssets.has(asset)) {
          return;
        }

        completedAssets.add(asset);
        setDownloadProgress((current) =>
          current
            ? {
                ...current,
                completedAssets: current.completedAssets + 1,
              }
            : current,
        );
      };

      try {
        await task(reportAsset);
      } catch (error) {
        setDownloadProgress((current) =>
          current
            ? {
                ...current,
                error:
                  error instanceof Error
                    ? error.message
                    : "No se pudieron descargar los assets de los juegos.",
              }
            : current,
        );
        throw error;
      } finally {
        setDownloadProgress((current) => {
          if (!current) {
            return current;
          }

          const activeDownloads = Math.max(0, current.activeDownloads - 1);
          if (activeDownloads === 0 && !current.error) {
            return null;
          }

          return { ...current, activeDownloads };
        });
      }
    },
    [],
  );

  const handleDownloadDialogClose = () => {
    setDownloadProgress(null);
  };

  useEffect(() => {
    if (showRipples) {
      setTimeout(() => {
        setShowRipples(false);
      }, 1000);
    }
  }, [showRipples]);

  useEffect(() => {
    const fromHome =
      (location.state as { fromHome?: boolean } | null)?.fromHome ?? false;

    if (isLibraryRoute && fromHome) {
      setShowRipples(true);
    }
  }, [isLibraryRoute, location.state]);

  useLayoutEffect(() => {
    if (!isLibraryRoute) {
      return;
    }

    const container = containerRef.current;
    if (!container) {
      return;
    }

    const elementsToClean = container.querySelectorAll(
      ".library-header, .library-games, .games-list, .scroll-button, .library-ocean, .game-button, .game-logo, .game-name",
    );

    elementsToClean.forEach((element) => {
      element.classList.remove("reverse-animation", "hidden");
    });
  }, [isLibraryRoute]);

  useEffect(() => {
    if (shouldReloadLibrary) {
      setHasSettledAsset(false);
    }
  }, [shouldReloadLibrary]);

  useEffect(() => {
    if (!shouldReloadLibrary) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    const loadGames = async () => {
      const localGames = await getSteamLocalLibrary();

      if (cancelled) {
        setLoading(false);
        return;
      }

      try {
        const remoteGames = await getSteamLibrary();

        if (cancelled) {
          setLoading(false);
          return;
        }

        const mergedGames = await mergeLibraries(localGames, remoteGames);
        setGames(mergedGames);
      } catch {
        setGames(localGames.sort((a, b) => b.last_played - a.last_played));
      } finally {
        setLoading(false);
      }
    };

    loadGames();

    return () => {
      cancelled = true;
      setLoading(false);
    };
  }, [setGames, shouldReloadLibrary, currentSteamId]);

  const hasFinishedLoadingEmptyLibrary =
    !loading && hasLoadedGames && games.length === 0;
  const assetsAreLoading = !hasFinishedLoadingEmptyLibrary && !hasSettledAsset;

  return (
    <div
      className={`library-container ${assetsAreLoading ? "assets-loading" : ""}`}
      ref={containerRef}
    >
      <LibraryHeader onSearch={handleSearch} />
      <main className="library-shell">
        <div className={`library-content ${orientation}`}>
          {!loading && games.length !== 0 && (
            <LibraryGames
              libraryOrientation={orientation}
              searchQuery={searchQuery}
              games={games}
              onAssetDownload={trackAssetDownload}
              onAssetSettled={handleAssetSettled}
            />
          )}

          <div className={`ripple-circles ${showRipples ? "visible" : ""}`}>
            <div className="ripple reverse-animation"></div>
            <div className="ripple reverse-animation"></div>
            <div className="ripple reverse-animation"></div>
            <div className="ripple reverse-animation"></div>
          </div>
        </div>
      </main>
      {assetsAreLoading ? (
        <div
          className="library-asset-spinner"
          role="status"
          aria-label="Cargando biblioteca"
        />
      ) : null}
      {downloadProgress ? (
        <DownloadDialog
          totalGames={downloadProgress.totalGames}
          completedAssets={downloadProgress.completedAssets}
          totalAssets={downloadProgress.totalAssets}
          error={downloadProgress.error}
          onClose={handleDownloadDialogClose}
        />
      ) : null}
      <div className="ocean library-ocean">
        <div className="wave"></div>
        <div className="wave"></div>
      </div>
    </div>
  );
}

export default Library;
