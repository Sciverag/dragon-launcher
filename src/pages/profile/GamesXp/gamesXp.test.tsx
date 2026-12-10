import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import GamesXp from "./gamesXp";
import * as gameService from "../../../services/gameService";
import * as userService from "../../../services/userService";
import { useAuthStore } from "../../../stores/authStore";
import { useLibraryStore } from "../../../stores/libraryStore";
import * as levelingUtils from "../../../utils/leveling";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: () => ({ userId: "test-user-123" }),
  };
});

vi.mock("../../../services/gameService");
vi.mock("../../../services/userService");
vi.mock("../../../utils/leveling");
vi.mock("../../../stores/authStore");
vi.mock("../../../stores/libraryStore");

const mockGameService = vi.mocked(gameService);
const mockUserService = vi.mocked(userService);
const mockLevelingUtils = vi.mocked(levelingUtils);
const mockAuthStore = vi.mocked(useAuthStore);
const mockLibraryStore = vi.mocked(useLibraryStore);

const mockSnapshot = {
  appId: "12345",
  achievements: [
    {
      achieved: true,
      name: "Logro 1",
      apiName: "ACHIEVEMENT_1",
      description: "Test achievement 1",
      hidden: false,
      icon: "http://example.com/icon1.jpg",
      iconGray: "http://example.com/icon1_gray.jpg",
      displayName: "Achievement 1",
      unlockedTime: Math.floor(Date.now() / 1000),
      unlockTime: Math.floor(Date.now() / 1000),
      globalPercent: 45.5,
    },
    {
      achieved: true,
      name: "Logro 2",
      apiName: "ACHIEVEMENT_2",
      description: "Test achievement 2",
      hidden: false,
      icon: "http://example.com/icon2.jpg",
      iconGray: "http://example.com/icon2_gray.jpg",
      displayName: "Achievement 2",
      unlockedTime: Math.floor(Date.now() / 1000),
      unlockTime: Math.floor(Date.now() / 1000),
      globalPercent: 32.3,
    },
    {
      achieved: false,
      name: "Logro 3",
      apiName: "ACHIEVEMENT_3",
      description: "Test achievement 3",
      hidden: false,
      icon: "http://example.com/icon3.jpg",
      iconGray: "http://example.com/icon3_gray.jpg",
      displayName: "Achievement 3",
      unlockedTime: 0,
      unlockTime: 0,
      globalPercent: 15.2,
    },
  ],
  updatedAt: Math.floor(Date.now() / 1000),
};

const defaultAuthState = {
  user: {
    id: "test-user-123",
    email: "test@example.com",
    username: "testuser",
    level: 1,
    xp: 0,
  },
  isLoggedIn: true,
  token: null,
  refreshToken: null,
  isRecalculatingAchievements: false,
  achievements: [],
  achievementsLastUpdated: null,
  currentAchievements: [],
  currentAchievementsLastUpdated: null,
  apiKey: null,
  steamId: null,
  error: null,
  loading: false,
  login: vi.fn(),
  register: vi.fn(),
  updateUser: vi.fn(),
  claimTitle: vi.fn(),
  logout: vi.fn(),
  recalculateAchievements: vi.fn(),
  setApiKey: vi.fn(),
  setSteamId: vi.fn(),
  equipTitle: vi.fn(),
  recalculateUserLevelFromAchievements: vi.fn(),
  refreshSession: vi.fn(),
  checkAuth: vi.fn(),
} satisfies Record<string, unknown>;

const defaultLibraryState = {
  games: [
    {
      id: "12345",
      name: "Test Game",
      header: "http://example.com/header.jpg",
      background: undefined,
      cover: undefined,
      platform: "Steam" as const,
      last_played: 0,
    },
  ],
  orientation: "grid" as const,
  hasLoadedGames: true,
  setOrientation: vi.fn(),
  setGames: vi.fn(),
  resetLibrary: vi.fn(),
} satisfies Record<string, unknown>;

function renderGamesXp(
  authState = defaultAuthState,
  libraryState = defaultLibraryState,
) {
  mockAuthStore.mockImplementation((selector) => selector(authState));
  mockLibraryStore.mockImplementation((selector) => selector(libraryState));

  return render(
    <MemoryRouter initialEntries={["/profile/test-user-123/xp"]}>
      <GamesXp />
    </MemoryRouter>,
  );
}

describe("GamesXp Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mockLevelingUtils.readAchievementSnapshots).mockReturnValue([
      mockSnapshot,
    ]);
    vi.mocked(mockLevelingUtils.calculateXpFromAchievements).mockReturnValue(
      100,
    );
  });

  it("should not load public data when viewing own profile", async () => {
    renderGamesXp();

    await waitFor(() => {
      expect(
        mockUserService.getPublicAchievementsOverview,
      ).not.toHaveBeenCalled();
    });
  });

  it("should load public data successfully for another user's profile", async () => {
    const publicOverview = {
      games: [
        {
          id: "67890",
          name: "Public Game",
          header: "http://example.com/public-header.jpg",
          background: undefined,
          cover: undefined,
          platform: "Steam" as const,
          last_played: Math.floor(Date.now() / 1000),
        },
      ],
      snapshots: [
        {
          appId: "67890",
          achievements: [
            {
              achieved: true,
              name: "Public Achievement",
              apiName: "PUBLIC_ACH_1",
              description: "A public achievement",
              hidden: false,
              icon: "http://example.com/icon.jpg",
              iconGray: "http://example.com/icon_gray.jpg",
              displayName: "Public Achievement",
              unlockedTime: Math.floor(Date.now() / 1000),
              unlockTime: Math.floor(Date.now() / 1000),
              globalPercent: 50.0,
            },
          ],
          updatedAt: Math.floor(Date.now() / 1000),
        },
      ],
    };

    vi.mocked(mockUserService.getPublicAchievementsOverview).mockResolvedValue(
      publicOverview,
    );

    renderGamesXp({
      ...defaultAuthState,
      user: {
        id: "different-user",
        email: "different@example.com",
        username: "differentuser",
        level: 5,
        xp: 1000,
      },
    });

    await waitFor(() => {
      expect(
        mockUserService.getPublicAchievementsOverview,
      ).toHaveBeenCalledWith("test-user-123");
    });
  });

  it("should handle error when loading public data", async () => {
    vi.mocked(mockUserService.getPublicAchievementsOverview).mockRejectedValue(
      new Error("Failed to load"),
    );
    mockAuthStore.mockImplementation((selector) =>
      selector({
        ...defaultAuthState,
        user: {
          id: "different-user",
          email: "different@example.com",
          username: "differentuser",
          level: 5,
          xp: 1000,
        },
      }),
    );

    renderGamesXp({
      ...defaultAuthState,
      user: {
        id: "different-user",
        email: "different@example.com",
        username: "differentuser",
        level: 5,
        xp: 1000,
      },
    });

    await waitFor(() => {
      expect(mockUserService.getPublicAchievementsOverview).toHaveBeenCalled();
    });

    expect(
      screen.getByText(/No hay datos de logros todavia/),
    ).toBeInTheDocument();
  });

  it("should resolve missing game details from API", async () => {
    const missingSnapshot = {
      appId: "99999",
      achievements: [
        {
          achieved: true,
          name: "Missing Achievement",
          apiName: "MISSING_1",
          description: "Missing achievement",
          hidden: false,
          icon: "http://example.com/icon.jpg",
          iconGray: "http://example.com/icon_gray.jpg",
          displayName: "Missing Achievement",
          unlockedTime: Math.floor(Date.now() / 1000),
          unlockTime: Math.floor(Date.now() / 1000),
          globalPercent: 10.0,
        },
      ],
      updatedAt: Math.floor(Date.now() / 1000),
    };

    vi.mocked(mockLevelingUtils.readAchievementSnapshots).mockReturnValue([
      missingSnapshot,
    ]);
    mockLibraryStore.mockImplementation((selector) =>
      selector({
        ...defaultLibraryState,
        games: [],
      }),
    );

    mockGameService.getGameDetails.mockResolvedValue({
      name: "Resolved Game",
      header_image: "http://example.com/resolved.jpg",
    });

    renderGamesXp();

    await waitFor(() => {
      expect(mockGameService.getGameDetails).toHaveBeenCalledWith("99999");
    });
  });

  it("should use fallback names when API details are not available", async () => {
    const missingSnapshot = {
      appId: "99999",
      achievements: [
        {
          achieved: true,
          name: "Achievement 1",
          apiName: "ACH_1",
          description: "Test",
          hidden: false,
          icon: "http://example.com/icon.jpg",
          iconGray: "http://example.com/icon_gray.jpg",
          displayName: "Achievement 1",
          unlockedTime: Math.floor(Date.now() / 1000),
          unlockTime: Math.floor(Date.now() / 1000),
          globalPercent: 50,
        },
        {
          achieved: false,
          name: "Achievement 2",
          apiName: "ACH_2",
          description: "Test",
          hidden: false,
          icon: "http://example.com/icon.jpg",
          iconGray: "http://example.com/icon_gray.jpg",
          displayName: "Achievement 2",
          unlockedTime: 0,
          unlockTime: 0,
          globalPercent: 25,
        },
      ],
      updatedAt: Math.floor(Date.now() / 1000),
    };

    vi.mocked(mockLevelingUtils.readAchievementSnapshots).mockReturnValue([
      missingSnapshot,
    ]);
    mockLibraryStore.mockImplementation((selector) =>
      selector({
        ...defaultLibraryState,
        games: [],
      }),
    );

    mockGameService.getGameDetails.mockRejectedValue(new Error("Not found"));

    renderGamesXp();

    await waitFor(() => {
      expect(screen.getByText(/Juego 99999/)).toBeInTheDocument();
    });
  });

  it("should calculate total XP and sort games by XP descending", async () => {
    const snapshots = [
      {
        appId: "111",
        achievements: [
          {
            achieved: true,
            name: "Achievement 1",
            apiName: "ACH_1",
            description: "Test",
            hidden: false,
            icon: "icon.jpg",
            iconGray: "icon_gray.jpg",
            displayName: "Ach 1",
            unlockedTime: 0,
            unlockTime: 0,
            globalPercent: 50,
          },
          {
            achieved: false,
            name: "Achievement 2",
            apiName: "ACH_2",
            description: "Test",
            hidden: false,
            icon: "icon.jpg",
            iconGray: "icon_gray.jpg",
            displayName: "Ach 2",
            unlockedTime: 0,
            unlockTime: 0,
            globalPercent: 25,
          },
        ],
        updatedAt: Math.floor(Date.now() / 1000),
      },
      {
        appId: "222",
        achievements: [
          {
            achieved: true,
            name: "Achievement 1",
            apiName: "ACH_1",
            description: "Test",
            hidden: false,
            icon: "icon.jpg",
            iconGray: "icon_gray.jpg",
            displayName: "Ach 1",
            unlockedTime: 0,
            unlockTime: 0,
            globalPercent: 50,
          },
          {
            achieved: true,
            name: "Achievement 2",
            apiName: "ACH_2",
            description: "Test",
            hidden: false,
            icon: "icon.jpg",
            iconGray: "icon_gray.jpg",
            displayName: "Ach 2",
            unlockedTime: 0,
            unlockTime: 0,
            globalPercent: 50,
          },
          {
            achieved: false,
            name: "Achievement 3",
            apiName: "ACH_3",
            description: "Test",
            hidden: false,
            icon: "icon.jpg",
            iconGray: "icon_gray.jpg",
            displayName: "Ach 3",
            unlockedTime: 0,
            unlockTime: 0,
            globalPercent: 25,
          },
        ],
        updatedAt: Math.floor(Date.now() / 1000),
      },
    ];

    mockLevelingUtils.readAchievementSnapshots.mockReturnValue(snapshots);
    mockLevelingUtils.calculateXpFromAchievements.mockImplementation(
      (achievements) => {
        if (!achievements) return 0;
        const unlocked = achievements.filter((a) => a.achieved).length;
        return unlocked * 50;
      },
    );

    mockLibraryStore.mockImplementation((selector) =>
      selector({
        games: [
          {
            id: "111",
            name: "Game 111",
            header: undefined,
            background: undefined,
            cover: undefined,
            platform: "Steam",
            last_played: 0,
          },
          {
            id: "222",
            name: "Game 222",
            header: undefined,
            background: undefined,
            cover: undefined,
            platform: "Steam",
            last_played: 0,
          },
        ],
        orientation: "grid" as const,
        hasLoadedGames: true,
        setOrientation: vi.fn(),
        setGames: vi.fn(),
        resetLibrary: vi.fn(),
      }),
    );

    renderGamesXp();

    await waitFor(() => {
      expect(screen.getByText(/100 XP/)).toBeInTheDocument();
      expect(screen.getByText(/150 XP/)).toBeInTheDocument();
    });
  });

  it("should display empty state when no games have XP data", async () => {
    mockLevelingUtils.readAchievementSnapshots.mockReturnValue([]);
    mockLibraryStore.mockImplementation((selector) =>
      selector({
        games: [],
        orientation: "grid" as const,
        hasLoadedGames: true,
        setOrientation: vi.fn(),
        setGames: vi.fn(),
        resetLibrary: vi.fn(),
      }),
    );

    renderGamesXp();

    await waitFor(() => {
      expect(
        screen.getByText(/No hay datos de logros todavia/),
      ).toBeInTheDocument();
    });
  });

  it("should render game list with hero image and achievement count", async () => {
    renderGamesXp();

    await waitFor(() => {
      expect(screen.getByText("Test Game")).toBeInTheDocument();
      expect(screen.getByText(/2\/3 logros desbloqueados/)).toBeInTheDocument();
    });

    const heroImage = screen.getByAltText(/Hero de Test Game/);
    expect(heroImage).toHaveAttribute("src", "http://example.com/header.jpg");
  });
});
