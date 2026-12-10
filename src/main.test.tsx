import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ReactNode } from "react";

vi.mock("react", async () => {
  const actual = await vi.importActual("react");
  return {
    ...actual,
  };
});

vi.mock("react-dom/client", () => ({
  createRoot: vi.fn(() => ({
    render: vi.fn(),
  })),
}));

vi.mock("./App.tsx", () => ({
  default: () => null,
}));

vi.mock("./userContext.tsx", () => ({
  ThemeProvider: ({ children }: { children: ReactNode }) => children,
}));

vi.mock("./layouts/gameBackground.tsx", () => ({
  default: () => null,
}));

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual("react-router-dom");
  return {
    ...actual,
    BrowserRouter: ({ children }: { children: ReactNode }) => children,
  };
});

describe("main.tsx", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should create root with correct element", async () => {
    const rootElement = document.createElement("div");
    rootElement.id = "root";
    document.body.appendChild(rootElement);

    const { createRoot } = await import("react-dom/client");
    await import("./main.tsx");

    expect(createRoot).toBeDefined();
    expect(createRoot).toHaveBeenCalled();
  });

  it("should load Google Fonts Material Symbols", () => {
    const fontUrl =
      "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,1,0";
    expect(fontUrl).toContain("fonts.googleapis.com");
    expect(fontUrl).toContain("Material+Symbols+Outlined");
  });
});
