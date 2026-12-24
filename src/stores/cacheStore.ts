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

export async function getCachedImage(appId: number, type: string, url: string | undefined, platform: string) {
    const path = await getImagePath(appId, type, platform);
    const cachedPath = await findCachedImage(appId, type, platform);

    if (cachedPath) {
        return cachedPath;
    }

    if (!url) {
        throw new Error(`Missing asset URL for ${platform}/${type}/${appId} on cache miss`);
    }

    if (!url.startsWith('asset:')) {
        throw new Error(`Non-local asset URL for ${platform}/${type}/${appId}`);
    }

    try {
        return await cacheImage(url, path);
    } catch (error) {
        if (error instanceof ImageDownloadError && error.status === 404) {
            throw new Error(`Local asset not found for ${platform}/${type}/${appId}`, { cause: error });
        }

        throw error;
    }
}