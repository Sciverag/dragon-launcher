import { invoke } from '@tauri-apps/api/core';
import { appCacheDir, join } from '@tauri-apps/api/path';
import { exists, writeFile, mkdir } from '@tauri-apps/plugin-fs';
import { fetch } from '@tauri-apps/plugin-http';

const IMAGE_CACHE_DIRECTORY = 'images';
const CACHE_IMAGE_EXTENSIONS = ['webp', 'jpg', 'jpeg', 'png', 'avif'];
const CACHE_TYPE_ALIASES: Record<string, string[]> = {
    covers: ['covers'],
    background: ['background', 'heroes'],
    logo: ['logo', 'logos'],
    icon: ['icon', 'icons'],
};

class ImageDownloadError extends Error {
    public readonly status: number;

    constructor(status: number) {
        super(`Could not download image asset: ${status}`);
        this.status = status;
        this.name = 'ImageDownloadError';
    }
}

type SteamStoreDetails = {
    capsule_imagev5?: unknown;
    capsule_image?: unknown;
    header_image?: unknown;
    background_raw?: unknown;
    background?: unknown;
};

const steamStoreDetailsPromises = new Map<
    number,
    Promise<SteamStoreDetails | null>
>();

export async function getImagePath(appId: number, type: string, platform: string) {
    const base = await appCacheDir();
    return await join(base, IMAGE_CACHE_DIRECTORY, `${platform}`, `${type}`, `${appId}`);
}

async function getCachePathCandidates(appId: number, type: string, platform: string) {
    const base = await appCacheDir();
    const typeAliases = CACHE_TYPE_ALIASES[type] ?? [type];
    const platformAliases = Array.from(
        new Set([platform, platform.toLowerCase(), platform.toUpperCase()]),
    );
    const candidates: string[] = [];

    const cacheRoots = [
        ...platformAliases.map((platformAlias) => [
            base,
            IMAGE_CACHE_DIRECTORY,
            platformAlias,
        ]),
        [base, IMAGE_CACHE_DIRECTORY],
    ];

    for (const cacheRoot of cacheRoots) {
        for (const typeAlias of typeAliases) {
            const imagePath = await join(...cacheRoot, typeAlias, `${appId}`);
            candidates.push(
                ...CACHE_IMAGE_EXTENSIONS.map(
                    (extension) => `${imagePath}.${extension}`,
                ),
            );
        }
    }

    return candidates;
}

async function findCachedImage(appId: number, type: string, platform: string) {
    const candidates = await getCachePathCandidates(appId, type, platform);

    for (const candidate of candidates) {
        if (await exists(candidate)) {
            return candidate;
        }
    }

    return undefined;
}

async function hasCachedImage(appId: number, type: string, platform: string) {
    return Boolean(await findCachedImage(appId, type, platform));
}

export async function existsInCache(appId: number, platform: string) {
    const coverExists = await hasCachedImage(appId, 'covers', platform);
    const backExists = await hasCachedImage(appId, 'background', platform);
    const logoExists = await hasCachedImage(appId, 'logo', platform);
    const iconExists = await hasCachedImage(appId, 'icon', platform);

    return coverExists && backExists && logoExists && iconExists;

}

export async function cacheImage(url: string, localPath: string) {
    const filePath = `${localPath}.webp`
    const fileExists = await exists(filePath);

    if (fileExists) return filePath;

    let dir;

    if (localPath.includes('/')) {
        dir = localPath.split('/').slice(0, -1).join('/');
    } else {
        dir = localPath.split('\\').slice(0, -1).join('\\');
    }

    await mkdir(dir, { recursive: true });
    const response = await fetch(url);
    if (response.ok === false) {
        throw new ImageDownloadError(response.status);
    }
    const arrayBuffer = await response.arrayBuffer();

    await writeFile(filePath, new Uint8Array(arrayBuffer));

    return filePath;
}

function getSteamAssetFallbackUrls(appId: number, type: string) {
    const base = `https://cdn.cloudflare.steamstatic.com/steam/apps/${appId}`;
    const storeBase = `https://shared.cloudflare.steamstatic.com/store_item_assets/steam/apps/${appId}`;

    switch (type) {
        case 'covers':
            return [
                `${base}/library_600x900.jpg`,
                `${storeBase}/library_600x900.jpg`,
                `${base}/capsule_616x353.jpg`,
                `${storeBase}/capsule_616x353.jpg`,
                `${base}/header.jpg`,
                `${storeBase}/header.jpg`,
                `${base}/capsule_231x87.jpg`,
                `${storeBase}/capsule_231x87.jpg`,
            ];
        case 'background':
            return [
                `${base}/library_hero.jpg`,
                `${storeBase}/library_hero.jpg`,
                `${base}/background.jpg`,
                `${storeBase}/background.jpg`,
                `${base}/header.jpg`,
                `${storeBase}/header.jpg`,
            ];
        case 'logo':
            return [`${base}/logo.png`, `${storeBase}/logo.png`];
        default:
            return [];
    }
}

function getStringValue(value: unknown) {
    return typeof value === 'string' && value.trim().length > 0
        ? value
        : undefined;
}

function getSteamStoreDetails(appId: number) {
    const cachedPromise = steamStoreDetailsPromises.get(appId);
    if (cachedPromise) {
        return cachedPromise;
    }

    const detailsPromise = invoke<SteamStoreDetails>('get_steam_game_details', {
        appId,
    })
        .then((details) => details)
        .catch(() => null);

    steamStoreDetailsPromises.set(appId, detailsPromise);
    return detailsPromise;
}

async function getSteamStoreAssetUrls(appId: number, type: string) {
    if (type !== 'covers' && type !== 'background') {
        return [];
    }

    const details = await getSteamStoreDetails(appId);
    if (!details) {
        return [];
    }

    if (type === 'covers') {
        return [
            getStringValue(details.capsule_imagev5),
            getStringValue(details.capsule_image),
            getStringValue(details.header_image),
        ].filter((value): value is string => value !== undefined);
    }

    if (type === 'background') {
        return [
            getStringValue(details.background_raw),
            getStringValue(details.background),
            getStringValue(details.header_image),
        ].filter((value): value is string => value !== undefined);
    }

    return [];
}

export async function getCachedImage(appId: number, type: string, url: string | undefined, platform: string) {
    const path = await getImagePath(appId, type, platform);
    const cachedPath = await findCachedImage(appId, type, platform);

    if (cachedPath) {
        return cachedPath;
    }

    if (!url) {
        throw new Error(`Missing asset URL for ${platform}/${type}/${appId} on cache miss`);
    }

    const candidateUrls = [
        url,
        ...(platform.toLowerCase() === 'steam'
            ? getSteamAssetFallbackUrls(appId, type)
            : []),
    ].filter((candidate, index, candidates) => candidates.indexOf(candidate) === index);
    let lastNotFound: ImageDownloadError | undefined;

    const tryCandidates = async (candidates: string[]) => {
        for (const candidate of candidates) {
            try {
                return await cacheImage(candidate, path);
            } catch (error) {
                if (error instanceof ImageDownloadError && error.status === 404) {
                    lastNotFound = error;
                    continue;
                }

                throw error;
            }
        }

        return undefined;
    };

    const cachedFallback = await tryCandidates(candidateUrls);
    if (cachedFallback) {
        return cachedFallback;
    }

    if (platform.toLowerCase() === 'steam') {
        const storeCandidates = await getSteamStoreAssetUrls(appId, type);
        const storeFallback = await tryCandidates(
            storeCandidates.filter(
                (candidate, index, candidates) =>
                    !candidateUrls.includes(candidate) &&
                    candidates.indexOf(candidate) === index,
            ),
        );
        if (storeFallback) {
            return storeFallback;
        }
    }

    throw lastNotFound ?? new Error(`Could not download image asset for ${platform}/${type}/${appId}`);
}