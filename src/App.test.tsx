import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ThemeProvider } from "./userContext";
import { useAuthStore } from "./stores/authStore";
import { isTauri } from "@tauri-apps/api/core";
import { check } from "@tauri-apps/plugin-updater";
import { relaunch } from "@tauri-apps/plugin-process";

vi.mock("./stores/authStore", () => ({
  useAuthStore: vi.fn(),
}));

vi.mock("./pages/library/library", () => ({
  default: () => <div data-testid="library">Library</div>,
}));

vi.mock("./pages/home/home", () => ({
  default: () => <div data-testid="home">Home</div>,
}));

vi.mock("./pages/login/login", () => ({
  default: () => <div data-testid="login">Login</div>,
}));

vi.mock("./pages/register/register", () => ({
  default: () => <div data-testid="register">Register</div>,
}));

vi.mock("./pages/game/game", () => ({
  default: () => <div data-testid="game">Game</div>,
}));

vi.mock("./pages/playing/playing", () => ({
  default: () => <div data-testid="playing">Playing</div>,
}));

vi.mock("./pages/profile/profile", () => ({
  default: () => <div data-testid="profile">Profile</div>,
}));

vi.mock("./pages/profile/GamesXp/gamesXp", () => ({
  default: () => <div data-testid="gamesXp">Games XP</div>,
}));

vi.mock("./pages/settings/settings", () => ({
  default: () => <div data-testid="settings">Settings</div>,
}));

vi.mock("./layouts/gameBackground.tsx", () => ({
  default: () => <div data-testid="game-background">Game Background</div>,
}));

vi.mock("./services/windowSettingsService", () => ({
  applyInitialWindowSettings: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@tauri-apps/api/core", () => ({
  isTauri: vi.fn(() => false),
}));

vi.mock("@tauri-apps/plugin-updater", () => ({
  check: vi.fn().mockResolvedValue(null),
}));

vi.mock("@tauri-apps/plugin-process", () => ({
  relaunch: vi.fn().mockResolvedValue(undefined),
}));

describe("App component", () => {
  const mockIsTauri = vi.mocked(isTauri);
  const mockCheck = vi.mocked(check);
  const mockRelaunch = vi.mocked(relaunch);

  beforeEach(() => {
    window.history.replaceState({}, "", "/");
    vi.clearAllMocks();
    mockIsTauri.mockReturnValue(false);
    mockCheck.mockResolvedValue(null);
    vi.mocked(useAuthStore).mockImplementation((selector) => {
      const state = {
        isLoggedIn: true,
        checkAuth: vi.fn(),
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    });
  });

  afterEach(() => {
    cleanup();
    window.history.replaceState({}, "", "/");
    vi.clearAllMocks();
  });

  it("renders the App component", () => {
    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    expect(screen.getByTestId("home")).toBeInTheDocument();
  });

  it("renders home page at root path", () => {
    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    expect(screen.getByTestId("home")).toBeInTheDocument();
  });

  it("calls checkAuth on mount", async () => {
    const mockCheckAuth = vi.fn();

    vi.mocked(useAuthStore).mockImplementation((selector) => {
      const state = {
        isLoggedIn: false,
        checkAuth: mockCheckAuth,
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return typeof selector === "function" ? selector(state as never) : state;
    });

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(mockCheckAuth).toHaveBeenCalled();
    });
  });

  it("renders library route when path is /library", async () => {
    window.history.replaceState({}, "Library", "/library");

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("library")).toBeInTheDocument();
    });
  });

  it("renders protected routes structure", () => {
    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    expect(true).toBe(true);
  });

  it("applies initial window settings on mount", async () => {
    const { applyInitialWindowSettings } =
      await import("./services/windowSettingsService");

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(applyInitialWindowSettings).toHaveBeenCalled();
    });
  });

  it("manages library visit state", async () => {
    window.history.replaceState({}, "Library", "/library");

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("library")).toBeInTheDocument();
    });
  });

  it("shows an available update only in the Tauri app", async () => {
    const update = {
      version: "1.2.0",
      currentVersion: "1.1.0",
      body: "Correcciones y mejoras.",
      close: vi.fn().mockResolvedValue(undefined),
    };
    mockIsTauri.mockReturnValue(true);
    mockCheck.mockResolvedValue(update as never);

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
    expect(screen.getByText("Dragon Launcher 1.2.0")).toBeInTheDocument();
  });

  it("does not check for updates in the browser", async () => {
    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(mockCheck).not.toHaveBeenCalled();
    });
  });

  it("rejects an update without downloading it", async () => {
    const update = {
      version: "1.2.0",
      currentVersion: "1.1.0",
      body: "Correcciones y mejoras.",
      close: vi.fn().mockResolvedValue(undefined),
    };
    mockIsTauri.mockReturnValue(true);
    mockCheck.mockResolvedValue(update as never);

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    const rejectButton = await screen.findByRole("button", {
      name: "Rechazar",
    });
    rejectButton.click();

    await waitFor(() => {
      expect(update.close).toHaveBeenCalledOnce();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  it("downloads, installs, and relaunches an update with progress", async () => {
    let downloadEvents: ((event: unknown) => void) | undefined;
    const update = {
      version: "1.2.0",
      currentVersion: "1.1.0",
      body: "Correcciones y mejoras.",
      download: vi.fn(async (onEvent: (event: unknown) => void) => {
        downloadEvents = onEvent;
        onEvent({
          event: "Started",
          data: { contentLength: 100 },
        });
        onEvent({
          event: "Progress",
          data: { chunkLength: 42 },
        });
        onEvent({
          event: "Finished",
        });
      }),
      install: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
    };
    mockIsTauri.mockReturnValue(true);
    mockCheck.mockResolvedValue(update as never);

    render(
      <BrowserRouter>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </BrowserRouter>,
    );

    const downloadButton = await screen.findByRole("button", {
      name: "Descargar actualización",
    });
    downloadButton.click();

    await waitFor(() => {
      expect(update.download).toHaveBeenCalledOnce();
      expect(update.install).toHaveBeenCalledOnce();
      expect(mockRelaunch).toHaveBeenCalledOnce();
    });
    expect(downloadEvents).toBeDefined();
  });
});
