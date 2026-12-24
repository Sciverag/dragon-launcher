import { useEffect, useMemo, useRef, useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { check, type Update } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { Routes, Route, useLocation } from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
import UpdateDialog from "./components/UpdateDialog/UpdateDialog";
import Library from "./pages/library/library";
import Home from "./pages/home/home";
import Login from "./pages/login/login";
import Register from "./pages/register/register";
import Game from "./pages/game/game";
import Playing from "./pages/playing/playing";
import Profile from "./pages/profile/profile";
import GamesXp from "./pages/profile/GamesXp/gamesXp";
import Settings from "./pages/settings/settings";
import { applyInitialWindowSettings } from "./services/windowSettingsService";

async function checkForUpdates(): Promise<Update | null> {
  if (!isTauri()) {
    return null;
  }

  try {
    return await check();
  } catch (error) {
    console.error("Failed to check for updates:", error);
    return null;
  }
}

function App() {
  const location = useLocation();
  const isLibraryRoute = location.pathname === "/library";
  const [hasVisitedLibrary, setHasVisitedLibrary] = useState(isLibraryRoute);
  const shouldRenderLibrary = hasVisitedLibrary || isLibraryRoute;
  const checkAuth = useAuthStore((state) => state.checkAuth);
  const recalculateUserLevelFromAchievements = useAuthStore(
    (state) => state.recalculateUserLevelFromAchievements,
  );
  const [availableUpdate, setAvailableUpdate] = useState<Update | null>(null);
  const [isDownloadingUpdate, setIsDownloadingUpdate] = useState(false);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [contentLength, setContentLength] = useState<number | null>(null);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const contentLengthRef = useRef<number | null>(null);

  const updateProgress = useMemo(() => {
    if (!contentLength || contentLength <= 0) {
      return null;
    }

    return Math.min(100, (downloadedBytes / contentLength) * 100);
  }, [contentLength, downloadedBytes]);

  useEffect(() => {
    if (isLibraryRoute) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasVisitedLibrary(true);
    }
  }, [isLibraryRoute]);

  useEffect(() => {
    let cancelled = false;

    void checkForUpdates().then((update) => {
      if (cancelled) {
        if (update) {
          void update.close().catch((error) => {
            console.error("Failed to close the update resource:", error);
          });
        }
        return;
      }

      if (update) {
        setAvailableUpdate(update);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRejectUpdate = () => {
    const update = availableUpdate;
    setAvailableUpdate(null);
    setUpdateError(null);

    if (update) {
      void update.close().catch((error) => {
        console.error("Failed to close the update resource:", error);
      });
    }
  };

  const handleDownloadUpdate = async () => {
    if (!availableUpdate || isDownloadingUpdate) {
      return;
    }

    setIsDownloadingUpdate(true);
    setUpdateError(null);
    setDownloadedBytes(0);
    setContentLength(null);
    contentLengthRef.current = null;

    try {
      await availableUpdate.download((event) => {
        switch (event.event) {
          case "Started":
            contentLengthRef.current = event.data.contentLength ?? null;
            setContentLength(contentLengthRef.current);
            setDownloadedBytes(0);
            break;
          case "Progress":
            setDownloadedBytes((currentBytes) => currentBytes + event.data.chunkLength);
            break;
          case "Finished":
            if (contentLengthRef.current) {
              setDownloadedBytes(contentLengthRef.current);
            }
            break;
        }
      });

      await availableUpdate.install();
      await relaunch();
    } catch (error) {
      console.error("Failed to download and install the update:", error);
      setIsDownloadingUpdate(false);
      setUpdateError(
        error instanceof Error
          ? error.message
          : "No se pudo descargar e instalar la actualización.",
      );
    }
  };

  useEffect(() => {
    void applyInitialWindowSettings().catch((error) => {
      console.warn(
        "No se pudieron aplicar los ajustes de ventana al iniciar:",
        error,
      );
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      await checkAuth();

      if (!cancelled) {
        await recalculateUserLevelFromAchievements();
      }
    };

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, [checkAuth, recalculateUserLevelFromAchievements]);

  return (
    <>
      {shouldRenderLibrary && (
        <div
          style={{
            display: isLibraryRoute ? "block" : "none",
            width: "100%",
            height: "100%",
          }}
          aria-hidden={!isLibraryRoute}
        >
          <Library />
        </div>
      )}

      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Home />} />
        <Route path="/library" element={null} />
        <Route path="/game/:gameId/:gamePlatform" element={<Game />} />
        <Route
          path="/playing/:gameId/:gameName/:gamePlatform"
          element={<Playing />}
        />
        <Route path="/register" element={<Register />} />
        <Route path="/profile/:userId" element={<Profile />} />
        <Route path="/profile/:userId/games-xp" element={<GamesXp />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>

      {availableUpdate ? (
        <UpdateDialog
          update={availableUpdate}
          isDownloading={isDownloadingUpdate}
          progress={updateProgress}
          error={updateError}
          onDownload={() => {
            void handleDownloadUpdate();
          }}
          onReject={handleRejectUpdate}
        />
      ) : null}
    </>
  );
}

export default App;
