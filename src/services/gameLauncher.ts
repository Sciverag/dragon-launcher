import { invoke } from "@tauri-apps/api/core";

export function getGameLaunchUrl(
  platform: string | undefined,
  gameId: string | undefined,
): string | null {
  if (!gameId) {
    return null;
  }

  switch (platform?.toLowerCase()) {
    case "steam":
      return `steam://launch/${encodeURIComponent(gameId)}/dialog`;
    default:
      return null;
  }
}

export async function launchGame(
  platform: string | undefined,
  gameId: string | undefined,
): Promise<void> {
  const launchUrl = getGameLaunchUrl(platform, gameId);

  if (!launchUrl) {
    throw new Error(
      `No hay un destino de lanzamiento configurado para ${platform || "esta plataforma"}.`,
    );
  }

  await invoke("launch_steam_game", {
    appId: gameId,
  });
}
