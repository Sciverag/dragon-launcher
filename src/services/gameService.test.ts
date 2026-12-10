import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import axios from 'axios';
import {
  hasValidSteamAchievements,
  getGameDetails,
  getGameAssets,
  getSteamPlayerAchievements,
  getSteamPlayerAchievementsBatch,
} from './gameService';

vi.mock('axios');

const mockAxios = vi.mocked(axios);

describe('gameService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('hasValidSteamAchievements', () => {
    it('returns false for null/undefined', () => {
      expect(hasValidSteamAchievements(null)).toBe(false);
      expect(hasValidSteamAchievements(undefined)).toBe(false);
    });

    it('returns false for non-object types', () => {
      expect(hasValidSteamAchievements('string')).toBe(false);
      expect(hasValidSteamAchievements(123)).toBe(false);
      expect(hasValidSteamAchievements([])).toBe(false);
    });

    it('returns false when total is not a number', () => {
      expect(hasValidSteamAchievements({ total: 'string' })).toBe(false);
      expect(hasValidSteamAchievements({ total: null })).toBe(false);
    });

    it('returns false when total is 0 or negative', () => {
      expect(hasValidSteamAchievements({ total: 0 })).toBe(false);
      expect(hasValidSteamAchievements({ total: -1 })).toBe(false);
    });

    it('returns false for Infinity and NaN', () => {
      expect(hasValidSteamAchievements({ total: Infinity })).toBe(false);
      expect(hasValidSteamAchievements({ total: -Infinity })).toBe(false);
      expect(hasValidSteamAchievements({ total: NaN })).toBe(false);
    });

    it('returns true for valid positive total', () => {
      expect(hasValidSteamAchievements({ total: 1 })).toBe(true);
      expect(hasValidSteamAchievements({ total: 10 })).toBe(true);
      expect(hasValidSteamAchievements({ total: 100 })).toBe(true);
    });

    it('returns true for decimal totals', () => {
      expect(hasValidSteamAchievements({ total: 1.5 })).toBe(true);
      expect(hasValidSteamAchievements({ total: 10.1 })).toBe(true);
    });

    it('handles objects with extra properties', () => {
      expect(hasValidSteamAchievements({
        total: 5,
        extra: 'property',
        another: { nested: 'value' },
      })).toBe(true);
    });
  });

  describe('getGameDetails', () => {
    it('should fetch game details for string gameId', async () => {
      const gameId = '570';
      const mockData = {
        [gameId]: {
          data: {
            name: 'Dota 2',
            type: 'game',
          },
        },
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getGameDetails(gameId);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `/steam-api/api/appdetails?appids=${gameId}`
      );
      expect(result).toEqual({ name: 'Dota 2', type: 'game' });
    });

    it('should fetch game details for numeric gameId', async () => {
      const gameId = 570;
      const mockData = {
        [gameId]: {
          data: {
            name: 'Dota 2',
          },
        },
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getGameDetails(gameId);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `/steam-api/api/appdetails?appids=${gameId}`
      );
      expect(result).toEqual({ name: 'Dota 2' });
    });

    it('should handle API errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('API error'));

      await expect(getGameDetails('570')).rejects.toThrow('API error');
    });
  });

  describe('getGameAssets', () => {
    it('should fetch game assets for a platform', async () => {
      const gameId = '570';
      const platform = 'Windows';
      const mockData = {
        images: ['img1.jpg', 'img2.jpg'],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getGameAssets(gameId, platform);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `http://localhost:4500/assets/steam/${gameId}/${platform.toLowerCase()}`
      );
      expect(result).toEqual(mockData);
    });

    it('should convert platform to lowercase', async () => {
      const gameId = 570;
      const platform = 'WINDOWS';

      mockAxios.get.mockResolvedValue({ data: {} });

      await getGameAssets(gameId, platform);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `http://localhost:4500/assets/steam/${gameId}/windows`
      );
    });

    it('should handle API errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('Network error'));

      await expect(getGameAssets('570', 'Windows')).rejects.toThrow('Network error');
    });
  });

  describe('getSteamPlayerAchievements', () => {
    it('should fetch achievements with authorization token', async () => {
      const gameId = '570';
      const token = 'test-token-123';
      const mockData = {
        total: 50,
        achievements: [],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getSteamPlayerAchievements(gameId, token);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `http://localhost:4500/assets/steam/achievements/${gameId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      expect(result).toEqual(mockData);
    });

    it('should include Bearer token in Authorization header', async () => {
      const gameId = 570;
      const token = 'secret-token';

      mockAxios.get.mockResolvedValue({ data: {} });

      await getSteamPlayerAchievements(gameId, token);

      const callArgs = mockAxios.get.mock.calls[0];
      expect(callArgs?.[1]?.headers?.Authorization).toBe(`Bearer ${token}`);
    });

    it('should handle API errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('Unauthorized'));

      await expect(
        getSteamPlayerAchievements('570', 'invalid-token')
      ).rejects.toThrow('Unauthorized');
    });
  });

  describe('getSteamPlayerAchievementsBatch', () => {
    it('should fetch batch achievements with deduplicated IDs', async () => {
      const gameIds = ['570', '570', '730'];
      const token = 'test-token';
      const mockData = [
        { total: 50 },
        { total: 30 },
      ];

      mockAxios.post.mockResolvedValue({ data: mockData });

      const result = await getSteamPlayerAchievementsBatch(gameIds, token);

      expect(mockAxios.post).toHaveBeenCalledWith(
        'http://localhost:4500/assets/steam/achievements/batch',
        { appIds: [570, 730] },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      expect(result).toEqual(mockData);
    });

    it('should filter invalid IDs', async () => {
      const gameIds = ['570', 'invalid', '730'];
      const token = 'test-token';

      mockAxios.post.mockResolvedValue({ data: [] });

      await getSteamPlayerAchievementsBatch(gameIds, token);

      const callArgs = mockAxios.post.mock.calls[0];
      expect((callArgs[1] as { appIds: number[] }).appIds).toEqual([570, 730]);
    });

    it('should return empty array for empty IDs after filtering', async () => {
      const gameIds = ['invalid', 'also-invalid'];
      const token = 'test-token';

      const result = await getSteamPlayerAchievementsBatch(gameIds, token);

      expect(result).toEqual([]);
      expect(mockAxios.post).not.toHaveBeenCalled();
    });

    it('should handle empty input array', async () => {
      const gameIds: Array<string | number> = [];
      const token = 'test-token';

      const result = await getSteamPlayerAchievementsBatch(gameIds, token);

      expect(result).toEqual([]);
      expect(mockAxios.post).not.toHaveBeenCalled();
    });

    it('should include Bearer token in Authorization header', async () => {
      const gameIds = ['570', '730'];
      const token = 'secret-token';

      mockAxios.post.mockResolvedValue({ data: [] });

      await getSteamPlayerAchievementsBatch(gameIds, token);

      const callArgs = mockAxios.post.mock.calls[0];
      expect(callArgs?.[2]?.headers?.Authorization).toBe(`Bearer ${token}`);
    });

    it('should handle API errors', async () => {
      mockAxios.post.mockRejectedValue(new Error('Batch error'));

      await expect(
        getSteamPlayerAchievementsBatch(['570'], 'token')
      ).rejects.toThrow('Batch error');
    });

    it('should convert string IDs to numbers', async () => {
      const gameIds = ['570', '730', '1091500'];
      const token = 'test-token';

      mockAxios.post.mockResolvedValue({ data: [] });

      await getSteamPlayerAchievementsBatch(gameIds, token);

      const callArgs = mockAxios.post.mock.calls[0];
      expect((callArgs[1] as { appIds: number[] }).appIds).toEqual([570, 730, 1091500]);
    });

    it('should deduplicate numeric and string IDs', async () => {
      const gameIds: Array<string | number> = [570, '570', 730, '730'];
      const token = 'test-token';

      mockAxios.post.mockResolvedValue({ data: [] });

      await getSteamPlayerAchievementsBatch(gameIds, token);

      const callArgs = mockAxios.post.mock.calls[0];
      expect((callArgs[1] as { appIds: number[] }).appIds).toEqual([570, 730]);
    });
  });
});
