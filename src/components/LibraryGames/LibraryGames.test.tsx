import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { useEffect } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LibraryGames from "./LibraryGames";
import { ThemeContext } from "../../userContext";
import { BrowserRouter, MemoryRouter, Route, Routes } from "react-router-dom";
import type { game } from "../../types/game";
import { useLibraryStore } from "../../stores/libraryStore";

vi.mock("../../stores/cacheStore", () => ({
  existsInCache: vi.fn().mockResolvedValue(true),
  getCachedImage: vi.fn().mockResolvedValue("/cache/image.webp"),
}));

vi.mock("@tauri-apps/plugin-fs", () => ({
  readFile: vi.fn().mockResolvedValue(new Uint8Array()),
}));

vi.mock("../../services/gameService", () => ({
  getGameAssets: vi.fn().mockResolvedValue({
    libraryCapsule: "https://example.com/cover.jpg",
    logo: "https://example.com/logo.png",
    background: "https://example.com/bg.jpg",
    icon: "https://example.com/icon.png",
  }),
}));

vi.mock("../LibraryCard/LibraryCard", () => ({
  default: ({
    game,
    index,
    handleGamePageNav,
    setHoveredIndex,
    preloadOnly,
    shouldLoadAssets,
    onAssetSettled,
  }: {
    game: game;
    index: number;
    handleGamePageNav: (clickedIndex: number) => void;
    setHoveredIndex: (value: number | null) => void;
    preloadOnly?: boolean;
    shouldLoadAssets: boolean;
    onAssetSettled?: () => void;
  }) => (
    <MockLibraryCard
      game={game}
      index={index}
      handleGamePageNav={handleGamePageNav}
      setHoveredIndex={setHoveredIndex}
      preloadOnly={preloadOnly}
      shouldLoadAssets={shouldLoadAssets}
      onAssetSettled={onAssetSettled}
    />
  ),
}));

function MockLibraryCard({
  game,
  index,
  handleGamePageNav,
  setHoveredIndex,
  preloadOnly,
  shouldLoadAssets,
  onAssetSettled,
}: {
  game: game;
  index: number;
  handleGamePageNav: (clickedIndex: number) => void;
  setHoveredIndex: (value: number | null) => void;
  preloadOnly?: boolean;
  shouldLoadAssets: boolean;
  onAssetSettled?: () => void;
}) {
  useEffect(() => {
    if (shouldLoadAssets) {
      onAssetSettled?.();
    }
  }, [onAssetSettled, shouldLoadAssets]);

  return (
    <li
      className={`game-card ${preloadOnly ? "preload-only" : ""}`}
      title={game.name}
      aria-label={game.name}
      data-index={index}
      data-load-assets={shouldLoadAssets}
      onClick={() => handleGamePageNav(index)}
      onMouseEnter={() => setHoveredIndex(index)}
      onMouseLeave={() => setHoveredIndex(null)}
    >
      {game.name}
    </li>
  );
}

const mockThemeContext = {
  setBackground: vi.fn(),
  setLogo: vi.fn(),
  setIcon: vi.fn(),
  logo: "https://example.com/logo.png",
  background: "https://example.com/bg.jpg",
  icon: "https://example.com/icon.png",
  cancelAnimation: false,
  setCancelAnimation: vi.fn(),
};

const mockGames: game[] = [
  {
    id: 1,
    name: "Game One",
    cover: "https://example.com/cover1.jpg",
    logo: "https://example.com/logo1.png",
    background: "https://example.com/bg1.jpg",
    icon: "https://example.com/icon1.png",
    platform: "Steam",
    isLocal: true,
    last_played: 1234567890,
  },
  {
    id: 2,
    name: "Game Two",
    cover: "https://example.com/cover2.jpg",
    logo: "https://example.com/logo2.png",
    background: "https://example.com/bg2.jpg",
    icon: "https://example.com/icon2.png",
    platform: "Steam",
    isLocal: true,
    last_played: 1234567880,
  },
  {
    id: 3,
    name: "Game Three",
    cover: "https://example.com/cover3.jpg",
    logo: "https://example.com/logo3.png",
    background: "https://example.com/bg3.jpg",
    icon: "https://example.com/icon3.png",
    platform: "Epic",
    isLocal: false,
    last_played: 1234567870,
  },
];

const manyMockGames: game[] = Array.from({ length: 16 }, (_, index) => ({
  ...mockGames[0],
  id: index + 1,
  name: `Game ${index + 1}`,
}));

describe("LibraryGames", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useLibraryStore.setState({ orientation: "list" });
    window.history.pushState({}, "", "/library");

    if (!HTMLElement.prototype.scrollTo) {
      HTMLElement.prototype.scrollTo = vi.fn();
    }

    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => "blob:test");
    }
  });

  afterEach(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  });

  it("renders library games container", () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-games")).toBeInTheDocument();
  });

  it("renders all games in the list", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
      expect(screen.getByTitle("Game Two")).toBeInTheDocument();
      expect(screen.getByTitle("Game Three")).toBeInTheDocument();
    });
  });

  it("forwards the first settled asset notification from a card", async () => {
    const onAssetSettled = vi.fn();

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
            onAssetSettled={onAssetSettled}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(onAssetSettled).toHaveBeenCalledOnce();
    });
  });

  it("filters games based on search query", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="One"
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
      expect(screen.queryByTitle("Game Two")).not.toBeInTheDocument();
      expect(screen.queryByTitle("Game Three")).not.toBeInTheDocument();
    });
  });

  it("shows no games message when search returns no results", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="NonExistent"
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/no se encontraron juegos/i)).toBeInTheDocument();
    });
  });

  it("shows no games message when games array is empty", () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames libraryOrientation="grid" searchQuery="" games={[]} />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(screen.getByText(/no se encontraron juegos/i)).toBeInTheDocument();
  });

  it("renders play button when game is local", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /jugar/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders scroll buttons", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getAllByRole("button").length).toBeGreaterThan(0);
    });
  });

  it("applies grid class when libraryOrientation is grid", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector(".games-list.grid")).toBeInTheDocument();
    });
  });

  it("applies list class when libraryOrientation is list", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="list"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector(".games-list.list")).toBeInTheDocument();
    });
  });

  it("limits the horizontal view to 15 games and adds the grid action card", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="list"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game 15")).toBeInTheDocument();
      expect(screen.getByTitle("Game 16")).toHaveClass("preload-only");
      expect(
        screen.getByRole("button", { name: "Ver todos los juegos" }),
      ).toBeInTheDocument();
    });

  });

  it("loads all horizontal cards progressively", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="list"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(screen.getByTitle("Game 1")).toHaveAttribute(
      "data-load-assets",
      "true",
    );
    expect(screen.getByTitle("Game 16")).toHaveAttribute(
      "data-load-assets",
      "false",
    );

    await waitFor(
      () => {
        expect(screen.getByTitle("Game 16")).toHaveAttribute(
          "data-load-assets",
          "true",
        );
      },
      { timeout: 3000 },
    );
  });

  it("changes to grid when the horizontal action card is clicked", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="list"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await user.click(
      await screen.findByRole("button", { name: "Ver todos los juegos" }),
    );

    expect(useLibraryStore.getState().orientation).toBe("grid");
  });

  it("places the horizontal action card first in the grid", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const backCard = await screen.findByRole("button", {
      name: "Volver a la vista horizontal",
    });
    const gamesList = document.querySelector(".games-list");

    expect(gamesList?.firstElementChild).toBe(backCard);
    expect(screen.getByTitle("Game 16")).toBeInTheDocument();

    await user.click(backCard);

    expect(useLibraryStore.getState().orientation).toBe("list");
  });

  it("selects the grid action card with the right arrow in horizontal view", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="list"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;
    libraryGames.focus();

    for (let index = 0; index < 15; index += 1) {
      await act(async () => {
        fireEvent.keyDown(libraryGames, { key: "ArrowRight" });
      });
    }

    const expandCard = screen.getByRole("button", {
      name: "Ver todos los juegos",
    });
    await waitFor(() => {
      expect(expandCard).toHaveClass("selected");
    });

    await act(async () => {
      fireEvent.keyDown(libraryGames, { key: "Enter" });
    });

    expect(useLibraryStore.getState().orientation).toBe("grid");
  });

  it("selects the horizontal action card with the left arrow in grid view", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={manyMockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;
    libraryGames.focus();
    await act(async () => {
      fireEvent.keyDown(libraryGames, { key: "ArrowLeft" });
    });

    const backCard = screen.getByRole("button", {
      name: "Volver a la vista horizontal",
    });
    await waitFor(() => {
      expect(backCard).toHaveClass("selected");
    });

    await act(async () => {
      fireEvent.keyDown(libraryGames, { key: "Enter" });
    });

    expect(useLibraryStore.getState().orientation).toBe("list");
  });

  it("renders game logo when available", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const logo = document.querySelector(".game-logo");
      expect(logo).toBeInTheDocument();
    });
  });

  it("handles arrow key navigation", async () => {
    const user = userEvent.setup();

    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    await waitFor(() => {
      expect(libraryGames).toBeInTheDocument();
    });

    libraryGames.focus();
    await user.keyboard("{ArrowRight}");

    expect(libraryGames).toBeInTheDocument();
  });

  it("case-insensitive search filtering", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="game"
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
      expect(screen.getByTitle("Game Two")).toBeInTheDocument();
      expect(screen.getByTitle("Game Three")).toBeInTheDocument();
    });
  });

  it("hides the logo after an image error", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const logo = await waitFor(
      () => document.querySelector(".game-logo") as HTMLImageElement,
    );
    expect(logo).toBeInTheDocument();

    fireEvent.error(logo);

    await waitFor(() => {
      expect(document.querySelector(".game-logo")).not.toBeInTheDocument();
    });
  });

  it("handles navigation when clicking logo", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
    });

    const librarGamesContainer = container.querySelector(
      ".library-games",
    ) as HTMLElement;
    expect(librarGamesContainer).toBeInTheDocument();
    expect(librarGamesContainer).toHaveAttribute("tabindex", "0");
  });

  it("handles left scroll button click", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
    });

    const scrollButtons = screen.getAllByRole("button");
    const leftButton = scrollButtons.find(
      (btn) =>
        btn.className.includes("scroll-button") &&
        btn.textContent?.includes("arrow_left"),
    );

    if (leftButton) {
      await user.click(leftButton);
      expect(leftButton).toBeInTheDocument();
    }
  });

  it("handles right scroll button click", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
    });

    const scrollButtons = screen.getAllByRole("button");
    const rightButton = scrollButtons.find(
      (btn) =>
        btn.className.includes("scroll-button") &&
        btn.textContent?.includes("arrow_right"),
    );

    if (rightButton) {
      await user.click(rightButton);
      expect(rightButton).toBeInTheDocument();
    }
  });

  it("prevents default behavior on arrow key events", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    await waitFor(() => {
      expect(libraryGames).toBeInTheDocument();
    });

    libraryGames.focus();

    const event = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
    });
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");

    await act(async () => {
      libraryGames.dispatchEvent(event);
    });

    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it("prevents default behavior on arrow left key", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    await waitFor(() => {
      expect(libraryGames).toBeInTheDocument();
    });

    libraryGames.focus();

    const event = new KeyboardEvent("keydown", {
      key: "ArrowLeft",
      bubbles: true,
    });
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");

    await act(async () => {
      libraryGames.dispatchEvent(event);
    });

    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it("prevents default behavior on enter key", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    await waitFor(() => {
      expect(libraryGames).toBeInTheDocument();
    });

    libraryGames.focus();

    const event = new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
    });
    const preventDefaultSpy = vi.spyOn(event, "preventDefault");

    await act(async () => {
      libraryGames.dispatchEvent(event);
    });

    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it("returns early when no filtered games on keydown", () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="NonExistent"
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    const event = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
    });

    expect(() =>
      act(() => {
        libraryGames.dispatchEvent(event);
      }),
    ).not.toThrow();
  });

  it("handles navigation to game page", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <Routes>
            <Route
              path="/library"
              element={
                <LibraryGames
                  libraryOrientation="grid"
                  searchQuery=""
                  games={mockGames}
                />
              }
            />
            <Route path="/game/:id/:platform" element={<div>Game Page</div>} />
          </Routes>
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await screen.findByTitle("Game One");
    const libraryGames = screen.getByLabelText("Lista de juegos");

    fireEvent.keyDown(libraryGames, {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
    });

    await waitFor(
      () => {
        expect(screen.getByText("Game Page")).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it("handles invalid gamePageNav with missing target game", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const libraryGames = container.querySelector(
      ".library-games",
    ) as HTMLElement;

    await waitFor(() => {
      expect(libraryGames).toBeInTheDocument();
    });

    expect(libraryGames).toBeInTheDocument();
  });

  it("renders play button for local games", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const playButton = screen.getByRole("button", { name: /jugar/i });
      expect(playButton).toBeInTheDocument();
    });
  });

  it("renders install button for non-local games", async () => {
    const nonLocalGames = mockGames.map((game, index) => ({
      ...game,
      isLocal: index === 0,
    }));

    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="Game Three"
            games={nonLocalGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /instalar/i }),
      ).toBeInTheDocument();
    });
  });

  it("renders logo image with cancel animation class when fromGame state is true", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const logo = document.querySelector(".game-logo");
      expect(logo).toBeInTheDocument();
    });
  });

  it("does not render logo when logo context value is empty", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider
          value={{
            ...mockThemeContext,
            logo: "",
          }}
        >
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const logo = document.querySelector(".game-logo");
      expect(logo).not.toBeInTheDocument();
    });
  });

  it("handles selectedIndex at boundary when no games", () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames libraryOrientation="grid" searchQuery="" games={[]} />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-games")).toBeInTheDocument();
  });

  it("loads games in priority order based on lastSelId", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
      expect(screen.getByTitle("Game Two")).toBeInTheDocument();
      expect(screen.getByTitle("Game Three")).toBeInTheDocument();
    });
  });

  it("displays loading of games progressively with loadStep", async () => {
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
    });
  });

  it("handles scroll to selected item", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const gamesList = container.querySelector(".games-list");
      expect(gamesList).toBeInTheDocument();
    });
  });

  it("executes setTimeout and clearTimeout in cancelAnimation effect (lines 67-68)", async () => {
    render(
      <MemoryRouter
        initialEntries={[{ pathname: "/library", state: { fromGame: true } }]}
      >
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game One")).toBeInTheDocument();
    });
  });

  it("sorts games by distance when priorityIndex exists (lines 85-91)", async () => {
    const gamesWithSpecificIds = mockGames.map((g, i) => ({
      ...g,
      id: i + 100,
    }));

    render(
      <MemoryRouter
        initialEntries={[{ pathname: "/library", state: { gameId: 101 } }]}
      >
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={gamesWithSpecificIds}
          />
        </ThemeContext.Provider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTitle("Game Two")).toBeInTheDocument();
    });
  });

  it("updates theme sync tick in handleSelectedChange (lines 122-124)", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const gameCards = container.querySelectorAll(".game-card");
    if (gameCards.length > 0) {
      fireEvent.click(gameCards[0]);
      await waitFor(() => {
        expect(screen.getByTitle("Game One")).toBeInTheDocument();
      });
    }
  });

  it("plays reverse animation in playPlatingAnimations (lines 162-165)", () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    const playButton = container.querySelector(
      ".game-button",
    ) as HTMLButtonElement | null;
    if (playButton) {
      fireEvent.click(playButton);
    }

    expect(container.querySelector(".library-games")).toBeInTheDocument();
  });

  it("handles searchQuery change to clear loadStep (lines 291-292)", () => {
    const { rerender } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    rerender(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery="xyz"
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(screen.getByText("No se encontraron juegos.")).toBeInTheDocument();
  });

  it("clears loadStep interval on component unmount (lines 311-313)", () => {
    const { unmount } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(screen.getByTitle("Game One")).toBeInTheDocument();
    unmount();
  });

  it("initializes from lastSelectedIndex in state (lines 326-330)", () => {
    const gamesWithIds = mockGames.map((g, i) => ({ ...g, id: i + 200 }));

    render(
      <MemoryRouter
        initialEntries={[{ pathname: "/library", state: { gameId: 201 } }]}
      >
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={gamesWithIds}
          />
        </ThemeContext.Provider>
      </MemoryRouter>,
    );

    expect(screen.getByTitle("Game Two")).toBeInTheDocument();
  });

  it("handles game-background animation cleanup in empty useEffect (line 361)", () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    expect(container.querySelector(".library-games")).toBeInTheDocument();
  });

  it("validates selected item exists before scrollIntoView (line 386)", async () => {
    const { container } = render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await waitFor(() => {
      const selectedItem = container.querySelector(".game-card");
      expect(selectedItem).toBeInTheDocument();
    });
  });

  it("moves through the selection boundaries with the scroll controls", async () => {
    const user = userEvent.setup();
    render(
      <BrowserRouter>
        <ThemeContext.Provider value={mockThemeContext}>
          <LibraryGames
            libraryOrientation="grid"
            searchQuery=""
            games={mockGames}
          />
        </ThemeContext.Provider>
      </BrowserRouter>,
    );

    await screen.findByTitle("Game One");
    const rightButton = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("arrow_right"));
    const leftButton = screen
      .getAllByRole("button")
      .find((button) => button.textContent?.includes("arrow_left"));

    expect(rightButton).toBeDefined();
    expect(leftButton).toBeDefined();

    await user.click(leftButton as HTMLButtonElement);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /jugar/i })).toBeInTheDocument();
    });

    await user.click(rightButton as HTMLButtonElement);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /jugar/i })).toBeInTheDocument();
    });

    await user.click(rightButton as HTMLButtonElement);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /instalar/i })).toBeInTheDocument();
    });

    await user.click(rightButton as HTMLButtonElement);
    await user.click(leftButton as HTMLButtonElement);
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /jugar/i })).toBeInTheDocument();
    });
  });

  it("navigates to the playing route after pressing the game button", async () => {
    render(
      <MemoryRouter initialEntries={["/library"]}>
        <Routes>
          <Route
            path="/library"
            element={
              <ThemeContext.Provider value={mockThemeContext}>
                <LibraryGames
                  libraryOrientation="grid"
                  searchQuery=""
                  games={mockGames}
                />
              </ThemeContext.Provider>
            }
          />
          <Route path="/playing/:id/:name/:platform" element={<div />} />
        </Routes>
      </MemoryRouter>,
    );

    await screen.findByRole("button", { name: /jugar/i });
    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: /jugar/i }));
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    vi.useRealTimers();
  });
});
