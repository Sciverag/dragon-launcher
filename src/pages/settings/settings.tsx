import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { isTauri } from "@tauri-apps/api/core";
import {
  clearLocalAppCache,
  openLocalAppCache,
} from "../../services/cacheMaintenanceService";
import { authService } from "../../services/authService";
import { applyWindowSettings } from "../../services/windowSettingsService";
import {
  getSteamSession,
  loadSteamCredentials,
  saveSteamCredentials,
} from "../../services/steamCredentialsService";
import { useAuthStore } from "../../stores/authStore";
import { useLibraryStore } from "../../stores/libraryStore";
import {
  useSettingsStore,
  type ResolutionOption,
  type WindowMode,
} from "../../stores/settingsStore";
import "./settings.css";

type SettingsLocationState = {
  steamMessage?: string;
};

const RESOLUTION_OPTIONS: ResolutionOption[] = [
  "1280x720",
  "1366x768",
  "1600x900",
  "1920x1080",
];

const WINDOW_MODES: Array<{ value: WindowMode; label: string }> = [
  { value: "windowed", label: "Ventana" },
  { value: "maximized", label: "Maximizada" },
  { value: "fullscreen", label: "Pantalla completa" },
];

export default function Settings() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const updateUser = useAuthStore((state) => state.updateUser);
  const resetLibrary = useLibraryStore((state) => state.resetLibrary);
  const windowMode = useSettingsStore((state) => state.windowMode);
  const setWindowMode = useSettingsStore((state) => state.setWindowMode);
  const resolution = useSettingsStore((state) => state.resolution);
  const setResolution = useSettingsStore((state) => state.setResolution);
  const audioVolume = useSettingsStore((state) => state.audioVolume);
  const setAudioVolume = useSettingsStore((state) => state.setAudioVolume);
  const audioMuted = useSettingsStore((state) => state.audioMuted);
  const setAudioMuted = useSettingsStore((state) => state.setAudioMuted);
  const recalculateUserLevelFromAchievements = useAuthStore(
    (state) => state.recalculateUserLevelFromAchievements,
  );
  const [feedback, setFeedback] = useState<string | null>(
    (location.state as SettingsLocationState | null)?.steamMessage ?? null,
  );
  const [steamApiKey, setSteamApiKey] = useState("");
  const [steamGridDbApiKey, setSteamGridDbApiKey] = useState("");
  const [areSteamCredentialsLoaded, setAreSteamCredentialsLoaded] =
    useState(false);
  const [localSteamId, setLocalSteamId] = useState<string | null>(null);

  const sections = [
    "window-settings",
    "audio-settings",
    "external-platforms-settings",
    "local-storage-settings",
    "system-settings",
    "account-settings",
  ];

  useEffect(() => {
    let cancelled = false;

    void Promise.all([loadSteamCredentials(), getSteamSession()])
      .then(([credentials, session]) => {
        if (cancelled) {
          return;
        }

        setSteamApiKey(credentials.steamApiKey);
        setSteamGridDbApiKey(credentials.steamGridDbApiKey);
        setLocalSteamId(session?.steamId ?? null);
        setAreSteamCredentialsLoaded(true);
      })
      .catch((error) => {
        if (!cancelled) {
          setAreSteamCredentialsLoaded(true);
          setFeedback(
            error instanceof Error
              ? error.message
              : "No se pudieron cargar las claves de Steam.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const steamStatus = searchParams.get("steam");
    const steamId = searchParams.get("steamId");

    if (!steamStatus) {
      return;
    }

    if (steamStatus === "linked" && steamId) {
      updateUser({ steamId });
    }

    navigate("/settings", {
      replace: true,
      state: {
        steamMessage:
          steamStatus === "linked" && steamId
            ? "Cuenta de Steam conectada correctamente."
            : "No se pudo conectar la cuenta de Steam.",
      } satisfies SettingsLocationState,
    });
  }, [navigate, searchParams, updateUser]);

  useEffect(() => {
    const stateMessage =
      (location.state as SettingsLocationState | null)?.steamMessage ?? null;

    if (stateMessage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFeedback(stateMessage);
    }
  }, [location.state]);

  useEffect(() => {
    void applyWindowSettings(windowMode, resolution).catch((error) => {
      const errorMessage =
        error instanceof Error ? error.message : "Error desconocido";
      setFeedback(
        `No se pudieron aplicar algunos cambios de ventana: ${errorMessage}`,
      );
    });
  }, [resolution, windowMode]);

  const steamStatusLabel = useMemo(() => {
    if (user?.steamId) {
      return `Conectada como ${user.steamId}`;
    }

    if (localSteamId) {
      return `Conectada localmente como ${localSteamId}`;
    }

    return user
      ? "Steam no conectada."
      : "Conecta Steam para guardar la sesión localmente.";
  }, [localSteamId, user]);

  const handleLogout = () => {
    logout();
    resetLibrary();
    navigate("/login");
  };

  const handleSteamToggle = async () => {
    try {
      if (user?.steamId || localSteamId) {
        await authService.disconnectSteam();
        setLocalSteamId(null);
        resetLibrary();
        setFeedback("Cuenta de Steam desconectada correctamente.");
        return;
      }

      await authService.connectSteam("/settings");
      const session = await getSteamSession();
      setLocalSteamId(session?.steamId ?? null);
      resetLibrary();
      setFeedback("Cuenta de Steam conectada correctamente.");
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "No se pudo actualizar la conexión de Steam.",
      );
    }
  };

  const handleSaveSteamCredentials = async () => {
    try {
      await saveSteamCredentials({
        steamApiKey,
        steamGridDbApiKey,
      });
      setFeedback(
        "Claves guardadas. Se usarán para cargar la biblioteca y los datos de Steam.",
      );
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? error.message
          : "No se pudieron guardar las claves de Steam.",
      );
    }
  };

  const handleVisitSteamProfile = () => {
    const steamId = user?.steamId ?? localSteamId;

    if (!steamId) {
      return;
    }

    const steamCommunityProfile = `https://steamcommunity.com/profiles/${steamId}`;

    if (isTauri()) {
      window.location.href = `steam://openurl/${steamCommunityProfile}`;
      return;
    }

    window.open(steamCommunityProfile, "_blank", "noopener,noreferrer");
  };

  const handleCloseApp = async () => {
    if (!isTauri()) {
      window.close();
      return;
    }

    try {
      const { getCurrentWindow } = await import("@tauri-apps/api/window");
      await getCurrentWindow().close();
    } catch {
      setFeedback("No se pudo cerrar la aplicación desde este entorno.");
    }
  };

  const handleClearCache = async () => {
    try {
      const result = await clearLocalAppCache();
      await recalculateUserLevelFromAchievements();

      setFeedback(
        result.removedDiskCache
          ? "Cache local eliminada correctamente."
          : "Cache local limpiada. No habia archivos en disco para borrar.",
      );
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `No se pudo borrar la cache local: ${error.message}`
          : "No se pudo borrar la cache local.",
      );
    }
  };

  const handleOpenCache = async () => {
    try {
      await openLocalAppCache();
      setFeedback("Carpeta de cache abierta correctamente.");
    } catch (error) {
      setFeedback(
        error instanceof Error
          ? `No se pudo abrir la carpeta de cache: ${error.message}`
          : "No se pudo abrir la carpeta de cache.",
      );
    }
  };

  const handleToggleSection = (sectionId: string, buttonId: string) => {
    sections.forEach((id) => {
      const section = document.getElementById(id);
      if (section) {
        section.classList.add("hidden");
      }
    });
    const section = document.getElementById(sectionId);
    if (section) {
      section.classList.remove("hidden");
    }

    sections.forEach((id) => {
      const btn = document.getElementById(`btn-${id}`);
      if (btn) {
        btn.classList.remove("active");
      }
    });
    const button = document.getElementById(buttonId);
    if (button) {
      button.classList.add("active");
    }
  };

  return (
    <main className="settings-page">
      <header className="settings-header">
        <div>
          <span className="material-symbols-outlined">settings</span>
          <h1>Ajustes</h1>
        </div>

        <button
          type="button"
          className="button return-button"
          onClick={() => navigate("/library")}
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
      </header>

      <section className="settings-select">
        <button
          onClick={() =>
            handleToggleSection("window-settings", "btn-window-settings")
          }
          id="btn-window-settings"
          className="select-button active"
        >
          Resolución
        </button>
        <button
          onClick={() =>
            handleToggleSection("audio-settings", "btn-audio-settings")
          }
          id="btn-audio-settings"
          className="select-button"
        >
          Audio
        </button>
        <button
          onClick={() =>
            handleToggleSection(
              "external-platforms-settings",
              "btn-external-platforms-settings",
            )
          }
          id="btn-external-platforms-settings"
          className="select-button"
        >
          Plataformas externas
        </button>
        <button
          onClick={() =>
            handleToggleSection(
              "local-storage-settings",
              "btn-local-storage-settings",
            )
          }
          id="btn-local-storage-settings"
          className="select-button"
        >
          Almacenamiento
        </button>
        <button
          onClick={() =>
            handleToggleSection("account-settings", "btn-account-settings")
          }
          id="btn-account-settings"
          className="select-button"
        >
          Cuenta
        </button>
        <button
          onClick={() =>
            handleToggleSection("system-settings", "btn-system-settings")
          }
          id="btn-system-settings"
          className="select-button"
        >
          Sistema
        </button>
      </section>

      <section className="settings-card">
        <section id="window-settings" className="settings-group">
          <h2>Ventana</h2>

          <label htmlFor="window-mode">Modo de ventana</label>
          <select
            id="window-mode"
            value={windowMode}
            onChange={(event) =>
              setWindowMode(event.target.value as WindowMode)
            }
          >
            {WINDOW_MODES.map((mode) => (
              <option
                className="settings-option"
                key={mode.value}
                value={mode.value}
              >
                {mode.label}
              </option>
            ))}
          </select>

          <label htmlFor="window-resolution">Resolución</label>
          <select
            id="window-resolution"
            value={resolution}
            onChange={(event) =>
              setResolution(event.target.value as ResolutionOption)
            }
            disabled={windowMode !== "windowed"}
          >
            {RESOLUTION_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </section>

        <section id="audio-settings" className="settings-group hidden">
          <h2>Audio</h2>

          <label htmlFor="audio-volume">
            Volumen general: {Math.round(audioVolume * 100)}%
          </label>
          <input
            className="settings-slider"
            id="audio-volume"
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={audioVolume}
            onChange={(event) => setAudioVolume(Number(event.target.value))}
            disabled={audioMuted}
          />

          <button
            type="button"
            className="secondary-button"
            onClick={() => setAudioMuted(!audioMuted)}
          >
            {audioMuted ? "Activar sonido" : "Silenciar"}
          </button>
        </section>

        <section
          id="external-platforms-settings"
          className="settings-group hidden"
        >
          <h2>Plataformas externas</h2>
          <p>{steamStatusLabel}</p>
          <div className="settings-actions-row">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                void handleSteamToggle();
              }}
            >
              {user?.steamId || localSteamId
                ? "Desconectar Steam"
                : "Conectar Steam"}
            </button>

            <button
              type="button"
              className="secondary-button"
              disabled={!user?.steamId && !localSteamId}
              onClick={handleVisitSteamProfile}
            >
              Ver perfil Steam
            </button>
          </div>
          <label htmlFor="steam-api-key">Steam Web API Key</label>
          <input
            id="steam-api-key"
            type="password"
            autoComplete="off"
            value={steamApiKey}
            onChange={(event) => setSteamApiKey(event.target.value)}
            placeholder="Introduce tu clave de Steam"
            disabled={!areSteamCredentialsLoaded}
          />
          <label htmlFor="steamgriddb-api-key">SteamGridDB API Key</label>
          <input
            id="steamgriddb-api-key"
            type="password"
            autoComplete="off"
            value={steamGridDbApiKey}
            onChange={(event) => setSteamGridDbApiKey(event.target.value)}
            placeholder="Introduce tu clave de SteamGridDB"
            disabled={!areSteamCredentialsLoaded}
          />
          <p className="settings-hint">
            Las claves se guardan de forma local en Tauri y nunca se envían al
            backend. Son necesarias para cargar datos remotos de Steam.
          </p>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              void handleSaveSteamCredentials();
            }}
            disabled={!areSteamCredentialsLoaded || !isTauri()}
          >
            Guardar claves Steam
          </button>
          {!isTauri() ? (
            <p className="settings-hint">
              La configuración de claves está disponible en la aplicación de
              escritorio.
            </p>
          ) : null}
        </section>

        <section id="local-storage-settings" className="settings-group hidden">
          <h2>Almacenamiento local</h2>
          <p>
            Elimina imagenes en cache y datos temporales locales para forzar una
            nueva carga de assets y progreso cacheado.
          </p>
          <div className="settings-actions-row">
            {isTauri() ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => {
                  void handleOpenCache();
                }}
              >
                Abrir carpeta de cache
              </button>
            ) : null}
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                void handleClearCache();
              }}
            >
              Borrar cache local
            </button>
          </div>
        </section>

        <section
          id="account-settings"
          className="settings-group settings-group--danger hidden"
        >
          <h2>Cuenta</h2>
          <div className="settings-actions-row">
            {user ? (
              <button
                type="button"
                className="secondary-button"
                onClick={handleLogout}
              >
                Cerrar sesión
              </button>
            ) : (
              <button
                type="button"
                className="secondary-button"
                onClick={() => navigate("/login")}
              >
                Iniciar sesión
              </button>
            )}
          </div>
          {!isTauri() ? (
            <p className="settings-hint">
              El cierre de aplicación completo funciona en la versión de
              escritorio.
            </p>
          ) : null}
        </section>
        <section id="system-settings" className="settings-group hidden">
          <h2>Sistema</h2>
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              void handleCloseApp();
            }}
          >
            Cerrar aplicación
          </button>
        </section>
      </section>

      {feedback ? <p className="settings-feedback">{feedback}</p> : null}
    </main>
  );
}
