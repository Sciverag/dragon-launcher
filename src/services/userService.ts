import axios from "axios";
import type { User } from "../types/user";
import type { game, SteamAchievementProgress } from "../types/game";
import {
    getSteamPlayerAchievementsBatchForSteamId,
} from "./gameService";
import { getSteamLibraryForSteamId } from "./libraryService";

type AchievementSnapshotResponse = {
    appId: string;
    achievements: SteamAchievementProgress[];
    updatedAt: number;
};

export type PublicAchievementsOverviewResponse = {
    games: game[];
    snapshots: AchievementSnapshotResponse[];
};

export async function getUserProfile(userId: string) {
    const response = await axios.get<{ user: User }>(
        `http://localhost:4500/users/${userId}`,
    );

    return response.data.user;
}

export async function getPublicAchievementsOverview(userId: string) {
    const user = await getUserProfile(userId);

    if (!user.steamId) {
        return {
            games: [],
            snapshots: [],
        } satisfies PublicAchievementsOverviewResponse;
    }

    const games = await getSteamLibraryForSteamId(user.steamId);
    const appIds = games.map((game) => game.id);
    const achievements = await getSteamPlayerAchievementsBatchForSteamId(
        appIds,
        user.steamId,
    );

    return {
        games,
        snapshots: achievements.map((entry) => ({
            appId: String(entry.appId),
            achievements: entry.achievements,
            updatedAt: Date.now(),
        })),
    } satisfies PublicAchievementsOverviewResponse;
}