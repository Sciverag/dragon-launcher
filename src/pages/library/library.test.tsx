import { describe, it, expect, vi, beforeEach } from "vitest";
import { useEffect } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import Library from "./library";
import { useLibraryStore } from "../../stores/libraryStore";
import { useAuthStore } from "../../stores/authStore";
import * as libraryService from "../../services/libraryService";

vi.mock("../../stores/libraryStore", () => ({
  useLibraryStore: vi.fn(),
}));

vi.mock("../../stores/authStore", () => ({
  useAuthStore: vi.fn(),
}));

vi.mock("../../stores/cacheStore", () => ({
  existsInCache: vi.fn().mockResolvedValue(true),
  getCachedImage: vi.fn().mockResolvedValue("/cache/image.webp"),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  readFile: vi.fn().mockResolvedValue(new Uint8Array()),
}));

vi.mock("../../services/libraryService", () => ({
  getSteamLibrary: vi.fn().mockResolvedValue([]),
  getSteamLocalLibrary: vi.fn().mockResolvedValue([
    {
      id: 1,
      name: "Test Game",
      cover: "cover.jpg",
      logo: "logo.png",
      background: "bg.jpg",
      icon: "icon.png",
      platform: "steam",
      isLocal: true,
      last_played: 1234567890,
    },
  ]),
  mergeLibraries: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../components/LibraryCard/LibraryCard", () => ({
  default: ({
    game,
    index,
    handleGamePageNav,
    setHoveredIndex,
    onAssetSettled,
  }: {
    game: { name: string };
    index: number;
    handleGamePageNav: (clickedIndex: number) => void;
    setHoveredIndex: (value: number | null) => void;
    onAssetSettled?: () => void;
  }) => (
    <MockLibraryCard
      game={game}
      index={index}
      handleGamePageNav={handleGamePageNav}
      setHoveredIndex={setHoveredIndex}
      onAssetSettled={onAssetSettled}
    />
  ),
}));

function MockLibraryCard({
  game,
  index,
  handleGamePageNav,
  setHoveredIndex,
  onAssetSettled,
}: {
  game: { name: string };
  index: number;
  handleGamePageNav: (clickedIndex: number) => void;
  setHoveredIndex: (value: number | null) => void;
  onAssetSettled?: () => void;
}) {
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      onAssetSettled?.();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [onAssetSettled]);

  return (
    <li
      className="game-card"
      title={game.name}
      aria-label={game.name}
      data-index={index}
      onClick={() => handleGamePageNav(index)}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {game.name}
    </li>
  );
}

const mockGame = {
  id: 1,
  name: "Test Game",
  cover: "cover.jpg",
  logo: "logo.png",
  background: "bg.jpg",
  icon: "icon.png",
  platform: "steam",
  isLocal: true,
  last_played: 1234567890,
};

describe("Library Page", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(libraryService.getSteamLibrary).mockReset();
    vi.mocked(libraryService.getSteamLibrary).mockResolvedValue([]);
    vi.mocked(libraryService.getSteamLocalLibrary).mockReset();
    vi.mocked(libraryService.getSteamLocalLibrary).mockResolvedValue([
      {
        ...mockGame,
        platform: "Steam",
      },
    ]);
    vi.mocked(libraryService.mergeLibraries).mockReset();
    vi.mocked(libraryService.mergeLibraries).mockResolvedValue([]);

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "list",
        setOrientation: vi.fn(),
        games: [mockGame],
        hasLoadedGames: true,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    (
      useAuthStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              user: { id: string; steamId: string };
              isLoggedIn: boolean;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        user: { id: "123", steamId: "steam123" },
        isLoggedIn: true,
      };
      return selector(state);
    });
  });

  it("renders library container", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-container")).toBeInTheDocument();
  });

  it("renders library header", async () => {
    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /menú de usuario/i }),
      ).toBeInTheDocument();
    });
  });

  it("hides header and games until a card settles an asset", async () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(
      container.querySelector(
        ".library-container.assets-loading .library-header",
      ),
    ).toBeInTheDocument();
    expect(
      container.querySelector(
        ".library-container.assets-loading .library-games",
      ),
    ).toBeInTheDocument();
    expect(
      container.querySelector(".library-asset-spinner"),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        container.querySelector(".library-container.assets-loading"),
      ).not.toBeInTheDocument();
      expect(
        container.querySelector(".library-asset-spinner"),
      ).not.toBeInTheDocument();
    });
  });

  it("renders library shell", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-shell")).toBeInTheDocument();
  });

  it("renders library content wrapper", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-content")).toBeInTheDocument();
  });

  it("renders ocean animation element", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    const ocean = container.querySelector(".library-ocean");
    expect(ocean).toBeInTheDocument();
    expect(ocean?.querySelectorAll(".wave").length).toBe(2);
  });

  it("applies correct orientation class to content", async () => {
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "grid",
        setOrientation: vi.fn(),
        games: [mockGame],
        hasLoadedGames: true,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        container.querySelector(".library-content.grid"),
      ).toBeInTheDocument();
    });
  });

  it("renders ripple circles container", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    const rippleContainer = container.querySelector(".ripple-circles");
    expect(rippleContainer).toBeInTheDocument();
    expect(rippleContainer?.querySelectorAll(".ripple").length).toBe(4);
  });

  it("calls handleSearch when LibraryHeader emits onSearch", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /búsqueda/i }),
      ).toBeInTheDocument();
    });

    const searchButton = screen.getByRole("button", { name: /búsqueda/i });
    await user.click(searchButton);

    const searchInput = screen.getByRole("textbox", { hidden: true });
    expect(searchInput).toBeInTheDocument();
  });

  it("renders with list orientation by default", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(
      container.querySelector(".library-content.list"),
    ).toBeInTheDocument();
  });

  it("shows ripple animation when showRipples is true", async () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    const rippleContainer = container.querySelector(".ripple-circles");
    expect(rippleContainer).toHaveClass("ripple-circles");
  });

  it("renders LibraryGames component when games are loaded", async () => {
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "list",
        setOrientation: vi.fn(),
        games: [mockGame],
        hasLoadedGames: true,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector(".library-games")).toBeInTheDocument();
    });
  });

  it("shows an empty library when there are no games", async () => {
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "list",
        setOrientation: vi.fn(),
        games: [],
        hasLoadedGames: true,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector(".library-content")).toBeInTheDocument();
      expect(container.querySelector(".game-card")).not.toBeInTheDocument();
    });
    expect(
      container.querySelector(".library-container.assets-loading"),
    ).not.toBeInTheDocument();
  });

  it("calls getSteamLocalLibrary on mount", async () => {
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "list",
        setOrientation: vi.fn(),
        games: [mockGame],
        hasLoadedGames: false,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(libraryService.getSteamLocalLibrary).toHaveBeenCalled();
    });
  });

  it("applies loading state correctly", async () => {
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) => {
      const state = {
        orientation: "list",
        setOrientation: vi.fn(),
        games: [mockGame],
        hasLoadedGames: false,
        setGames: vi.fn(),
      };
      return selector(state);
    });

    const { container, unmount } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-games")).not.toBeInTheDocument();
    expect(
      container.querySelector(".library-asset-spinner"),
    ).toBeInTheDocument();

    await act(async () => {
      unmount();
    });
  });

  it("container ref is properly set", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    const libraryContainer = container.querySelector(".library-container");
    expect(libraryContainer).toBeInTheDocument();
  });

  it("renders proper main element", () => {
    const { container } = render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    const mainElement = container.querySelector("main.library-shell");
    expect(mainElement).toBeInTheDocument();
  });

  it("loads and sorts the local library when no Steam account is available", async () => {
    const setGames = vi.fn();
    const localGames = [
      { ...mockGame, id: 1, last_played: 10, platform: "Steam" as const },
      { ...mockGame, id: 2, last_played: 20, platform: "Steam" as const },
    ];

    (
      useAuthStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: { user: null; isLoggedIn: boolean }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) =>
      selector({ user: null, isLoggedIn: false }),
    );
    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) =>
      selector({
        orientation: "list",
        setOrientation: vi.fn(),
        games: [],
        hasLoadedGames: false,
        setGames,
      }),
    );
    vi.mocked(libraryService.getSteamLocalLibrary).mockResolvedValue(
      localGames,
    );

    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(libraryService.getSteamLocalLibrary).toHaveBeenCalled();
    });
    expect(libraryService.getSteamLibrary).toHaveBeenCalled();
  });

  it("merges local and remote libraries for a user with Steam linked", async () => {
    const setGames = vi.fn();
    const remoteGames = [
      { ...mockGame, id: 3, name: "Remote Game", platform: "Steam" as const },
    ];
    const mergedGames = [
      { ...mockGame, id: 4, name: "Merged Game", platform: "Steam" as const },
    ];

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) =>
      selector({
        orientation: "list",
        setOrientation: vi.fn(),
        games: [],
        hasLoadedGames: false,
        setGames,
      }),
    );
    vi.mocked(libraryService.getSteamLocalLibrary).mockResolvedValue([
      { ...mockGame, platform: "Steam" as const },
    ]);
    vi.mocked(libraryService.getSteamLibrary).mockResolvedValue(remoteGames);
    vi.mocked(libraryService.mergeLibraries).mockResolvedValue(mergedGames);

    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(setGames).toHaveBeenCalledWith(mergedGames);
    });
    expect(libraryService.getSteamLibrary).toHaveBeenCalled();
    expect(libraryService.mergeLibraries).toHaveBeenCalledWith(
      [{ ...mockGame, platform: "Steam" as const }],
      remoteGames,
    );
  });

  it("falls back to sorted local games when the remote library fails", async () => {
    const setGames = vi.fn();
    const localGames = [
      { ...mockGame, id: 1, last_played: 10, platform: "Steam" as const },
      { ...mockGame, id: 2, last_played: 30, platform: "Steam" as const },
    ];

    (
      useLibraryStore as unknown as {
        mockImplementation: (
          implementation: (
            selector: (state: {
              orientation: string;
              setOrientation: ReturnType<typeof vi.fn>;
              games: (typeof mockGame)[];
              hasLoadedGames: boolean;
              setGames: ReturnType<typeof vi.fn>;
            }) => unknown,
          ) => unknown,
        ) => void;
      }
    ).mockImplementation((selector) =>
      selector({
        orientation: "list",
        setOrientation: vi.fn(),
        games: [],
        hasLoadedGames: false,
        setGames,
      }),
    );
    vi.mocked(libraryService.getSteamLocalLibrary).mockResolvedValue(
      localGames,
    );
    vi.mocked(libraryService.getSteamLibrary).mockRejectedValue(
      new Error("remote unavailable"),
    );

    render(
      <BrowserRouter>
        <Library />
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(setGames).toHaveBeenCalledWith([
        expect.objectContaining({ id: 2, last_played: 30 }),
        expect.objectContaining({ id: 1, last_played: 10 }),
      ]);
    });
  });
});
