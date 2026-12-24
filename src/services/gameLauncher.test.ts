import { beforeEach, describe, expect, it, vi } from "vitest";
import { invoke } from "@tauri-apps/api/core";
import { getGameLaunchUrl, launchGame } from "./gameLauncher";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("game launcher", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds a Steam launch URL", () => {
    expect(getGameLaunchUrl("Steam", "12345")).toBe(
      "steam://launch/12345/dialog",
    );
  });

  it("supports case-insensitive platform names", () => {
    expect(getGameLaunchUrl("steam", "12345")).toBe(
      "steam://launch/12345/dialog",
    );
  });

  it("does not build destinations for unsupported platforms", () => {
    expect(getGameLaunchUrl("Epic", "12345")).toBeNull();
    expect(getGameLaunchUrl("Custom", "local-game")).toBeNull();
    expect(getGameLaunchUrl("Steam", undefined)).toBeNull();
  });

  it("opens the resolved URL natively", async () => {
    vi.mocked(invoke).mockResolvedValue(undefined);

    await launchGame("Steam", "12345");

    expect(invoke).toHaveBeenCalledWith("launch_steam_game", {
      appId: "12345",
    });
  });

  it("reports unsupported platforms", async () => {
    await expect(launchGame("Epic", "12345")).rejects.toThrow(
      "No hay un destino de lanzamiento configurado para Epic.",
    );
    expect(invoke).not.toHaveBeenCalled();
  });
});
