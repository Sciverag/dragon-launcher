import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LibraryCard, { type TrackAssetDownload } from "./LibraryCard";
import { ThemeContext } from "../../userContext";
import type { game } from "../../types/game";
import { existsInCache, getCachedImage } from "../../stores/cacheStore";
import { getGameAssets } from "../../services/gameService";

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

  it("hides the selected class when orientation card is selected", async () => {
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
            suppressSelection={true}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(container.querySelector(".game-card")).toBeInTheDocument();
    });

    expect(container.querySelector(".game-card")).not.toHaveClass("selected");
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
      expect(container.querySelector(".game-card")).toHaveClass(
        "not-installed",
      );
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

  it("notifies when an asset finishes resolving", async () => {
    const onAssetSettled = vi.fn();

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
            onAssetSettled={onAssetSettled}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(onAssetSettled).toHaveBeenCalled();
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

  it("calculates the delay when the selected index is after the card", () => {
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={2}
            shouldLoadAssets={false}
            themeSyncTick={0}
            activeIndex={2}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    expect(container.querySelector(".game-card")).toHaveStyle(
      "animation-delay: 0.16s",
    );
  });

  it("updates theme assets after loading details for the active card", async () => {
    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={true}
            themeSyncTick={1}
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
      expect(mockThemeContext.setBackground).toHaveBeenCalledWith(
        expect.stringContaining("blob:"),
      );
      expect(mockThemeContext.setLogo).toHaveBeenCalledWith(
        expect.stringContaining("blob:"),
      );
      expect(mockThemeContext.setIcon).toHaveBeenCalledWith(
        expect.stringContaining("blob:"),
      );
    });
  });

  it("loads cached assets when the game has no persisted asset URLs", async () => {
    const cachedGame = {
      ...mockGame,
      cover: undefined,
      background: undefined,
      logo: undefined,
      icon: undefined,
    };

    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={cachedGame}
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
      expect(getCachedImage).toHaveBeenCalledTimes(4);
      expect(mockThemeContext.setBackground).toHaveBeenCalledWith(
        expect.stringContaining("blob:"),
      );
    });
  });

  it("continues loading optional assets after the cover is unavailable", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(existsInCache).mockResolvedValue(false);
    vi.mocked(getGameAssets).mockResolvedValueOnce({
      libraryCapsule: "remote-cover.jpg",
      logo: "remote-logo.png",
      background: "remote-background.jpg",
      icon: "remote-icon.png",
    });
    vi.mocked(getCachedImage)
      .mockRejectedValueOnce(new Error("cover unavailable"))
      .mockResolvedValue("/cache/optional.webp");

    render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={{ ...mockGame, cover: undefined }}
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
      expect(getGameAssets).toHaveBeenCalledWith(1, "Steam");
      expect(getCachedImage).toHaveBeenCalledTimes(4);
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "Optional game cover is unavailable",
      expect.objectContaining({ gameId: 1 }),
    );
    warnSpy.mockRestore();
  });

  it("reports each asset when a cache miss is queued", async () => {
    const completedAssets: string[] = [];
    const onAssetDownload = vi.fn<TrackAssetDownload>();

    onAssetDownload.mockImplementation(
      async (
        _game: game,
        task: Parameters<TrackAssetDownload>[1],
      ) => {
        await task((asset) => {
          completedAssets.push(asset);
        });
      },
    );
    vi.mocked(existsInCache).mockResolvedValue(false);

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
            onAssetDownload={onAssetDownload}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    await waitFor(() => {
      expect(onAssetDownload).toHaveBeenCalledOnce();
      expect(completedAssets).toEqual(
        expect.arrayContaining(["cover", "background", "logo", "icon"]),
      );
    });
    expect(completedAssets).toHaveLength(4);
  });

  it("keeps the card usable when optional assets fail", async () => {
    vi.mocked(getCachedImage).mockRejectedValue(new Error("cache unavailable"));
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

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

    await waitFor(() => {
      expect(warnSpy).toHaveBeenCalled();
    });
    expect(errorSpy).not.toHaveBeenCalledWith(
      "Error loading game assets",
      expect.anything(),
    );
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("falls back from the cover to the background and then to an empty image", async () => {
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="grid"
            selectedIndex={0}
            shouldLoadAssets={false}
            themeSyncTick={0}
            activeIndex={1}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={vi.fn()}
            setSelectedGameId={vi.fn()}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    const cover = container.querySelector(".game-cover") as HTMLImageElement;
    fireEvent.error(cover);
    await waitFor(() => {
      expect(cover).toHaveAttribute("src", mockGame.background);
    });

    fireEvent.error(cover);
    await waitFor(() => {
      expect(cover).toHaveAttribute(
        "src",
        "data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=",
      );
    });
  });

  it("does not select a card on mouse leave in list orientation", () => {
    const setSelectedIndexState = vi.fn();
    const setSelectedGameId = vi.fn();
    const { container } = render(
      <ThemeContext.Provider value={mockThemeContext}>
        <ul>
          <LibraryCard
            game={mockGame}
            index={0}
            libraryOrientation="list"
            selectedIndex={0}
            shouldLoadAssets={false}
            themeSyncTick={0}
            activeIndex={1}
            handleGamePageNav={vi.fn()}
            setHoveredIndex={vi.fn()}
            setSelectedIndexState={setSelectedIndexState}
            setSelectedGameId={setSelectedGameId}
          />
        </ul>
      </ThemeContext.Provider>,
    );

    fireEvent.mouseLeave(container.querySelector(".game-card") as HTMLElement);

    expect(setSelectedIndexState).not.toHaveBeenCalled();
    expect(setSelectedGameId).not.toHaveBeenCalled();
  });
});
