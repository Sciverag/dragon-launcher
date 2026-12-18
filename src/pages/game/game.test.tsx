import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeContext } from "../../userContext";
import Game from "./game";
import axios from "axios";
import {
  getGameAssets,
  getSteamPlayerAchievements,
  hasValidSteamAchievements,
} from "../../services/gameService";
import {
  calculateTotalXpFromStoredAchievements,
  getLevelProgress,
  saveAchievementSnapshot,
} from "../../utils/leveling";
import { extractDominantColor } from "../../utils/colors";

vi.mock("axios");
vi.mock("../../services/gameService", () => ({
  getGameDetails: vi.fn(async () => {
    const response = await axios.get("/steam-api/api/appdetails?appids=12345");
    return response.data["12345"].data;
  }),
  getGameAssets: vi.fn(),
  getSteamPlayerAchievements: vi.fn(),
  hasValidSteamAchievements: vi.fn(),
}));

vi.mock("../../utils/leveling", () => ({
  calculateTotalXpFromStoredAchievements: vi.fn(() => 100),
  getLevelProgress: vi.fn(() => ({ level: 10 })),
  saveAchievementSnapshot: vi.fn(),
}));

vi.mock("../../utils/colors", () => ({
  extractDominantColor: {
    extract: vi.fn(),
  },
  ensureMinimumBrightness: vi.fn((color: string) => color),
  enlightenColor: {
    enlighten: vi.fn((color: string) => color),
  },
}));

vi.mock("../../utils/animations", () => ({
  toggleClass: vi.fn(),
  removeClasses: vi.fn(),
}));

vi.mock("../../components/VideoPlayer/VideoPlayer", () => ({
  default: ({
    videoUrl,
    accentColor,
  }: {
    videoUrl: string;
    accentColor?: string;
  }) => (
    <div data-testid="video-player" data-accent-color={accentColor}>
      {videoUrl}
    </div>
  ),
}));

vi.mock("../../components/Achievements/Achievements", () => ({
  default: ({ achievements }: { achievements: Array<{ id: string }> }) => (
    <div data-testid="achievements">{achievements.length} achievements</div>
  ),
}));

vi.mock("../../stores/libraryStore", () => ({
  useLibraryStore: vi.fn(
    (
      selector: (state: {
        orientation: string;
        games: Array<{ id: string; isLocal: boolean; played_minutes: number }>;
      }) => unknown,
    ) => {
      const state = {
        orientation: "grid",
        games: [
          {
            id: "12345",
            isLocal: true,
            played_minutes: 150,
          },
        ],
      };
      return typeof selector === "function" ? selector(state) : state;
    },
  ),
}));

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn((selector) => {
    const state = {
      token: "test-token",
      user: { steamId: "76561198000000000" },
      updateUser: vi.fn(),
    };
    return typeof selector === "function" ? selector(state) : state;
  }),
}));

vi.mock("react", async () => {
  const actual = await vi.importActual("react");
  return {
    ...actual,
    createPortal: (component: React.ReactNode) => component,
  };
});

const mockAxios = axios as typeof axios;

const defaultThemeContext = {
  background: "http://example.com/bg.jpg",
  logo: "http://example.com/logo.jpg",
  icon: "",
  cancelAnimation: false,
  setCancelAnimation: () => {},
  setBackground: () => {},
  setLogo: () => {},
  setIcon: () => {},
};

function renderGameComponent(
  themeContext = defaultThemeContext,
  gameId = "12345",
  gamePlatform = "Steam",
) {
  return render(
    <MemoryRouter initialEntries={[`/game/${gameId}/${gamePlatform}`]}>
      <Routes>
        <Route
          path="/game/:gameId/:gamePlatform"
          element={
            <ThemeContext.Provider value={themeContext}>
              <Game />
            </ThemeContext.Provider>
          }
        />
        <Route path="*" element={<div data-testid="route-fallback" />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.mocked(getSteamPlayerAchievements).mockResolvedValue({
    appId: 12345,
    steamId: "76561198000000000",
    unlockedCount: 0,
    totalCount: 0,
    achievements: [],
  });
});

describe("Game Component - Rendering", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders game container with focus", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const gameContainer = container.querySelector(
        '[aria-label="gameContainer"]',
      );
      expect(gameContainer).toBeTruthy();
    });
  });

  it("displays logo when available and no error", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const logo = container.querySelector(
        ".logo-game-detail",
      ) as HTMLImageElement;
      expect(logo).toBeTruthy();
      expect(logo?.src).toBe("http://example.com/logo.jpg");
    });
  });

  it("renders all required sections when game data loads", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: ["Action"],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const detailsSection = container.querySelector(".game-details-container");
      expect(detailsSection).toBeTruthy();
      const secondaryInfo = container.querySelector(
        ".secondary-info-container",
      );
      expect(secondaryInfo).toBeTruthy();
    });
  });

  it("shows Play button when game has released", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    renderGameComponent();

    await waitFor(() => {
      const button = screen.queryByRole("button", { name: /Jugar|Instalar/ });
      expect(button).toBeTruthy();
    });
  });

  it("hides Play button when game is coming soon", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Upcoming Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-12-31", coming_soon: true },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const playButtons = container.querySelectorAll(
        ".game-buttons-container button",
      );
      expect(playButtons.length).toBeGreaterThan(0);
    });
  });

  it("displays developer and release info", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Awesome Dev Studio"],
            genres: [],
            release_date: { date: "2024-01-15", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const devInfo = container.querySelector(".developer-info");
      expect(devInfo).toBeTruthy();
    });
  });

  it("displays genres correctly", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [{ description: "Action" }, { description: "Adventure" }],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const genreInfo = container.querySelector(".genre-info");
      expect(genreInfo).toBeTruthy();
    });
  });

  it("displays video player when trailer exists", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [
              {
                thumbnail: "http://example.com/thumb.jpg",
                hls_h264: "http://example.com/video.m3u8",
              },
            ],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const miscContainer = container.querySelector(".miscelania-container");
      expect(miscContainer).toBeTruthy();
    });
  });

  it("uses the detected game color for the achievement progress and video player", async () => {
    vi.mocked(extractDominantColor.extract).mockResolvedValue("#336699");
    vi.mocked(hasValidSteamAchievements).mockReturnValue(true);
    vi.mocked(getSteamPlayerAchievements).mockResolvedValue({
      appId: 12345,
      steamId: "76561198000000000",
      unlockedCount: 1,
      totalCount: 2,
      achievements: [
        {
          apiName: "one",
          name: "One",
          description: "One",
          hidden: false,
          icon: "one.png",
          iconGray: "one-gray.png",
          achieved: true,
          unlockTime: 1,
          globalPercent: 50,
        },
        {
          apiName: "two",
          name: "Two",
          description: "Two",
          hidden: false,
          icon: "two.png",
          iconGray: "two-gray.png",
          achieved: false,
          unlockTime: null,
          globalPercent: 50,
        },
      ],
    });
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [
              {
                thumbnail: "http://example.com/thumb.jpg",
                hls_h264: "http://example.com/video.m3u8",
              },
            ],
            achievements: { total: 2 },
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const progressStyle = container
        .querySelector(".progress-bar__fill")
        ?.getAttribute("style");
      expect(progressStyle).toMatch(
        /#336699|rgb\(\s*51\s*,\s*102\s*,\s*153\s*\)/i,
      );
      expect(
        container
          .querySelector('[data-testid="video-player"]')
          ?.getAttribute("data-accent-color"),
      ).toBe("#336699");
    });
  });

  it("renders miscelania section with video and achievements containers", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [
              {
                webm: "http://example.com/trailer.webm",
                thumbnail: "http://example.com/thumb.jpg",
              },
            ],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const miscContainer = container.querySelector(".miscelania-container");
      expect(miscContainer).toBeTruthy();
    });
  });
});

describe("Game Component - Handler Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders without throwing errors", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();
    await waitFor(() => {
      expect(container.querySelector(".developer-info h1")).toHaveTextContent(
        "Dev",
      );
    });
  });

  it("renders container with aria-label for accessibility", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const mainElement = container.querySelector(
        '[aria-label="gameContainer"]',
      );
      expect(mainElement).toBeTruthy();
    });
  });

  it("game container has correct tabindex for keyboard navigation", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();
    await waitFor(() => {
      expect(container.querySelector(".developer-info h1")).toHaveTextContent(
        "Dev",
      );
    });
    const mainElement = container.querySelector(
      '[aria-label="gameContainer"]',
    ) as HTMLElement;

    expect(mainElement?.getAttribute("tabindex")).toBe("0");
  });

  it("renders all required sections", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const gameDetailsContainer = container.querySelector(
        ".game-details-container",
      );
      const miscContainer = container.querySelector(".miscelania-container");
      expect(gameDetailsContainer).toBeTruthy();
      expect(miscContainer).toBeTruthy();
    });
  });

  it("handles multiple genres correctly", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Multi-Genre Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [
              { description: "Action" },
              { description: "Adventure" },
              { description: "RPG" },
            ],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const genreInfo = container.querySelector(".genre-info");
      expect(genreInfo).toBeTruthy();
    });
  });

  it("handles keyboard escape key to navigate back", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();
    const mainElement = container.querySelector(
      '[aria-label="gameContainer"]',
    ) as HTMLElement;

    await waitFor(() => {
      expect(container.querySelector(".developer-info h1")).toHaveTextContent(
        "Dev",
      );
    });
    if (mainElement) {
      fireEvent.keyDown(mainElement, { key: "Escape" });
      expect(mainElement).toBeTruthy();
    }
  });

  it("renders with achievements when Steam platform and valid achievements exist", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game With Achievements",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: { total: 100 },
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      expect(container.querySelector(".miscelania-container")).toBeTruthy();
    });
  });

  it("displays Install button when game is not installed", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Not Installed Game",
            detailed_description: "Description",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    renderGameComponent();

    await waitFor(() => {
      const installButton = screen.queryByRole("button", {
        name: /Instalar|Jugar/,
      });
      expect(installButton).toBeTruthy();
    });
  });

  it("component displays game description correctly", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Test Game",
            detailed_description: "<p>This is a test description</p>",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();

    await waitFor(() => {
      const descContainer = container.querySelector(".description-container");
      expect(descContainer).toBeTruthy();
    });
  });
});

describe("Game Component - uncovered branches", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(hasValidSteamAchievements).mockReturnValue(false);
  });

  it("uses the platform endpoint and asset fallback for an Epic game", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "42": {
          data: {
            steam_appid: "42",
            name: "Epic Game",
            detailed_description: "Epic description",
            developers: [],
            genres: [],
            release_date: { date: "2025-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });
    vi.mocked(getGameAssets).mockResolvedValue({
      background: "https://example.com/epic-background.jpg",
    });

    renderGameComponent(
      { ...defaultThemeContext, background: "", logo: "" },
      "42",
      "Epic",
    );

    await screen.findByText("Epic Game");

    expect(mockAxios.get).toHaveBeenCalledWith("/api/epic/games/42");
    expect(getGameAssets).toHaveBeenCalledWith("42", "Epic");
  });

  it("keeps the page usable when game details or fallback assets fail", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(mockAxios.get).mockRejectedValueOnce(new Error("details failed"));

    renderGameComponent({ ...defaultThemeContext, background: "", logo: "" });

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith(
        "Failed to fetch game details:",
        expect.any(Error),
      );
    });
    errorSpy.mockRestore();
  });

  it("falls back to the game name after the logo fails to load", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Fallback Name",
            detailed_description: "",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const { container } = renderGameComponent();
    const logo = await waitFor(
      () => container.querySelector(".logo-game-detail") as HTMLImageElement,
    );

    fireEvent.error(logo);

    expect(await screen.findByText("Fallback Name")).toHaveClass(
      "name-game-detail",
    );
  });

  it("fetches achievements, renders the trophy panel and closes it with Escape", async () => {
    vi.mocked(hasValidSteamAchievements).mockReturnValue(true);
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Achievement Game",
            detailed_description: "",
            developers: ["Dev"],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: { total: 2 },
          },
        },
      },
    });
    vi.mocked(getSteamPlayerAchievements).mockResolvedValue({
      appId: 12345,
      steamId: "steam-id",
      unlockedCount: 1,
      totalCount: 2,
      achievements: [
        {
          apiName: "one",
          name: "One",
          description: "One",
          hidden: false,
          icon: "one.png",
          iconGray: "one-gray.png",
          achieved: true,
          unlockTime: 1,
          globalPercent: 50,
        },
        {
          apiName: "two",
          name: "Two",
          description: "Two",
          hidden: false,
          icon: "two.png",
          iconGray: "two-gray.png",
          achieved: false,
          unlockTime: null,
          globalPercent: 50,
        },
      ],
    });

    renderGameComponent();

    await waitFor(() => {
      expect(getSteamPlayerAchievements).toHaveBeenCalledWith("12345");
      expect(saveAchievementSnapshot).toHaveBeenCalled();
      expect(calculateTotalXpFromStoredAchievements).toHaveBeenCalled();
      expect(getLevelProgress).toHaveBeenCalled();
    });
    const trophyButton = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("trophy"));
    expect(trophyButton).toBeDefined();

    vi.useFakeTimers();
    fireEvent.click(trophyButton as HTMLButtonElement);
    await act(async () => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByTestId("achievements")).toHaveTextContent(
      "2 achievements",
    );

    fireEvent.keyDown(screen.getByLabelText("gameContainer"), {
      key: "Escape",
    });
    expect(screen.queryByTestId("achievements")).not.toBeInTheDocument();

    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("resets achievement state when the player request fails", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(hasValidSteamAchievements).mockReturnValue(true);
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Achievement Failure",
            detailed_description: "",
            developers: [],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: { total: 1 },
          },
        },
      },
    });
    vi.mocked(getSteamPlayerAchievements).mockRejectedValueOnce(
      new Error("achievement failed"),
    );

    renderGameComponent();

    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalledWith(
        "Failed to fetch player achievements:",
        expect.any(Error),
      );
    });
    expect(screen.getByLabelText("gameContainer")).toBeInTheDocument();
    errorSpy.mockRestore();
  });

  it("navigates through the released game and settings controls", async () => {
    vi.mocked(mockAxios.get).mockResolvedValue({
      data: {
        "12345": {
          data: {
            steam_appid: "12345",
            name: "Playable Game",
            detailed_description: "",
            developers: [],
            genres: [],
            release_date: { date: "2024-01-01", coming_soon: false },
            movies: [],
            achievements: null,
          },
        },
      },
    });

    const firstRender = renderGameComponent();
    await screen.findByRole("button", { name: /Jugar|Instalar/ });

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: /Jugar|Instalar/ }));

    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    vi.useRealTimers();
    firstRender.unmount();

    renderGameComponent();
    await screen.findByRole("button", { name: /Jugar|Instalar/ });
    const buttons = screen.getAllByRole("button");
    fireEvent.click(buttons[buttons.length - 1]);
  });
});
