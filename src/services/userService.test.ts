import { describe, it, expect, beforeEach, vi } from "vitest";
import axios from "axios";
import {
  getUserProfile,
  getPublicAchievementsOverview,
} from "./userService";
import type { User } from "../types/user";

vi.mock("axios");
vi.mock("./libraryService", () => ({
  getSteamLibraryForSteamId: vi.fn(),
}));
vi.mock("./gameService", () => ({
  getSteamPlayerAchievementsBatchForSteamId: vi.fn(),
}));

import { getSteamLibraryForSteamId } from "./libraryService";
import { getSteamPlayerAchievementsBatchForSteamId } from "./gameService";

const mockAxios = vi.mocked(axios, { deep: true });

describe("userService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads a user profile from the backend", async () => {
    const user: User = {
      id: "user123",
      username: "testuser",
      email: "test@example.com",
      level: 1,
      xp: 0,
    };
    mockAxios.get.mockResolvedValue({ data: { user } });

    await expect(getUserProfile("user123")).resolves.toEqual(user);
    expect(mockAxios.get).toHaveBeenCalledWith(
      "http://localhost:4500/users/user123",
    );
  });

  it("loads a public Steam overview through Tauri after resolving the profile", async () => {
    const user: User = {
      id: "user123",
      username: "testuser",
      email: "test@example.com",
      steamId: "76561198000000000",
      level: 1,
      xp: 0,
    };
    const games = [
      { id: 570, name: "Dota 2", platform: "Steam", last_played: 0 },
    ];
    const achievements = [
      {
        appId: 570,
        achievements: [],
      },
    ];
    mockAxios.get.mockResolvedValue({ data: { user } });
    vi.mocked(getSteamLibraryForSteamId).mockResolvedValue(games as never);
    vi.mocked(getSteamPlayerAchievementsBatchForSteamId).mockResolvedValue(
      achievements as never,
    );

    const result = await getPublicAchievementsOverview("user123");

    expect(getSteamLibraryForSteamId).toHaveBeenCalledWith(user.steamId);
    expect(getSteamPlayerAchievementsBatchForSteamId).toHaveBeenCalledWith(
      [570],
      user.steamId,
    );
    expect(result.games).toEqual(games);
    expect(result.snapshots[0]?.appId).toBe("570");
  });

  it("does not call Steam when the public profile has no linked account", async () => {
    const user: User = {
      id: "user123",
      username: "testuser",
      email: "test@example.com",
      level: 1,
      xp: 0,
    };
    mockAxios.get.mockResolvedValue({ data: { user } });

    await expect(getPublicAchievementsOverview("user123")).resolves.toEqual({
      games: [],
      snapshots: [],
    });
    expect(getSteamLibraryForSteamId).not.toHaveBeenCalled();
  });
});
