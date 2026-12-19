import { useEffect, useState } from "react";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";
import { Routes, Route, useLocation } from "react-router-dom";
import { useAuthStore } from "./stores/authStore";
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

async function checkForUpdates() {
  try {
    const update = await check();

    if (update) {
      console.log(`Update available: ${update.version}`);

      await update.downloadAndInstall((event) => {
        switch (event.event) {
          case "Started":
            console.log(`Downloading ${event.data.contentLength} bytes...`);
            break;
          case "Progress":
            console.log(
              `Downloaded chunk of ${event.data.chunkLength} bytes...`,
            );
            break;
          case "Finished":
            console.log(`Update finished downloading.`);
            break;
        }
      });

      await relaunch();
    }
  } catch (error) {
    console.error("Failed to check for updates:", error);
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

  useEffect(() => {
    if (isLibraryRoute) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHasVisitedLibrary(true);
    }
  }, [isLibraryRoute]);

  useEffect(() => {
    void checkForUpdates();
  }, []);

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
    </>
  );
}

export default App;
