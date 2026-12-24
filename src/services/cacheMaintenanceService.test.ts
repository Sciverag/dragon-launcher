import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@tauri-apps/api/core');
vi.mock('@tauri-apps/api/path');
vi.mock('@tauri-apps/plugin-fs');

import { clearLocalAppCache } from './cacheMaintenanceService';
import { openLocalAppCache } from './cacheMaintenanceService';
import { isTauri } from '@tauri-apps/api/core';
import { invoke } from '@tauri-apps/api/core';
import { appCacheDir, join } from '@tauri-apps/api/path';
import { exists, remove } from '@tauri-apps/plugin-fs';

describe('cacheMaintenanceService', () => {
  const mockIsTauri = vi.mocked(isTauri);
  const mockInvoke = vi.mocked(invoke);
  const mockAppCacheDir = vi.mocked(appCacheDir);
  const mockJoin = vi.mocked(join);
  const mockExists = vi.mocked(exists);
  const mockRemove = vi.mocked(remove);

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    
    mockAppCacheDir.mockResolvedValue('/home/user/.cache/dragon-launcher');
    mockJoin.mockResolvedValue('/home/user/.cache/dragon-launcher/images');
    mockExists.mockResolvedValue(true);
    mockRemove.mockResolvedValue(undefined);
    mockInvoke.mockResolvedValue(undefined);
  });

  afterEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe('clearLocalAppCache', () => {
    it('should clear localStorage items', async () => {
      localStorage.setItem('achievementProgressSnapshots', '{"data": "test"}');
      localStorage.setItem('claimedGameTitles', '["game1", "game2"]');

      await clearLocalAppCache();

      expect(localStorage.getItem('achievementProgressSnapshots')).toBeNull();
      expect(localStorage.getItem('claimedGameTitles')).toBeNull();
    });

    it('should not throw if localStorage items do not exist', async () => {
      expect(localStorage.getItem('achievementProgressSnapshots')).toBeNull();
      expect(localStorage.getItem('claimedGameTitles')).toBeNull();

      await expect(clearLocalAppCache()).resolves.not.toThrow();
    });

    it('should check if Tauri is available before clearing disk cache', async () => {
      mockIsTauri.mockReturnValue(false);

      const result = await clearLocalAppCache();

      expect(mockIsTauri).toHaveBeenCalled();
      expect(result.removedDiskCache).toBe(false);
      expect(mockAppCacheDir).not.toHaveBeenCalled();
    });

    it('should clear disk cache when Tauri is available', async () => {
      mockIsTauri.mockReturnValue(true);
      mockExists.mockResolvedValue(true);

      const result = await clearLocalAppCache();

      expect(mockAppCacheDir).toHaveBeenCalled();
      expect(mockJoin).toHaveBeenCalledWith('/home/user/.cache/dragon-launcher', 'images');
      expect(mockExists).toHaveBeenCalledWith('/home/user/.cache/dragon-launcher/images');
      expect(mockRemove).toHaveBeenCalledWith('/home/user/.cache/dragon-launcher/images', { recursive: true });
      expect(result.removedDiskCache).toBe(true);
    });

    it('should return false when cache directory does not exist', async () => {
      mockIsTauri.mockReturnValue(true);
      mockExists.mockResolvedValue(false);

      const result = await clearLocalAppCache();

      expect(result.removedDiskCache).toBe(false);
      expect(mockRemove).not.toHaveBeenCalled();
    });

    it('should not remove disk cache if it does not exist', async () => {
      mockIsTauri.mockReturnValue(true);
      mockExists.mockResolvedValue(false);

      await clearLocalAppCache();

      expect(mockRemove).not.toHaveBeenCalled();
    });

    it('should clear both localStorage and disk cache simultaneously', async () => {
      mockIsTauri.mockReturnValue(true);
      localStorage.setItem('achievementProgressSnapshots', 'test');
      localStorage.setItem('claimedGameTitles', 'test');

      const result = await clearLocalAppCache();

      expect(localStorage.getItem('achievementProgressSnapshots')).toBeNull();
      expect(localStorage.getItem('claimedGameTitles')).toBeNull();
      expect(result.removedDiskCache).toBe(true);
      expect(mockRemove).toHaveBeenCalled();
    });

    it('should construct correct cache path', async () => {
      mockIsTauri.mockReturnValue(true);
      const appCachePath = '/custom/app/cache';
      mockAppCacheDir.mockResolvedValue(appCachePath);
      mockJoin.mockResolvedValue(`${appCachePath}/images`);

      await clearLocalAppCache();

      expect(mockJoin).toHaveBeenCalledWith(appCachePath, 'images');
    });

    describe('openLocalAppCache', () => {
      it('opens the asset cache through Tauri', async () => {
        mockIsTauri.mockReturnValue(true);

        await openLocalAppCache();

        expect(mockInvoke).toHaveBeenCalledWith('open_local_app_cache');
      });

      it('rejects when Tauri is not available', async () => {
        mockIsTauri.mockReturnValue(false);

        await expect(openLocalAppCache()).rejects.toThrow(
          'Abrir la cache local solo está disponible',
        );
        expect(mockInvoke).not.toHaveBeenCalled();
      });
    });
  });
});
