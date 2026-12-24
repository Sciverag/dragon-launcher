import { describe, it, expect, beforeEach, vi } from "vitest";
import type { Mock } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Settings from "./settings";
import { authService } from "../../services/authService";
import { clearLocalAppCache } from "../../services/cacheMaintenanceService";
import { openLocalAppCache } from "../../services/cacheMaintenanceService";
import { applyWindowSettings } from "../../services/windowSettingsService";
import userEvent from "@testing-library/user-event";
import { isTauri } from "@tauri-apps/api/core";

vi.mock("../../services/authService", () => ({
  authService: {
    disconnectSteam: vi.fn(),
    connectSteam: vi.fn(),
  },
}));

vi.mock("../../services/cacheMaintenanceService", () => ({
  clearLocalAppCache: vi.fn(),
  openLocalAppCache: vi.fn(),
}));

vi.mock("../../services/windowSettingsService", () => ({
  applyWindowSettings: vi.fn(),
}));

vi.mock("../../services/steamCredentialsService", () => ({
  loadSteamCredentials: vi.fn(() => new Promise(() => {})),
  getSteamSession: vi.fn().mockResolvedValue(null),
  saveSteamCredentials: vi.fn(),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: vi.fn(() => false),
}));

vi.mock("@tauri-apps/api/window", async () => {
  const actual = await vi.importActual("@tauri-apps/api/window");
  return {
    ...actual,
    getCurrentWindow: vi.fn(() => ({
      close: vi.fn(),
    })),
  };
});

interface AuthState {
  user: { id: string; steamId: string | null };
  logout: ReturnType<typeof vi.fn>;
  updateUser: ReturnType<typeof vi.fn>;
  recalculateUserLevelFromAchievements: ReturnType<typeof vi.fn>;
}

interface LibraryState {
  resetLibrary: ReturnType<typeof vi.fn>;
}

interface SettingsState {
  windowMode: "windowed";
  setWindowMode: (windowMode: string) => void;
  resolution: "1920x1080";
  setResolution: (resolution: string) => void;
  audioVolume: number;
  setAudioVolume: (volume: number) => void;
  audioMuted: boolean;
  setAudioMuted: (muted: boolean) => void;
}

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn(
    (selector: ((state: AuthState) => AuthState) | undefined) => {
      const state: AuthState = {
        user: { id: "1", steamId: null },
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    },
  ),
}));

vi.mock("../../stores/libraryStore", () => ({
  useLibraryStore: vi.fn(
    (selector: ((state: LibraryState) => LibraryState) | undefined) => {
      const state: LibraryState = {
        resetLibrary: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    },
  ),
}));

vi.mock("../../stores/settingsStore", () => ({
  useSettingsStore: vi.fn(
    (selector: ((state: SettingsState) => SettingsState) | undefined) => {
      const state: SettingsState = {
        windowMode: "windowed" as const,
        setWindowMode: vi.fn(),
        resolution: "1920x1080" as const,
        setResolution: vi.fn(),
        audioVolume: 0.5,
        setAudioVolume: vi.fn(),
        audioMuted: false,
        setAudioMuted: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    },
  ),
}));

const mockAuthService = authService as unknown as {
  disconnectSteam: Mock;
  connectSteam: Mock;
};
const mockClearCache = clearLocalAppCache as unknown as Mock;
const mockOpenCache = openLocalAppCache as unknown as Mock;
const mockApplyWindowSettings = applyWindowSettings as unknown as Mock;
const mockIsTauri = isTauri as unknown as Mock;

describe("Settings page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApplyWindowSettings.mockResolvedValue(undefined);
    mockClearCache.mockResolvedValue({ removedDiskCache: true });
    mockOpenCache.mockResolvedValue(undefined);
    mockIsTauri.mockReturnValue(false);
    mockAuthService.disconnectSteam.mockResolvedValue(undefined);
    mockAuthService.connectSteam.mockResolvedValue(undefined);
  });

  it("renders settings page with main sections", () => {
    const { container } = render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /Ajustes/i })).toBeTruthy();
    expect(
      container.querySelectorAll(".settings-group").length,
    ).toBeGreaterThan(0);
  });

  it("renders all setting group headings", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: /Ventana/i })).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Audio/i })).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: /Plataformas externas/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        name: /Almacenamiento local/i,
      }),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: /Cuenta/i })).toBeTruthy();
  });

  it("displays resolution select", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const resolutionSelect = screen.getByRole("combobox", {
      name: /Resolución/i,
    }) as HTMLSelectElement;

    expect(resolutionSelect).toBeTruthy();
    expect(resolutionSelect.disabled).toBe(false);
  });

  it("disables resolution select when windowMode is fullscreen", async () => {
    const { useSettingsStore } = await import("../../stores/settingsStore");
    const mockUseSettingsStore = vi.mocked(useSettingsStore);

    interface SettingsState {
      windowMode: "fullscreen";
      setWindowMode: Mock;
      resolution: "1920x1080";
      setResolution: Mock;
      audioVolume: number;
      setAudioVolume: Mock;
      audioMuted: boolean;
      setAudioMuted: Mock;
    }

    mockUseSettingsStore.mockImplementation(
      (selector?: (state: SettingsState) => unknown) => {
        const state: SettingsState = {
          windowMode: "fullscreen" as const,
          setWindowMode: vi.fn(),
          resolution: "1920x1080" as const,
          setResolution: vi.fn(),
          audioVolume: 0.5,
          setAudioVolume: vi.fn(),
          audioMuted: false,
          setAudioMuted: vi.fn(),
        };
        return typeof selector === "function" ? selector(state) : state;
      },
    );

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const resolutionSelect = screen.getByRole("combobox", {
      name: /Resolución/i,
    }) as HTMLSelectElement;

    expect(resolutionSelect.disabled).toBe(true);
  });

  it("displays audio volume slider", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const volumeSlider = screen.getByRole("slider", {
      name: /Volumen general/i,
    }) as HTMLInputElement;

    expect(volumeSlider).toBeTruthy();
    expect(volumeSlider.disabled).toBe(false);
  });

  it("disables audio volume slider when muted", async () => {
    const { useSettingsStore } = await import("../../stores/settingsStore");
    const mockUseSettingsStore = vi.mocked(useSettingsStore);

    mockUseSettingsStore.mockImplementation((selector) => {
      const state: SettingsState = {
        windowMode: "windowed" as const,
        setWindowMode: vi.fn(),
        resolution: "1920x1080" as const,
        setResolution: vi.fn(),
        audioVolume: 0.5,
        setAudioVolume: vi.fn(),
        audioMuted: true,
        setAudioMuted: vi.fn(),
      };
      return typeof selector === "function"
        ? selector(state as never)
        : (state as never);
    });

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const volumeSlider = screen.getByRole("slider", {
      name: /Volumen general/i,
    }) as HTMLInputElement;

    expect(volumeSlider.disabled).toBe(true);
  });

  it("displays Steam connection button", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const connectButton = screen.getByRole("button", {
      name: /Conectar Steam/i,
    });

    expect(connectButton).toBeTruthy();
  });

  it("displays view profile button", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const viewProfileButton = screen.getByRole("button", {
      name: /Ver perfil Steam/i,
    }) as HTMLButtonElement;

    expect(viewProfileButton).toBeTruthy();
    expect(viewProfileButton.disabled).toBe(true);
  });

  it("displays clear cache button", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const clearCacheButton = screen.getByRole("button", {
      name: /Borrar cache local/i,
    });

    expect(clearCacheButton).toBeTruthy();
  });

  it("hides the open cache button outside Tauri", () => {
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: /Abrir carpeta de cache/i }),
    ).toBeNull();
  });

  it("opens the asset cache from Tauri", async () => {
    mockIsTauri.mockReturnValue(true);
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    await user.click(
      screen.getByRole("button", { name: /Abrir carpeta de cache/i }),
    );

    await waitFor(() => {
      expect(mockOpenCache).toHaveBeenCalled();
    });
  });

  it("displays feedback when opening the cache fails", async () => {
    mockIsTauri.mockReturnValue(true);
    mockOpenCache.mockRejectedValueOnce(new Error("Explorer error"));
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    await user.click(
      screen.getByRole("button", { name: /Abrir carpeta de cache/i }),
    );

    await waitFor(() => {
      expect(screen.getByText(/Explorer error/i)).toBeTruthy();
    });
  });

  it("displays login button when user is not authenticated", async () => {
    const { useAuthStore } = await import("../../stores/authStore");
    const mockUseAuthStore = vi.mocked(useAuthStore);

    mockUseAuthStore.mockImplementation((selector) => {
      const state = {
        user: null,
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function"
        ? selector(state as unknown as Parameters<typeof selector>[0])
        : state;
    });

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const loginButton = screen.getByRole("button", {
      name: /Iniciar sesión/i,
    });

    expect(loginButton).toBeTruthy();
  });

  it("displays logout button when user is authenticated", async () => {
    const { useAuthStore } = await import("../../stores/authStore");
    const mockUseAuthStore = vi.mocked(useAuthStore);

    mockUseAuthStore.mockImplementation((selector) => {
      const state = {
        user: { id: "1", steamId: null },
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function"
        ? selector(state as unknown as Parameters<typeof selector>[0])
        : state;
    });

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const logoutButton = screen.getByRole("button", {
      name: /Cerrar sesión/i,
    });

    expect(logoutButton).toBeTruthy();
  });

  it("calls connectSteam when connect button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const connectButton = screen.getByRole("button", {
      name: /Conectar Steam/i,
    });

    await user.click(connectButton);

    await waitFor(() => {
      expect(mockAuthService.connectSteam).toHaveBeenCalledWith("/settings");
    });
  });

  it("calls disconnectSteam when disconnect button is clicked", async () => {
    const { useAuthStore } = await import("../../stores/authStore");
    const mockUseAuthStore = vi.mocked(useAuthStore);

    mockUseAuthStore.mockImplementation((selector) => {
      const state = {
        user: { id: "1", steamId: "12345" },
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return (selector as unknown as (state: AuthState) => unknown)(state);
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const disconnectButton = screen.getByRole("button", {
      name: /Desconectar Steam/i,
    });

    await user.click(disconnectButton);

    await waitFor(() => {
      expect(mockAuthService.disconnectSteam).toHaveBeenCalled();
    });
  });

  it("displays Steam status when connected", async () => {
    const { useAuthStore } = await import("../../stores/authStore");
    const mockUseAuthStore = vi.mocked(useAuthStore);

    mockUseAuthStore.mockImplementation((selector) => {
      const state = {
        user: { id: "1", steamId: "12345" },
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    });

    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Conectada como 12345/i)).toBeTruthy();
  });

  it("calls clearLocalAppCache when clear cache button is clicked", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const clearCacheButton = screen.getByRole("button", {
      name: /Borrar cache local/i,
    });

    await user.click(clearCacheButton);

    await waitFor(() => {
      expect(mockClearCache).toHaveBeenCalled();
    });
  });

  it("displays feedback when Steam linked via query params", async () => {
    render(
      <MemoryRouter initialEntries={["/settings?steam=linked&steamId=12345"]}>
        <Settings />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Cuenta de Steam conectada correctamente/i),
      ).toBeTruthy();
    });
  });

  it("displays error feedback when Steam connection fails", async () => {
    mockAuthService.disconnectSteam.mockRejectedValueOnce(
      new Error("Connection error"),
    );

    const { useAuthStore } = await import("../../stores/authStore");
    const mockUseAuthStore = vi.mocked(useAuthStore);

    mockUseAuthStore.mockImplementation((selector) => {
      const state: AuthState = {
        user: { id: "1", steamId: "12345" },
        logout: vi.fn(),
        updateUser: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const disconnectButton = screen.getByRole("button", {
      name: /Desconectar Steam/i,
    });

    await user.click(disconnectButton);

    await waitFor(() => {
      expect(screen.getByText(/Connection error/i)).toBeTruthy();
    });
  });

  it("displays feedback when cache is cleared", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const clearCacheButton = screen.getByRole("button", {
      name: /Borrar cache local/i,
    });

    await user.click(clearCacheButton);

    await waitFor(() => {
      expect(
        screen.getByText(/Cache local eliminada correctamente/i),
      ).toBeTruthy();
    });
  });

  it("displays error feedback when clear cache fails", async () => {
    mockClearCache.mockRejectedValueOnce(new Error("Cache error"));

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Settings />
      </MemoryRouter>,
    );

    const clearCacheButton = screen.getByRole("button", {
      name: /Borrar cache local/i,
    });

    await user.click(clearCacheButton);

    await waitFor(() => {
      expect(screen.getByText(/Cache error/i)).toBeTruthy();
    });
  });
});
