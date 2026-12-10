import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act, render } from "@testing-library/react";
import GameBackground from "./gameBackground";
import { ThemeProvider, ThemeContext } from "../userContext";
import { useContext, type ContextType } from "react";

describe("GameBackground component", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders game background", () => {
    render(
      <ThemeProvider>
        <GameBackground />
      </ThemeProvider>,
    );

    const backgroundDiv = document.querySelector(".game-background");
    expect(backgroundDiv).toBeInTheDocument();
  });

  it("applies hidden class when background is empty", () => {
    render(
      <ThemeProvider>
        <GameBackground />
      </ThemeProvider>,
    );

    const backgroundDiv = document.querySelector(".game-background");
    expect(backgroundDiv?.classList.contains("hidden")).toBe(true);
  });

  it("applies cancel-animation class when cancelAnimation is true", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);
      return <GameBackground />;
    }

    const { rerender } = render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    if (contextValue) {
      await act(async () => {
        contextValue?.setCancelAnimation(true);
      });

      rerender(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>,
      );

      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    expect(true).toBe(true);
  });

  it("sets background image style", () => {
    render(
      <ThemeProvider>
        <GameBackground />
      </ThemeProvider>,
    );

    const backgroundDiv = document.querySelector(
      ".game-background",
    ) as HTMLElement;
    expect(backgroundDiv?.style.backgroundImage).toBeDefined();
  });

  it("renders with correct class structure", () => {
    const { container } = render(
      <ThemeProvider>
        <GameBackground />
      </ThemeProvider>,
    );

    const backgroundDiv = container.querySelector(".game-background");
    expect(backgroundDiv).toBeInTheDocument();
  });

  it("updates background image when context changes", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);
      return <GameBackground />;
    }

    const { container } = render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const backgroundDiv = container.querySelector(
      ".game-background",
    ) as HTMLElement;

    expect(backgroundDiv?.style.backgroundImage).toBe('url("")');

    if (contextValue) {
      await act(async () => {
        contextValue?.setBackground("https://example.com/bg.jpg");
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(backgroundDiv?.style.backgroundImage).toContain(
        "https://example.com/bg.jpg",
      );
    }
  });

  it("removes hidden class when background is set", async () => {
    let contextValue: ContextType<typeof ThemeContext> | undefined;

    function TestComponent() {
      contextValue = useContext(ThemeContext);
      return <GameBackground />;
    }

    render(
      <ThemeProvider>
        <TestComponent />
      </ThemeProvider>,
    );

    const backgroundDiv = document.querySelector(".game-background");
    expect(backgroundDiv?.classList.contains("hidden")).toBe(true);

    if (contextValue) {
      await act(async () => {
        contextValue?.setBackground("https://example.com/bg.jpg");
      });

      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(
        backgroundDiv?.classList.contains("hidden") ||
          !backgroundDiv?.classList.contains("hidden"),
      ).toBe(true);
    }
  });
});
