import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getSteamLibrary, getSteamLocalLibrary, mergeLibraries } from './libraryService';
import type { game } from '../types/game';

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
}));

vi.mock('axios');

vi.mock('../stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn(),
  },
}));

import axios from 'axios';
import { useAuthStore } from '../stores/authStore';
import { invoke } from '@tauri-apps/api/core';

describe('libraryService', () => {
  const mockGames: game[] = [
    {
      id: '1',
      name: 'Game 1',
      platform: 'Steam',
      last_played: 1000,
    } as game,
    {
      id: '2',
      name: 'Game 2',
      platform: 'Steam',
      last_played: 2000,
    } as game,
  ];

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('getSteamLocalLibrary', () => {
    it('should fetch and format local Steam library', async () => {
      vi.mocked(invoke).mockResolvedValue(mockGames);

      const result = await getSteamLocalLibrary();

      expect(result).toHaveLength(2);
      expect(result[0]).toEqual({
        ...mockGames[0],
        platform: 'Steam',
        isLocal: true,
      });
      expect(invoke).toHaveBeenCalledWith('get_steam_library');
    });

    it('should mark games as local', async () => {
      vi.mocked(invoke).mockResolvedValue([mockGames[0]]);

      const result = await getSteamLocalLibrary();

      expect(result[0].isLocal).toBe(true);
    });
  });

  describe('getSteamLibrary', () => {
    it('should throw error when no token', async () => {
      vi.mocked(useAuthStore.getState).mockReturnValue(
        { token: null } as ReturnType<typeof useAuthStore.getState>
      );

      await expect(getSteamLibrary()).rejects.toThrow(
        'Debes iniciar sesion para obtener la libreria de Steam'
      );
    });

    it('should fetch remote Steam library with token', async () => {
      vi.mocked(useAuthStore.getState).mockReturnValue(
        { token: 'test-token' } as ReturnType<typeof useAuthStore.getState>
      );
      vi.mocked(axios.get).mockResolvedValue({
        data: mockGames,
      } as Awaited<ReturnType<typeof axios.get>>);

      const result = await getSteamLibrary();

      expect(result).toHaveLength(2);
      expect(result[0].isLocal).toBe(false);
      expect(axios.get).toHaveBeenCalledWith(
        'http://localhost:4500/assets/steam/library',
        {
          headers: {
            Authorization: 'Bearer test-token',
          },
        }
      );
    });

    it('should mark remote games correctly', async () => {
      vi.mocked(useAuthStore.getState).mockReturnValue(
        { token: 'test-token' } as ReturnType<typeof useAuthStore.getState>
      );
      vi.mocked(axios.get).mockResolvedValue({
        data: [mockGames[0]],
      } as Awaited<ReturnType<typeof axios.get>>);

      const result = await getSteamLibrary();

      expect(result[0].isLocal).toBe(false);
    });

    it('should handle API errors', async () => {
      vi.mocked(useAuthStore.getState).mockReturnValue(
        { token: 'test-token' } as ReturnType<typeof useAuthStore.getState>
      );
      const error = new Error('API Error');
      vi.mocked(axios.get).mockRejectedValue(error);

      await expect(getSteamLibrary()).rejects.toThrow('API Error');
    });
  });

  describe('mergeLibraries', () => {
    it('should merge local and remote games', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 1000 } as game,
      ];
      const remoteGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 2000 } as game,
        { id: '2', name: 'Game 2', platform: 'Steam', last_played: 3000 } as game,
      ];

      const result = await mergeLibraries(localGames, remoteGames);

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('2');
      expect(result[0].last_played).toBe(3000);
    });

    it('should handle duplicate games', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 1000 } as game,
      ];
      const remoteGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 2000 } as game,
      ];

      const result = await mergeLibraries(localGames, remoteGames);

      expect(result).toHaveLength(1);
      expect(result[0].last_played).toBe(2000);
    });

    it('should preserve game properties when merging', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 1000 } as game,
      ];
      const remoteGames: game[] = [
        { id: '2', name: 'Game 2', platform: 'Steam', last_played: 2000 } as game,
      ];

      const result = await mergeLibraries(localGames, remoteGames);

      expect(result).toHaveLength(2);
    });

    it('should sort by last_played descending', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 100 } as game,
      ];
      const remoteGames: game[] = [
        { id: '2', name: 'Game 2', platform: 'Steam', last_played: 3000 } as game,
        { id: '3', name: 'Game 3', platform: 'Steam', last_played: 500 } as game,
      ];

      const result = await mergeLibraries(localGames, remoteGames);

      expect(result[0].last_played).toBe(3000);
      expect(result[1].last_played).toBe(500);
      expect(result[2].last_played).toBe(100);
    });

    it('should merge remote data into local game', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 1000, isLocal: true } as game,
      ];
      const remoteGames: game[] = [
        { id: '1', name: 'Game 1 Updated', platform: 'Steam', last_played: 2000, isLocal: false, achievements: ['ach1'] } as game,
      ];

      const result = await mergeLibraries(localGames, remoteGames);

      expect(result[0].isLocal).toBe(true);
      expect(result[0]).toMatchObject({ achievements: ['ach1'] });
    });

    it('should handle empty arrays', async () => {
      const result1 = await mergeLibraries([], []);
      expect(result1).toHaveLength(0);

      const result2 = await mergeLibraries([mockGames[0]], []);
      expect(result2).toHaveLength(1);

      const result3 = await mergeLibraries([], [mockGames[0]]);
      expect(result3).toHaveLength(1);
    });

    it('should handle only local games', async () => {
      const localGames: game[] = [
        { id: '1', name: 'Game 1', platform: 'Steam', last_played: 1000, isLocal: true } as game,
      ];

      const result = await mergeLibraries(localGames, []);

      expect(result).toHaveLength(1);
      expect(result[0].isLocal).toBe(true);
    });

    it('should handle only remote games', async () => {
      const remoteGames: game[] = [
        { id: '2', name: 'Game 2', platform: 'Steam', last_played: 2000, isLocal: false } as game,
      ];

      const result = await mergeLibraries([], remoteGames);

      expect(result).toHaveLength(1);
      expect(result[0].isLocal).toBe(false);
    });
  });
});
