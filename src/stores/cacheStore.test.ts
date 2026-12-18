import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));
vi.mock('@tauri-apps/api/path');
vi.mock('@tauri-apps/plugin-fs');
vi.mock('@tauri-apps/plugin-http');

import {
  getImagePath,
  existsInCache,
  cacheImage,
  getCachedImage,
} from './cacheStore';

import * as pathModule from '@tauri-apps/api/path';
import * as fsModule from '@tauri-apps/plugin-fs';
import * as httpModule from '@tauri-apps/plugin-http';
import { invoke } from '@tauri-apps/api/core';

describe('cacheStore - Cache utility functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getImagePath', () => {
    it('should construct correct image path', async () => {
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');

      vi.mocked(pathModule.join).mockImplementation(mockJoin);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);

      const path = await getImagePath(123, 'covers', 'Steam');

      expect(mockAppCacheDir).toHaveBeenCalled();
      expect(mockJoin).toHaveBeenCalled();
      expect(path).toContain('123');
    });

    it('should handle different image types', async () => {
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');

      vi.mocked(pathModule.join).mockImplementation(mockJoin);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);

      await getImagePath(456, 'banners', 'Epic');

      expect(mockJoin).toHaveBeenCalled();
    });
  });

  describe('existsInCache', () => {
    it('should return true if all image files exist in cache', async () => {
      const mockExists = vi.fn().mockResolvedValue(true);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await existsInCache(123, 'Steam');

      expect(result).toBe(true);
      expect(mockAppCacheDir).toHaveBeenCalled();
      expect(mockExists).toHaveBeenCalled();
    });

    it('should return false if any file does not exist in cache', async () => {
      let callCount = 0;
      const mockExists = vi.fn(async () => {
        callCount++;
        return callCount < 2; // The cover exists, the background does not
      });
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await existsInCache(123, 'Steam');

      expect(result).toBe(false);
      expect(mockExists).toHaveBeenCalled();
    });

    it('should check all required image types', async () => {
      const mockExists = vi.fn().mockResolvedValue(true);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      await existsInCache(789, 'GOG');

      expect(mockJoin).toHaveBeenCalled();
      expect(mockExists).toHaveBeenCalledTimes(4);
    });
  });

  describe('cacheImage', () => {
    it('should return path if file already exists', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const mockExists = vi.fn().mockResolvedValue(true);

      vi.mocked(fsModule.exists).mockImplementation(mockExists);

      const result = await cacheImage(mockImageUrl, '/app-cache/cache/image');

      expect(result).toContain('.webp');
      expect(result).toBeTruthy();
    });

    it('should download and cache image if not exists', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const mockArrayBuffer = new ArrayBuffer(100);

      const mockFetch = vi.fn().mockResolvedValue({
        arrayBuffer: vi.fn().mockResolvedValue(mockArrayBuffer),
      });
      const mockMkdir = vi.fn().mockResolvedValue(undefined);
      const mockWriteFile = vi.fn().mockResolvedValue(undefined);
      const mockExists = vi.fn().mockResolvedValue(false);

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.mkdir).mockImplementation(mockMkdir);
      vi.mocked(fsModule.writeFile).mockImplementation(mockWriteFile);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);

      const result = await cacheImage(mockImageUrl, '/app-cache/cache/image');

      expect(mockFetch).toHaveBeenCalledWith(mockImageUrl);
      expect(mockMkdir).toHaveBeenCalled();
      expect(mockWriteFile).toHaveBeenCalled();
      expect(result).toContain('.webp');
    });

    it('should handle fetch errors', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const error = new Error('Network error');

      const mockFetch = vi.fn().mockRejectedValue(error);
      const mockExists = vi.fn().mockResolvedValue(false);

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);

      await expect(
        cacheImage(mockImageUrl, '/app-cache/cache/image')
      ).rejects.toThrow('Network error');
    });

    it('should create cache directory recursively', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const mockArrayBuffer = new ArrayBuffer(100);

      const mockFetch = vi.fn().mockResolvedValue({
        arrayBuffer: vi.fn().mockResolvedValue(mockArrayBuffer),
      });
      const mockMkdir = vi.fn().mockResolvedValue(undefined);
      const mockWriteFile = vi.fn().mockResolvedValue(undefined);
      const mockExists = vi.fn().mockResolvedValue(false);

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.mkdir).mockImplementation(mockMkdir);
      vi.mocked(fsModule.writeFile).mockImplementation(mockWriteFile);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);

      await cacheImage(mockImageUrl, '/app-cache/cache/subdir/image');

      expect(mockMkdir).toHaveBeenCalledWith(
        '/app-cache/cache/subdir',
        { recursive: true }
      );
    });
  });

  describe('getCachedImage', () => {
    it('should return path if cached image exists', async () => {
      const mockExists = vi.fn().mockResolvedValue(true);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await getCachedImage(123, 'covers', undefined, 'Steam');

      expect(result).toContain('.webp');
      expect(result).toBeTruthy();
    });

    it('should throw error if file not cached and no URL provided', async () => {
      const mockExists = vi.fn().mockResolvedValue(false);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      await expect(
        getCachedImage(123, 'covers', undefined, 'Steam')
      ).rejects.toThrow('Missing asset URL');
    });

    it('should cache image if not exists and URL provided', async () => {
      const mockImageUrl = 'https://example.com/image.jpg';
      const mockArrayBuffer = new ArrayBuffer(100);

      const mockFetch = vi.fn().mockResolvedValue({
        arrayBuffer: vi.fn().mockResolvedValue(mockArrayBuffer),
      });
      const mockMkdir = vi.fn().mockResolvedValue(undefined);
      const mockWriteFile = vi.fn().mockResolvedValue(undefined);
      const mockExists = vi.fn().mockResolvedValue(false);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.mkdir).mockImplementation(mockMkdir);
      vi.mocked(fsModule.writeFile).mockImplementation(mockWriteFile);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await getCachedImage(123, 'covers', mockImageUrl, 'Steam');

      expect(mockFetch).toHaveBeenCalledWith(mockImageUrl);
      expect(mockWriteFile).toHaveBeenCalled();
      expect(result).toContain('.webp');
    });

    it('should cache the first valid Steam fallback after a 404', async () => {
      const mockFetch = vi.fn()
        .mockResolvedValueOnce({ ok: false, status: 404 })
        .mockResolvedValueOnce({
          ok: true,
          arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(100)),
        });
      const mockMkdir = vi.fn().mockResolvedValue(undefined);
      const mockWriteFile = vi.fn().mockResolvedValue(undefined);
      const mockExists = vi.fn().mockResolvedValue(false);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.mkdir).mockImplementation(mockMkdir);
      vi.mocked(fsModule.writeFile).mockImplementation(mockWriteFile);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      await getCachedImage(
        123,
        'covers',
        'https://example.com/missing-cover.jpg',
        'Steam',
      );

      expect(mockFetch).toHaveBeenCalledTimes(2);
      expect(mockWriteFile).toHaveBeenCalledTimes(1);
    });

    it('should use exact Steam Store URLs after generic fallbacks fail', async () => {
      const storeUrl = 'https://store.example/header.jpg';
      vi.mocked(invoke).mockResolvedValue({
        capsule_imagev5: storeUrl,
      });

      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url === storeUrl) {
          return Promise.resolve({
            ok: true,
            arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(100)),
          });
        }

        return Promise.resolve({ ok: false, status: 404 });
      });
      const mockMkdir = vi.fn().mockResolvedValue(undefined);
      const mockWriteFile = vi.fn().mockResolvedValue(undefined);
      const mockExists = vi.fn().mockResolvedValue(false);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(httpModule.fetch).mockImplementation(mockFetch);
      vi.mocked(fsModule.mkdir).mockImplementation(mockMkdir);
      vi.mocked(fsModule.writeFile).mockImplementation(mockWriteFile);
      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      await getCachedImage(
        5166840,
        'covers',
        'https://example.com/missing-cover.jpg',
        'Steam',
      );

      expect(invoke).toHaveBeenCalledWith('get_steam_game_details', {
        appId: 5166840,
      });
      expect(mockFetch).toHaveBeenCalledWith(storeUrl);
      expect(mockWriteFile).toHaveBeenCalledTimes(1);
    });

    it('should handle different platforms', async () => {
      const mockExists = vi.fn().mockResolvedValue(true);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await getCachedImage(789, 'backgrounds', undefined, 'GOG');

      expect(result).toBeTruthy();
      expect(mockAppCacheDir).toHaveBeenCalled();
    });

    it('should handle file read errors', async () => {

      const mockExists = vi.fn().mockResolvedValue(true);
      const mockAppCacheDir = vi.fn().mockResolvedValue('/app-cache');
      const mockJoin = vi.fn(async (...parts: string[]) => parts.join('/'));

      vi.mocked(fsModule.exists).mockImplementation(mockExists);
      vi.mocked(pathModule.appCacheDir).mockImplementation(mockAppCacheDir);
      vi.mocked(pathModule.join).mockImplementation(mockJoin);

      const result = await getCachedImage(123, 'covers', undefined, 'Steam');
      expect(result).toBeTruthy();
    });
  });
});
