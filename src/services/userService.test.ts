import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import axios from 'axios';
import {
  getUserProfile,
  getPublicAchievementsOverview,
} from './userService';
import type { User } from '../types/user';

vi.mock('axios');

const mockAxios = vi.mocked(axios, { deep: true });

describe('userService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getUserProfile', () => {
    it('should fetch user profile by userId', async () => {
      const userId = 'user123';
      const mockUser: User = {
        id: userId,
        username: 'testuser',
        email: 'test@example.com',
        avatar: 'https://example.com/avatar.jpg',
      } as User;

      mockAxios.get.mockResolvedValue({
        data: { user: mockUser },
      });

      const result = await getUserProfile(userId);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `http://localhost:4500/users/${userId}`
      );
      expect(result).toEqual(mockUser);
    });

    it('should extract user from response data', async () => {
      const userId = 'user456';
      const mockUser: User = {
        id: userId,
        username: 'anotheruser',
      } as User;

      mockAxios.get.mockResolvedValue({
        data: { user: mockUser },
      });

      const result = await getUserProfile(userId);

      expect(result).toEqual(mockUser);
      expect(result.id).toBe(userId);
    });

    it('should handle API errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('User not found'));

      await expect(getUserProfile('invalid-user')).rejects.toThrow('User not found');
    });

    it('should handle network errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('Network error'));

      await expect(getUserProfile('user123')).rejects.toThrow('Network error');
    });

    it('should construct correct endpoint URL', async () => {
      mockAxios.get.mockResolvedValue({
        data: { user: {} as User },
      });

      await getUserProfile('specific-user-id');

      expect(mockAxios.get).toHaveBeenCalledWith(
        'http://localhost:4500/users/specific-user-id'
      );
    });
  });

  describe('getPublicAchievementsOverview', () => {
    it('should fetch public achievements overview', async () => {
      const userId = 'user123';
      const mockData = {
        games: [
          { id: '1', name: 'Game 1', platform: 'Steam' },
        ],
        snapshots: [
          {
            appId: '1',
            achievements: [],
            updatedAt: 1000000,
          },
        ],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getPublicAchievementsOverview(userId);

      expect(mockAxios.get).toHaveBeenCalledWith(
        `http://localhost:4500/assets/steam/users/${userId}/achievements-overview`
      );
      expect(result).toEqual(mockData);
    });

    it('should include games in response', async () => {
      const userId = 'user456';
      const mockData = {
        games: [
          { id: '1', name: 'Game 1', platform: 'Steam' },
          { id: '2', name: 'Game 2', platform: 'Steam' },
        ],
        snapshots: [],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getPublicAchievementsOverview(userId);

      expect(result.games).toHaveLength(2);
      expect(result.games[0].name).toBe('Game 1');
    });

    it('should include achievement snapshots in response', async () => {
      const userId = 'user789';
      const mockData = {
        games: [],
        snapshots: [
          {
            appId: '570',
            achievements: [
              { name: 'ach1', unlocked: true },
            ],
            updatedAt: 1500000,
          },
        ],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getPublicAchievementsOverview(userId);

      expect(result.snapshots).toHaveLength(1);
      expect(result.snapshots[0].appId).toBe('570');
    });

    it('should handle empty games and snapshots', async () => {
      const userId = 'user000';
      const mockData = {
        games: [],
        snapshots: [],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getPublicAchievementsOverview(userId);

      expect(result.games).toEqual([]);
      expect(result.snapshots).toEqual([]);
    });

    it('should handle API errors', async () => {
      mockAxios.get.mockRejectedValue(new Error('User not found'));

      await expect(
        getPublicAchievementsOverview('invalid-user')
      ).rejects.toThrow('User not found');
    });

    it('should construct correct endpoint URL', async () => {
      mockAxios.get.mockResolvedValue({
        data: { games: [], snapshots: [] },
      });

      await getPublicAchievementsOverview('specific-user-123');

      expect(mockAxios.get).toHaveBeenCalledWith(
        'http://localhost:4500/assets/steam/users/specific-user-123/achievements-overview'
      );
    });

    it('should handle multiple snapshots', async () => {
      const userId = 'user999';
      const mockData = {
        games: [],
        snapshots: [
          {
            appId: '570',
            achievements: [],
            updatedAt: 1000000,
          },
          {
            appId: '730',
            achievements: [],
            updatedAt: 2000000,
          },
          {
            appId: '1091500',
            achievements: [],
            updatedAt: 3000000,
          },
        ],
      };

      mockAxios.get.mockResolvedValue({ data: mockData });

      const result = await getPublicAchievementsOverview(userId);

      expect(result.snapshots).toHaveLength(3);
    });
  });
});
