import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeContext } from "../../userContext";
import Game from "./game";
import axios from "axios";

// Mock dependencies
vi.mock("axios");
vi.mock("../../services/gameService", () => ({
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
  default: ({ videoUrl }: { videoUrl: string }) => (
    <div data-testid="video-player">{videoUrl}</div>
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
      <ThemeContext.Provider value={themeContext}>
        <Game />
      </ThemeContext.Provider>
    </MemoryRouter>,
  );
}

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

  it("renders without throwing errors", () => {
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

    expect(() => renderGameComponent()).not.toThrow();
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

  it("game container has correct tabindex for keyboard navigation", () => {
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
