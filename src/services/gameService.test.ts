import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  hasValidSteamAchievements,
  getGameDetails,
  getGameAssets,
  getSteamPlayerAchievements,
  getSteamPlayerAchievementsBatch,
} from "./gameService";
import { loadSteamCredentials } from "./steamCredentialsService";

vi.mock("@tauri-apps/api/core", () => ({
  convertFileSrc: vi.fn((path: string) => `asset://${path}`),
  invoke: vi.fn(),
}));

vi.mock("./steamCredentialsService", () => ({
  getSteamSession: vi.fn(() => Promise.resolve(null)),
  loadSteamCredentials: vi.fn(() =>
    Promise.resolve({
      steamApiKey: "steam-api-key",
      steamGridDbApiKey: "grid-api-key",
    }),
  ),
}));

vi.mock("../stores/authStore", () => ({
  useAuthStore: {
    getState: vi.fn(() => ({
      user: {
        steamId: "76561198000000000",
      },
    })),
  },
}));

import { invoke } from "@tauri-apps/api/core";

describe("gameService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(loadSteamCredentials).mockResolvedValue({
      steamApiKey: "steam-api-key",
      steamWebApiKey: "steam-api-key",
      steamGridDbApiKey: "grid-api-key",
    });
  });

  describe("hasValidSteamAchievements", () => {
    it("returns false for invalid values", () => {
      expect(hasValidSteamAchievements(null)).toBe(false);
      expect(hasValidSteamAchievements({ total: 0 })).toBe(false);
      expect(hasValidSteamAchievements({ total: "5" })).toBe(false);
    });

    it("returns true for a positive total", () => {
      expect(hasValidSteamAchievements({ total: 5 })).toBe(true);
    });
  });

  it("loads Steam game details through Tauri", async () => {
    const details = { name: "Dota 2", type: "game" };
    vi.mocked(invoke).mockResolvedValue(details);

    await expect(getGameDetails("570")).resolves.toEqual(details);
    expect(invoke).toHaveBeenCalledWith("get_steam_game_details", {
      appId: 570,
    });
  });

  it("loads assets through Tauri without remote asset sources", async () => {
    const assets = { libraryCapsule: "cover.webp" };
    vi.mocked(invoke).mockResolvedValue(assets);

    await expect(getGameAssets("570", "Steam")).resolves.toEqual(assets);
    expect(invoke).toHaveBeenCalledWith("get_steam_assets", {
      appId: 570,
      platform: "steam",
    });
  });

  it("loads local assets without loading credentials", async () => {
    vi.mocked(invoke).mockResolvedValue({
      background: "C:\\Steam\\cache\\570.webp",
    });

    await expect(getGameAssets("570", "Steam")).resolves.toEqual({
      background: "asset://C:\\Steam\\cache\\570.webp",
    });
    expect(invoke).toHaveBeenCalledWith("get_steam_assets", {
      appId: 570,
      platform: "steam",
    });
  });

  it("loads player achievements without sending the backend token", async () => {
    const achievements = { appId: 570, achievements: [] };
    vi.mocked(loadSteamCredentials).mockResolvedValue({
      steamApiKey: "steam-api-key",
      steamGridDbApiKey: "grid-api-key",
    });
    vi.mocked(invoke).mockResolvedValue(achievements);

    await expect(getSteamPlayerAchievements("570")).resolves.toEqual(
      achievements,
    );
    expect(invoke).toHaveBeenCalledWith("get_steam_player_achievements", {
      appId: 570,
      apiKey: "steam-api-key",
      steamId: "76561198000000000",
    });
  });

  it("deduplicates app ids before loading achievement batches", async () => {
    vi.mocked(loadSteamCredentials).mockResolvedValue({
      steamApiKey: "steam-api-key",
      steamGridDbApiKey: "grid-api-key",
    });
    vi.mocked(invoke).mockResolvedValue([]);

    await getSteamPlayerAchievementsBatch(["570", 570, "730"]);

    expect(invoke).toHaveBeenCalledWith("get_steam_player_achievements_batch", {
      appIds: [570, 730],
      apiKey: "steam-api-key",
      steamId: "76561198000000000",
    });
  });
});
