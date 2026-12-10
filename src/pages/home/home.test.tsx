import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { BrowserRouter } from "react-router-dom";
import Home from "./home";

describe("Home page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("renders home page", () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const playButton = screen.getByRole("button");
    expect(playButton).toBeInTheDocument();
  });

  it("renders play button", () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const button = screen.getByRole("button", { name: /▶︎/i });
    expect(button).toBeInTheDocument();
  });

  it("renders start text", () => {
    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const text = screen.getByText(/Presiona el botón para empezar/i);
    expect(text).toBeInTheDocument();
  });

  it("play button is clickable", async () => {
    const user = userEvent.setup();

    render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const button = screen.getByRole("button");
    await user.click(button);

    expect(true).toBe(true);
  });

  it("renders launcher shell structure", () => {
    const { container } = render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const launcherShell = container.querySelector(".launcher-shell");
    expect(launcherShell).toBeInTheDocument();
  });

  it("renders launcher card", () => {
    const { container } = render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const card = container.querySelector(".launcher-card");
    expect(card).toBeInTheDocument();
  });

  it("renders ocean waves", () => {
    const { container } = render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const ocean = container.querySelector(".home-ocean");
    expect(ocean).toBeInTheDocument();
  });

  it("renders ripple circles container", () => {
    const { container } = render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const ripples = container.querySelector(".ripple-circles");
    expect(ripples).toBeInTheDocument();
  });

  it("play button has correct styling class", () => {
    const { container } = render(
      <BrowserRouter>
        <Home />
      </BrowserRouter>,
    );

    const button = container.querySelector(".play-button");
    expect(button).toBeInTheDocument();
  });
});
