const STEAM_ACHIEVEMENT_CDN_HOSTS = [
  "cdn.cloudflare.steamstatic.com",
  "shared.cloudflare.steamstatic.com",
  "cdn.akamai.steamstatic.com",
  "shared.akamai.steamstatic.com",
  "steamcdn-a.akamaihd.net",
] as const;

const STEAM_ACHIEVEMENT_PATH = /\/steamcommunity\/public\/images\/apps\/\d+\/[^/]+$/i;

function isSteamAchievementImageUrl(value: string) {
  try {
    return STEAM_ACHIEVEMENT_PATH.test(new URL(value).pathname);
  } catch {
    return false;
  }
}

function getCdnAlternatives(value: string) {
  if (!isSteamAchievementImageUrl(value)) {
    return [];
  }

  const url = new URL(value);
  return STEAM_ACHIEVEMENT_CDN_HOSTS.filter(
    (host) => host !== url.hostname,
  ).map((host) => {
    const alternative = new URL(url);
    alternative.hostname = host;
    alternative.hash = "";
    return alternative.toString();
  });
}

export function getAchievementImageSources({
  icon,
  iconGray,
  locked,
}: {
  icon?: string;
  iconGray?: string;
  locked: boolean;
}) {
  const preferredIcons = locked ? [iconGray, icon] : [icon, iconGray];

  return Array.from(
    new Set(
      preferredIcons
        .flatMap((source) => {
          const trimmedSource = source?.trim();
          return trimmedSource
            ? [trimmedSource, ...getCdnAlternatives(trimmedSource)]
            : [];
        }),
    ),
  );
}
