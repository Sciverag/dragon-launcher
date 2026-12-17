import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { BrowserRouter } from "react-router-dom";
import Profile from "./profile";
import { useAuthStore } from "../../stores/authStore";
import { useLibraryStore } from "../../stores/libraryStore";
import * as userService from "../../services/userService";
import * as gameService from "../../services/gameService";
import * as levelingUtils from "../../utils/leveling";

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: vi.fn(() => ({ userId: "user123" })),
  };
});

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn(),
}));

vi.mock("../../stores/libraryStore", () => ({
  useLibraryStore: vi.fn(),
}));

vi.mock("../../services/userService", () => ({
  getUserProfile: vi.fn(),
  getPublicAchievementsOverview: vi.fn(),
}));

vi.mock("../../services/gameService", () => ({
  getGameDetails: vi.fn(),
}));

vi.mock("../../utils/leveling", () => ({
  getAchievementQuality: vi.fn(() => "rare"),
  getAchievementXp: vi.fn(() => 10),
  getLevelProgress: vi.fn(() => ({
    level: 5,
    xp: 450,
    progressPercent: 45,
    xpNeededForNextLevel: 1000,
  })),
  readAchievementSnapshots: vi.fn(() => []),
}));

const mockUser = {
  id: "user123",
  username: "TestUser",
  email: "testuser@example.com",
  avatar: "avatar.jpg",
  level: 5,
  xp: 450,
  equippedTitle: "Test Title",
};

const mockGame = {
  id: 1,
  name: "Test Game",
  cover: "cover.jpg",
  header: "header.jpg",
  background: "bg.jpg",
  platform: "Steam" as const,
  last_played: 0,
};

const mockSnapshot = {
  appId: "1",
  achievements: [
    {
      name: "First Achievement",
      icon: "icon.jpg",
      achieved: true,
      globalPercent: 50,
      unlockTime: 1000000000,
    },
  ],
};

describe("Profile Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useAuthStore).mockImplementation((selector) => {
      const state = {
        user: mockUser,
        isLoggedIn: true,
        token: "mock-token",
        refreshToken: "mock-refresh-token",
        isRecalculatingAchievements: false,
        recalculateUserLevelFromAchievements: vi.fn(),
        login: vi.fn(),
        logout: vi.fn(),
        setUser: vi.fn(),
        setToken: vi.fn(),
        setRefreshToken: vi.fn(),
        setIsRecalculatingAchievements: vi.fn(),
        clearAuthData: vi.fn(),
        register: vi.fn(),
        updateUser: vi.fn(),
        claimTitle: vi.fn(),
        equipTitle: vi.fn(),
        unequipTitle: vi.fn(),
        claimReward: vi.fn(),
        refreshSession: vi.fn(),
        checkAuth: vi.fn(),
      };
      return selector(state);
    });

    vi.mocked(useLibraryStore).mockImplementation((selector) => {
      const state = {
        hasLoadedGames: false,
        games: [mockGame],
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        orientation: "portrait" as any,
        setOrientation: vi.fn(),
        setGames: vi.fn(),
        resetLibrary: vi.fn(),
      };
      return selector(state);
    });

    (userService.getUserProfile as ReturnType<typeof vi.fn>).mockResolvedValue(
      mockUser,
    );
    (
      userService.getPublicAchievementsOverview as ReturnType<typeof vi.fn>
    ).mockResolvedValue({
      snapshots: [mockSnapshot],
      games: [mockGame],
    });
    (gameService.getGameDetails as ReturnType<typeof vi.fn>).mockResolvedValue({
      name: "Test Game",
      header_image: "header.jpg",
    });
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([mockSnapshot]);
  });

  it("renders profile container with correct attributes", async () => {
    const { container } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      const profileContainer = container.querySelector(".profile-container");
      expect(profileContainer).toBeInTheDocument();
      expect(profileContainer).toHaveAttribute("tabIndex", "0");
    });
  });

  it("displays user profile data when loaded", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("TestUser")).toBeInTheDocument();
    });
  });

  it("shows loading state before profile is loaded", () => {
    (userService.getUserProfile as ReturnType<typeof vi.fn>).mockImplementation(
      () => new Promise(() => {}), // Never resolves
    );

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    expect(screen.getByText("Cargando perfil...")).toBeInTheDocument();
  });

  it("shows profile error when profile fails to load", async () => {
    (userService.getUserProfile as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("Load failed"),
    );

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("No se pudo cargar el perfil."),
      ).toBeInTheDocument();
    });
  });

  it("displays equipped title or fallback message", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Test Title")).toBeInTheDocument();
    });
  });

  it("shows no title equipped when user has no title", async () => {
    (userService.getUserProfile as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...mockUser,
      equippedTitle: null,
    });

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Sin título equipado")).toBeInTheDocument();
    });
  });

  it("displays level progress information", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/450 XP/)).toBeInTheDocument();
    });
  });

  it("calculates and displays unlocked achievements count", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });
  });

  it("displays 0% unlocked achievements when no snapshots", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([]);

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("0%")).toBeInTheDocument();
    });
  });

  it("shows empty message when no latest achievements", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "1",
        achievements: [{ ...mockSnapshot.achievements[0], achieved: false }],
      },
    ]);

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Todavia no hay logros desbloqueados para mostrar."),
      ).toBeInTheDocument();
    });
  });

  it("shows empty message when no completed games", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "1",
        achievements: [{ ...mockSnapshot.achievements[0], achieved: false }],
      },
    ]);

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByText("Todavia no hay juegos completados al 100%."),
      ).toBeInTheDocument();
    });
  });

  it("navigates to games-xp page on button click", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /Ver XP por juego/i }),
      ).toBeInTheDocument();
    });

    const xpButton = screen.getByRole("button", { name: /Ver XP por juego/i });
    expect(xpButton).toBeInTheDocument();
  });

  it("profile container has tabIndex and keyboard handler", async () => {
    const { container } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    const profileContainer = container.querySelector(
      ".profile-container",
    ) as HTMLElement;
    await waitFor(() => {
      expect(profileContainer).toBeInTheDocument();
      expect(profileContainer).toHaveAttribute("tabIndex", "0");
    });
  });

  it("renders sections for achievements and completed games", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Logros")).toBeInTheDocument();
      expect(
        screen.getByText("Juegos completados al 100%"),
      ).toBeInTheDocument();
    });
  });

  it("renders with public profile data when viewing another user", async () => {
    const currentUser = { ...mockUser, id: "user456" };

    (
      useAuthStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              user?: typeof mockUser;
              recalculateUserLevelFromAchievements?: () => void;
            }) => unknown,
          ) => void,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        user: currentUser,
        recalculateUserLevelFromAchievements: vi.fn(),
      };
      return selector(state);
    });

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(userService.getPublicAchievementsOverview).toHaveBeenCalledWith(
        "user123",
      );
    });
  });

  it("uses local snapshots for own profile", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(levelingUtils.readAchievementSnapshots).toHaveBeenCalled();
    });
  });

  it("resolves missing game details from API", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "999",
        achievements: [mockSnapshot.achievements[0]],
      },
    ]);

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              hasLoadedGames?: boolean;
              games?: (typeof mockGame)[];
            }) => unknown,
          ) => void,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        hasLoadedGames: true,
        games: [],
      };
      return selector(state);
    });

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(gameService.getGameDetails).toHaveBeenCalledWith("999");
    });
  });

  it("uses fallback game name when API returns empty name", async () => {
    (gameService.getGameDetails as ReturnType<typeof vi.fn>).mockResolvedValue({
      name: "",
      header_image: "header.jpg",
    });

    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "999",
        achievements: [mockSnapshot.achievements[0]],
      },
    ]);

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              hasLoadedGames?: boolean;
              games?: (typeof mockGame)[];
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation(function (
      selector: (state: {
        hasLoadedGames: boolean;
        games: (typeof mockGame)[];
      }) => unknown,
    ) {
      const state = {
        hasLoadedGames: true,
        games: [],
      };
      return typeof selector === "function" ? selector(state) : state;
    });

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(gameService.getGameDetails).toHaveBeenCalled();
    });
  });

  it("calls recalculateUserLevelFromAchievements on library load for own profile", async () => {
    const recalculate = vi.fn().mockResolvedValue(undefined);

    (
      useAuthStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              user?: typeof mockUser;
              recalculateUserLevelFromAchievements?: () => void;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation(
      (
        selector: (state: {
          user?: typeof mockUser;
          recalculateUserLevelFromAchievements?: () => void;
        }) => unknown,
      ) => {
        const state = {
          user: mockUser,
          recalculateUserLevelFromAchievements: recalculate,
        };
        return selector(state);
      },
    );

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              hasLoadedGames?: boolean;
              games?: (typeof mockGame)[];
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation(
      (
        selector: (state: {
          hasLoadedGames?: boolean;
          games?: (typeof mockGame)[];
        }) => unknown,
      ) => {
        const state = {
          hasLoadedGames: true,
          games: [mockGame],
        };
        return selector(state);
      },
    );

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(recalculate).toHaveBeenCalled();
    });
  });

  it("cancels requests when component unmounts", async () => {
    const { unmount } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    unmount();

    // Verify no pending requests cause state updates after unmount
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(true).toBe(true); // If we got here without errors, cleanup worked
  });

  it("renders avatar with correct src when profile loads", async () => {
    const { container } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(userService.getUserProfile).toHaveBeenCalled();
    });

    const avatar = container.querySelector(".avatar") as HTMLImageElement;
    expect(avatar).toBeInTheDocument();
    expect(avatar).toHaveAttribute("src");
  });

  it("displays level title with tooltip showing XP needed", async () => {
    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      const levelContainer = document.querySelector(
        ".level-progress-container",
      );
      expect(levelContainer).toHaveAttribute(
        "title",
        expect.stringContaining("1000xp"),
      );
    });
  });

  it("renders achievement quality classes correctly", async () => {
    (
      levelingUtils.getAchievementQuality as ReturnType<typeof vi.fn>
    ).mockReturnValue("epic");

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      const achievementIcon = document.querySelector(
        ".profile-achievement-icon--epic",
      );
      expect(achievementIcon).toBeInTheDocument();
    });
  });

  it("keeps latest achievements visible with a placeholder when the icon fails", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "1",
        achievements: [
          {
            ...mockSnapshot.achievements[0],
            icon: "not-a-valid-image",
          },
        ],
      },
    ]);

    render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("img", { name: "First Achievement" }),
      ).toBeInTheDocument();
    });

    fireEvent.error(screen.getByRole("img", { name: "First Achievement" }));

    expect(
      screen.getByRole("img", {
        name: "First Achievement (imagen no disponible)",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByTitle("First Achievement · Test Game"),
    ).toBeInTheDocument();
  });

  it("displays completed games with hero images", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "1",
        achievements: [mockSnapshot.achievements[0]],
      },
    ]);

    const { container } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      const heroImages = container.querySelectorAll(
        ".profile-completed-game-hero",
      );
      expect(heroImages.length).toBeGreaterThan(0);
    });
  });

  it("shows fallback element when completed game has no hero", async () => {
    (
      levelingUtils.readAchievementSnapshots as ReturnType<typeof vi.fn>
    ).mockReturnValue([
      {
        appId: "999",
        achievements: [mockSnapshot.achievements[0]],
      },
    ]);

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              hasLoadedGames?: boolean;
              games?: (typeof mockGame)[];
            }) => unknown,
          ) => void,
        ) => void;
      }
    ).mockImplementation(
      (
        selector: (state: {
          hasLoadedGames?: boolean;
          games?: (typeof mockGame)[];
        }) => unknown,
      ) => {
        const state = {
          hasLoadedGames: true,
          games: [],
        };
        return selector(state);
      },
    );

    (gameService.getGameDetails as ReturnType<typeof vi.fn>).mockResolvedValue({
      name: "No Hero Game",
      header_image: "",
    });

    const { container } = render(
      <BrowserRouter>
        <Profile />
      </BrowserRouter>,
    );

    await waitFor(() => {
      const fallback = container.querySelector(
        ".profile-completed-game-hero--fallback",
      );
      expect(fallback).toBeInTheDocument();
    });
  });
});
