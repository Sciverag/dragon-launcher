import { invoke } from "@tauri-apps/api/core";
import type { game } from "../types/game";
import { useAuthStore } from "../stores/authStore";
import { getSteamSession, loadSteamCredentials } from "./steamCredentialsService";

export class SteamCredentialsRequiredError extends Error {
    constructor(message = "Configura las claves de Steam en Ajustes para cargar la biblioteca remota.") {
        super(message);
        this.name = "SteamCredentialsRequiredError";
    }
}

export async function getSteamLocalLibrary() {
    const localGames = await invoke<game[]>("get_local_steam_library");

    return localGames.map<game>((entry) => ({
        ...entry,
        platform: "Steam" as const,
        isLocal: true,
    }));
}

export async function getSteamLibraryForSteamId(steamId: string) {
    const { steamApiKey } = await loadSteamCredentials();

    if (!steamApiKey) {
        throw new SteamCredentialsRequiredError();
    }

    const remoteGames = await invoke<game[]>("get_steam_library", {
        apiKey: steamApiKey,
        steamId,
    });

    return remoteGames.map<game>((entry) => ({
        ...entry,
        platform: "Steam" as const,
        isLocal: false,
    }));
}

export async function getSteamLibrary() {
    const { user } = useAuthStore.getState();
    const localSession = await getSteamSession();
    const steamId = user?.steamId ?? localSession?.steamId;

    if (!steamId) {
        throw new Error("Debes vincular una cuenta de Steam para obtener la biblioteca remota");
    }

    return getSteamLibraryForSteamId(steamId);
}

export async function mergeLibraries(localGames: game[], remoteGames: game[]) {
    const mergedGames: game[] = [];

    const remoteGamesMap = new Map(remoteGames.map((game) => [game.id, game]));

    for (const localGame of localGames) {
        const remoteGame = remoteGamesMap.get(localGame.id);

        if (remoteGame) {
            mergedGames.push({
                ...localGame,
                ...remoteGame,
                isLocal: true,
            });
        }

        else {
            mergedGames.push(localGame);
        }
    }

    for (const remoteGame of remoteGames) {
        if (!localGames.some((game) => game.id === remoteGame.id)) {
            mergedGames.push(remoteGame);
        }
    }
    return mergedGames.sort((a, b) => b.last_played - a.last_played);
}