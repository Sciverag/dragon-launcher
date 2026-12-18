import { invoke, isTauri } from "@tauri-apps/api/core";

export type SteamCredentials = {
  steamApiKey: string;
  steamGridDbApiKey: string;
};

export type SteamSession = {
  steamId: string;
};

const EMPTY_CREDENTIALS: SteamCredentials = {
  steamApiKey: "",
  steamGridDbApiKey: "",
};

export async function loadSteamCredentials(): Promise<SteamCredentials> {
  if (!isTauri()) {
    return EMPTY_CREDENTIALS;
  }

  return invoke<SteamCredentials>("get_steam_credentials");
}

export async function saveSteamCredentials(
  credentials: SteamCredentials,
): Promise<void> {
  if (!isTauri()) {
    throw new Error("Las claves Steam solo se pueden guardar en la aplicación de escritorio.");
  }

  await invoke("save_steam_credentials", {
    steamApiKey: credentials.steamApiKey.trim(),
    steamGridDbApiKey: credentials.steamGridDbApiKey.trim(),
  });
}

export async function clearSteamCredentials(): Promise<void> {
  await saveSteamCredentials(EMPTY_CREDENTIALS);
}

export async function getSteamSession(): Promise<SteamSession | null> {
  if (!isTauri()) {
    return null;
  }

  return invoke<SteamSession | null>("get_steam_session");
}

export async function clearSteamSession(): Promise<void> {
  if (!isTauri()) {
    return;
  }

  await invoke("clear_steam_session");
}
