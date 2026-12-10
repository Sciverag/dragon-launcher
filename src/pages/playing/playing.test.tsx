import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ThemeContext } from "../../userContext";
import Playing from "./playing";

// Mock dependencies
vi.mock("../../utils/animations", () => ({
  navigateWithTransition: vi.fn((_selectors, callback) => {
    callback();
  }),
}));

vi.mock("../../stores/libraryStore", () => ({
  useLibraryStore: vi.fn((selector) => {
    const state = { orientation: "grid" };
    return typeof selector === "function" ? selector(state) : state;
  }),
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    useParams: () => ({
      gameId: "12345",
      gameName: "Test Game",
    }),
  };
});

const defaultThemeContext = {
  background: "",
  logo: "http://example.com/logo.jpg",
  icon: "http://example.com/icon.jpg",
  cancelAnimation: false,
  setCancelAnimation: () => {},
  setBackground: () => {},
  setLogo: () => {},
  setIcon: () => {},
};

function renderPlayingComponent(themeContext = defaultThemeContext) {
  return render(
    <MemoryRouter initialEntries={["/playing/12345/Test Game"]}>
      <ThemeContext.Provider value={themeContext}>
        <Playing />
      </ThemeContext.Provider>
    </MemoryRouter>,
  );
}

describe("Playing Component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "location", {
      value: { href: "" },
      writable: true,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders component without errors", () => {
    expect(() => renderPlayingComponent()).not.toThrow();
  });

  it("launches Steam on mount with correct gameId", () => {
    renderPlayingComponent();
    expect(window.location.href).toBe("steam://launch/12345/dialog");
  });

  it("displays icon with correct classes when icon exists", () => {
    const { container } = renderPlayingComponent();
    const iconImg = container.querySelector(
      "img.icon-playing",
    ) as HTMLImageElement;
    expect(iconImg).toBeTruthy();
    expect(iconImg?.src).toBe("http://example.com/icon.jpg");
    expect(iconImg?.classList.contains("grid")).toBe(true);
  });

  it("displays ripple effect when icon exists", () => {
    const { container } = renderPlayingComponent();
    const ripple = container.querySelector(".icon-riples");
    expect(ripple).toBeTruthy();
  });

  it("does not render icon section when icon is missing", () => {
    const themeContext = {
      ...defaultThemeContext,
      icon: "",
    };
    const { container } = renderPlayingComponent(themeContext);
    const iconImg = container.querySelector("img.icon-playing");
    expect(iconImg).toBeFalsy();
  });

  it("hides icon when onError is triggered", () => {
    const { container } = renderPlayingComponent();
    const iconImg = container.querySelector(
      "img.icon-playing",
    ) as HTMLImageElement;
    expect(iconImg).toBeTruthy();

    fireEvent.error(iconImg);

    const iconSection = container.querySelector(".icon-riples");
    expect(
      iconSection?.parentElement?.querySelector("img.icon-playing"),
    ).toBeFalsy();
  });

  it("displays logo when logo exists and no error", () => {
    const { container } = renderPlayingComponent();
    const logoImg = container.querySelector(
      "img.logo-playing",
    ) as HTMLImageElement;
    expect(logoImg).toBeTruthy();
    expect(logoImg?.src).toBe("http://example.com/logo.jpg");
  });

  it("displays gameName when logo fails or is missing", () => {
    const themeContext = {
      ...defaultThemeContext,
      logo: "",
    };
    const { container } = renderPlayingComponent(themeContext);
    const gameNameText = container.textContent;
    expect(gameNameText).toContain("Test Game");
    expect(container.querySelector("img.logo-playing")).toBeFalsy();
  });

  it("displays gameName fallback when logo onError is triggered", () => {
    const { container } = renderPlayingComponent();
    const logoImg = container.querySelector(
      "img.logo-playing",
    ) as HTMLImageElement;
    expect(logoImg).toBeTruthy();

    fireEvent.error(logoImg);

    const gameNameText = container.textContent;
    expect(gameNameText).toContain("Test Game");
  });

  it("renders return button with correct text", async () => {
    renderPlayingComponent();
    await waitFor(() => {
      const button = screen.queryByText(/Volver a la libreria/i);
      expect(button).toBeTruthy();
      expect(
        button?.closest("button")?.classList.contains("returnTo-button"),
      ).toBe(true);
    });
  });

  it("calls navigateWithTransition when button is clicked", async () => {
    const { navigateWithTransition } = await import("../../utils/animations");

    renderPlayingComponent();
    await waitFor(() => {
      const button = screen.queryByText(/Volver a la libreria/i);
      expect(button).toBeTruthy();
    });

    const button = screen.getByText(/Volver a la libreria/i).closest("button");
    fireEvent.click(button!);

    expect(navigateWithTransition).toHaveBeenCalled();
  });

  it("displays playing status text", () => {
    const { container } = renderPlayingComponent();
    expect(container.textContent).toContain("se esta ejecutando");
  });

  it("applies correct orientation class to icon", () => {
    const { container } = renderPlayingComponent();
    const iconImg = container.querySelector("img.icon-playing");
    expect(iconImg?.classList.contains("grid")).toBe(true);
  });
});
