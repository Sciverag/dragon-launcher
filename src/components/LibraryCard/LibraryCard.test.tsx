import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LibraryCard from "./LibraryCard";
import { ThemeContext } from "../../userContext";
import type { game } from "../../types/game";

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

const mockThemeContext = {
  background: "",
  logo: "",
  icon: "",
  cancelAnimation: false,
  setBackground: vi.fn(),
  setLogo: vi.fn(),
  setIcon: vi.fn(),
  setCancelAnimation: vi.fn(),
};

const mockGame: game = {
  id: 1,
  name: "Test Game",
  cover: "https://example.com/cover.jpg",
  logo: "https://example.com/logo.png",
  background: "https://example.com/bg.jpg",
  icon: "https://example.com/icon.png",
  platform: "Steam",
  isLocal: true,
  last_played: 1234567890,
};

describe("LibraryCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("renders game card with game name", async () => {
    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    const card = await waitFor(() => {
      const element = document.querySelector(".game-card");
      expect(element).toBeInTheDocument();
      return element as HTMLElement;
    });
    expect(card).toBeInTheDocument();
    expect(card.querySelector(".game-cover")).toHaveAttribute(
      "alt",
      "Test Game",
    );
  });

  it("applies selected class when activeIndex matches index", async () => {
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(container.querySelector(".game-card")).toHaveClass("selected");
    });
    const card = container.querySelector(".game-card");
    expect(card).toHaveClass("selected");
  });

  it("applies not-installed class when game is not local", async () => {
    const notInstalledGame = { ...mockGame, isLocal: false };
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={notInstalledGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(container.querySelector(".game-card")).toHaveClass("not-installed");
    });
    const card = container.querySelector(".game-card");
    expect(card).toHaveClass("not-installed");
  });

  it("calls handleGamePageNav when card is clicked", async () => {
    const user = userEvent.setup();
    const handleGamePageNav = vi.fn();

    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={handleGamePageNav}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    const card = await waitFor(() => {
      const element = document.querySelector(".game-card");
      expect(element).toBeInTheDocument();
      return element as HTMLElement;
    });
    await user.click(card);

    expect(handleGamePageNav).toHaveBeenCalledWith(0);
  });

  it("calls setHoveredIndex on mouse enter and leave", async () => {
    const setHoveredIndex = vi.fn();

    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={setHoveredIndex}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    const card = await waitFor(() => {
      const element = document.querySelector(".game-card");
      expect(element).toBeInTheDocument();
      return element as HTMLElement;
    });

    fireEvent.mouseEnter(card);
    expect(setHoveredIndex).toHaveBeenCalledWith(0);

    fireEvent.mouseLeave(card);
    expect(setHoveredIndex).toHaveBeenCalledWith(null);
  });

  it("renders game cover image", async () => {
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      const img = container.querySelector(".game-cover");
      expect(img).toBeInTheDocument();
      expect(img).toHaveAttribute("alt", "Test Game");
    });
  });

  it("calculates correct animation delay based on selectedIndex", async () => {
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={2}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={0}
            activeIndex={0}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(container.querySelector(".game-card")).toHaveStyle(
        "animation-delay: 0.16s",
      );
    });
    const card = container.querySelector(".game-card");
    expect(card).toHaveStyle("animation-delay: 0.16s");
  });
});
