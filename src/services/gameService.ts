import { convertFileSrc, invoke } from "@tauri-apps/api/core";
import type { SteamPlayerAchievementsResponse } from "../types/game";
import { useAuthStore } from "../stores/authStore";
import {
    getSteamSession,
    loadSteamCredentials,
} from "./steamCredentialsService";

export type SteamAssetResponse = {
    libraryCapsule?: string;
    header?: string;
    hero?: string;
    logo?: string;
    background?: string;
    icon?: string;
};

export type SteamGameDetails = {
    steam_appid?: string | number;
    name?: string;
    detailed_description?: string;
    developers?: string[];
    genres?: Array<{ description: string }>;
    release_date?: {
        date?: string;
        coming_soon?: boolean;
    };
    movies?: Array<{
        hls_h264?: string;
        dash_h264?: string;
        dash_av1?: string;
        thumbnail?: string;
    }>;
    achievements?: {
        total?: number;
    };
    [key: string]: unknown;
};

export function hasValidSteamAchievements(achievementsData: unknown): boolean {
    if (!achievementsData || typeof achievementsData !== "object") {
        return false;
    }

    const total = (achievementsData as { total?: unknown }).total;
    return typeof total === "number" && Number.isFinite(total) && total > 0;
}

export async function getGameDetails(gameId: string | number) {
    const parsedGameId = Number(gameId);

    if (!Number.isFinite(parsedGameId)) {
        throw new Error("Invalid Steam app id");
    }

    return invoke<SteamGameDetails>("get_steam_game_details", {
        appId: parsedGameId,
    });
}

export async function getGameAssets(gameId: string | number, platform: string) {
    const parsedGameId = Number(gameId);

    if (!Number.isFinite(parsedGameId)) {
        throw new Error("Invalid Steam app id");
    }

    const { steamGridDbApiKey } = await loadSteamCredentials();

    const assets = await invoke<SteamAssetResponse>("get_steam_assets", {
        appId: parsedGameId,
        platform: platform.toLowerCase(),
        steamgriddbApiKey: steamGridDbApiKey || null,
    });

    return Object.fromEntries(
        Object.entries(assets).map(([key, value]) => [
            key,
            typeof value === "string" && isLocalAssetPath(value)
                ? convertFileSrc(value)
                : value,
        ]),
    ) as SteamAssetResponse;
}

function isLocalAssetPath(value: string) {
    return /^[a-zA-Z]:[\\/]/.test(value) || value.startsWith("\\\\");
}

async function getAchievementsForSteamId(
    gameId: string | number,
    steamId: string,
) {
    const parsedGameId = Number(gameId);
    const { steamApiKey } = await loadSteamCredentials();

    if (!Number.isFinite(parsedGameId)) {
        throw new Error("Invalid Steam app id");
    }

    if (!steamApiKey) {
        throw new Error("Configura la clave de Steam Web API en Ajustes para cargar los logros.");
    }

    return invoke<SteamPlayerAchievementsResponse>(
        "get_steam_player_achievements",
        {
            appId: parsedGameId,
            apiKey: steamApiKey,
            steamId,
        },
    );
}

export async function getSteamPlayerAchievements(
    gameId: string | number
) {
    const { user } = useAuthStore.getState();
    const localSession = await getSteamSession();
    const steamId = user?.steamId ?? localSession?.steamId;

    if (!steamId) {
        throw new Error("Debes vincular una cuenta de Steam para cargar los logros.");
    }

    return getAchievementsForSteamId(gameId, steamId);
}

export async function getSteamPlayerAchievementsForSteamId(
    gameId: string | number,
    steamId: string,
) {
    return getAchievementsForSteamId(gameId, steamId);
}

async function getAchievementsBatchForSteamId(
    gameIds: Array<string | number>,
    steamId: string,
) {
    const appIds = Array.from(
        new Set(
            gameIds
                .map((gameId) => Number(gameId))
                .filter((gameId) => Number.isFinite(gameId)),
        ),
    );

    if (appIds.length === 0) {
        return [] as SteamPlayerAchievementsResponse[];
    }

    const { steamApiKey } = await loadSteamCredentials();

    if (!steamApiKey) {
        throw new Error("Configura la clave de Steam Web API en Ajustes para cargar los logros.");
    }

    return invoke<SteamPlayerAchievementsResponse[]>(
        "get_steam_player_achievements_batch",
        {
            appIds,
            apiKey: steamApiKey,
            steamId,
        },
    );
}

export async function getSteamPlayerAchievementsBatch(
    gameIds: Array<string | number>
) {
    const { user } = useAuthStore.getState();
    const localSession = await getSteamSession();
    const steamId = user?.steamId ?? localSession?.steamId;

    if (!steamId) {
        throw new Error("Debes vincular una cuenta de Steam para cargar los logros.");
    }

    return getAchievementsBatchForSteamId(gameIds, steamId);
}

export async function getSteamPlayerAchievementsBatchForSteamId(
    gameIds: Array<string | number>,
    steamId: string,
) {
    return getAchievementsBatchForSteamId(gameIds, steamId);
}