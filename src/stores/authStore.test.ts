import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import type { AxiosResponse } from 'axios';
import type { User } from '../types/user';
import { useAuthStore } from './authStore';
import { useLibraryStore } from './libraryStore';
import { getSteamPlayerAchievementsBatch } from '../services/gameService';
import {
  readAchievementSnapshots,
  saveAchievementSnapshot,
} from '../utils/leveling';

const interceptorState = vi.hoisted(() => ({
  onRejected: undefined as
    | ((error: {
      config?: {
        _retry?: boolean;
        url?: string;
        headers?: Record<string, string>;
      };
      response?: { status?: number };
    }) => Promise<unknown>)
    | undefined,
}));

vi.mock('axios', () => {
  const axiosMock = vi.fn();

  Object.assign(axiosMock, {
    post: vi.fn(),
    isAxiosError: vi.fn((error) => error?.response !== undefined),
    interceptors: {
      response: {
        use: vi.fn((_onFulfilled, onRejected) => {
          interceptorState.onRejected = onRejected;
        }),
      },
    },
  });

  return {
    default: axiosMock,
  };
});

vi.mock('../stores/libraryStore', () => ({
  useLibraryStore: {
    getState: vi.fn(() => ({
      resetLibrary: vi.fn(),
      games: [],
    })),
  },
}));

vi.mock('../services/gameService', () => ({
  getSteamPlayerAchievementsBatch: vi.fn(() => Promise.resolve([])),
}));

vi.mock('../utils/leveling', () => ({
  calculateTotalXpFromStoredAchievements: vi.fn(() => 100),
  claimGameTitle: vi.fn((_appId, gameName) => ({
    title: `Title for ${gameName}`,
  })),
  dedupeTitles: vi.fn((titles) => titles),
  getLevelProgress: vi.fn((xp) => ({ level: 1, xp })),
  readAchievementSnapshots: vi.fn(() => []),
  saveAchievementSnapshot: vi.fn(),
}));

const mockUser: User = {
  id: '1',
  email: 'test@example.com',
  username: 'testuser',
  avatar: 'avatar.png',
  hero: 'hero.png',
  steamId: '123456',
  level: 1,
  xp: 0,
  equippedTitle: null,
  unlockedTitles: [],
};

const mockToken = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjk5OTk5OTk5OTksInRva2VuVHlwZSI6ImFjY2VzcyJ9.test';

describe('authStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(useLibraryStore.getState).mockReturnValue({
      resetLibrary: vi.fn(),
      games: [],
    } as unknown as ReturnType<typeof useLibraryStore.getState>);
    useAuthStore.setState({
      isLoggedIn: false,
      user: null,
      token: null,
      refreshToken: null,
      isRecalculatingAchievements: false,
    });
  });

  afterEach(() => {
    localStorage.clear();
  });

  describe('login', () => {
    it('sets logged in state with valid token', async () => {
      await useAuthStore.getState().login(mockUser, mockToken);

      expect(useAuthStore.getState().isLoggedIn).toBe(true);
      expect(useAuthStore.getState().user).toEqual(mockUser);
      expect(useAuthStore.getState().token).toBe(mockToken);
      expect(localStorage.getItem('isLoggedIn')).toBe('true');
      expect(localStorage.getItem('user')).toBe(JSON.stringify(mockUser));
    });

    it('throws error when token is missing', async () => {
      await expect(useAuthStore.getState().login(mockUser, '')).rejects.toThrow(
        'No se recibio un token de autenticacion valido'
      );
    });

    it('replaces an old refresh token when login has no refresh token', async () => {
      localStorage.setItem('refreshToken', 'old-refresh');

      await useAuthStore.getState().login(mockUser, mockToken, null);

      expect(localStorage.getItem('refreshToken')).toBeNull();
      expect(useAuthStore.getState().refreshToken).toBeNull();
    });

    it('reschedules refreshes whose expiry exceeds the browser timeout limit', async () => {
      vi.useFakeTimers();
      const longLivedToken = `header.${btoa(
        JSON.stringify({
          exp: Math.floor(Date.now() / 1000) + 10_000_000_000,
        }),
      )}.signature`;

      await useAuthStore.getState().login(mockUser, longLivedToken);
      vi.advanceTimersByTime(2_147_483_647);

      expect(axios.post).not.toHaveBeenCalled();
      useAuthStore.getState().logout();
      vi.useRealTimers();
    });

    it('rethrows persistence errors from the login flow', async () => {
      const resetLibrary = vi.fn(() => {
        throw new Error('library reset failed');
      });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary,
        games: [],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

      await expect(
        useAuthStore.getState().login(mockUser, mockToken),
      ).rejects.toThrow('library reset failed');

      expect(errorSpy).toHaveBeenCalledWith(
        'Error en login:',
        expect.any(Error),
      );
      errorSpy.mockRestore();
    });
  });

  describe('register', () => {
    it('sets logged in state with valid token', async () => {
      await useAuthStore.getState().register(mockUser, mockToken);

      expect(useAuthStore.getState().isLoggedIn).toBe(true);
      expect(useAuthStore.getState().user).toEqual(mockUser);
      expect(useAuthStore.getState().token).toBe(mockToken);
    });

    it('throws error when token is missing', async () => {
      await expect(useAuthStore.getState().register(mockUser, '')).rejects.toThrow(
        'No se recibio un token de autenticacion valido'
      );
    });

    it('rethrows persistence errors from the registration flow', async () => {
      const resetLibrary = vi.fn(() => {
        throw new Error('library reset failed');
      });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary,
        games: [],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

      await expect(
        useAuthStore.getState().register(mockUser, mockToken),
      ).rejects.toThrow('library reset failed');

      expect(errorSpy).toHaveBeenCalledWith(
        'Error en registro:',
        expect.any(Error),
      );
      errorSpy.mockRestore();
    });
  });

  describe('updateUser', () => {
    it('updates user and saves to localStorage', () => {
      useAuthStore.setState({ user: mockUser, isLoggedIn: true });

      useAuthStore.getState().updateUser({ username: 'newuser' });

      const updated = useAuthStore.getState().user;
      expect(updated?.username).toBe('newuser');
      expect(localStorage.getItem('user')).toContain('newuser');
    });

    it('does nothing when user is null', () => {
      useAuthStore.setState({ user: null });

      expect(() => {
        useAuthStore.getState().updateUser({ username: 'newuser' });
      }).not.toThrow();

      expect(useAuthStore.getState().user).toBeNull();
    });
  });

  describe('claimTitle', () => {
    it('claims title and updates user', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken, isLoggedIn: true });

      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: { ...mockUser, unlockedTitles: ['New Title'] } },
      } as unknown as AxiosResponse<{ user: User }>);

      await useAuthStore.getState().claimTitle('123', 'Game Name', 'Title');

      const updated = useAuthStore.getState().user;
      expect(updated?.unlockedTitles).toContain('New Title');
    });

    it('does nothing when user or token is missing', async () => {
      useAuthStore.setState({ user: null, token: null });

      await expect(useAuthStore.getState().claimTitle('123', 'Game')).resolves.toBeUndefined();
    });

    it('keeps the current user when the server omits user data', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken, isLoggedIn: true });
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: {},
      } as unknown as AxiosResponse);

      await useAuthStore.getState().claimTitle('123', 'Game');

      expect(useAuthStore.getState().user).toEqual(mockUser);
    });

    it('propagates claim errors to the caller', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(axios.post).mockRejectedValueOnce(new Error('claim failed'));
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

      await expect(
        useAuthStore.getState().claimTitle('123', 'Game', 'Title'),
      ).rejects.toThrow('claim failed');

      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to claim title:',
        expect.any(Error),
      );
      errorSpy.mockRestore();
    });
  });

  describe('equipTitle', () => {
    it('equips title and updates user', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken, isLoggedIn: true });

      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: { ...mockUser, equippedTitle: 'Test Title' } },
      } as unknown as AxiosResponse<{ user: User }>);

      await useAuthStore.getState().equipTitle('Test Title');

      const updated = useAuthStore.getState().user;
      expect(updated?.equippedTitle).toBe('Test Title');
    });

    it('does nothing with empty or missing title', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });

      await useAuthStore.getState().equipTitle('');
      expect(useAuthStore.getState().user?.equippedTitle).toBeNull();
    });

    it('normalizes whitespace before equipping and propagates errors', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(axios.post).mockRejectedValueOnce(new Error('equip failed'));
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

      await expect(useAuthStore.getState().equipTitle('  New Title  ')).rejects.toThrow(
        'equip failed',
      );

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:4500/auth/titles/equip',
        { titleName: 'New Title' },
        { headers: { Authorization: `Bearer ${mockToken}` } },
      );
      expect(errorSpy).toHaveBeenCalledWith(
        'Failed to equip title:',
        expect.any(Error),
      );
      errorSpy.mockRestore();
    });
  });

  describe('recalculateUserLevelFromAchievements', () => {
    it('skips recalculation when authentication data is missing', async () => {
      useAuthStore.setState({ user: null, token: null });

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(getSteamPlayerAchievementsBatch).not.toHaveBeenCalled();
      expect(useAuthStore.getState().isRecalculatingAchievements).toBe(false);
    });

    it('skips if already recalculating', async () => {
      useAuthStore.setState({
        user: mockUser,
        token: mockToken,
        isRecalculatingAchievements: true,
      });

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(useAuthStore.getState().isRecalculatingAchievements).toBe(true);
    });

    it('sets flag and calculates achievements', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });

      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: { ...mockUser, xp: 100, level: 2 } },
      } as unknown as AxiosResponse<{ user: User }>);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(useAuthStore.getState().isRecalculatingAchievements).toBe(false);
    });

    it('refreshes stale achievements, claims a completed game title and persists progression', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 321,
            name: 'Completed Game',
            platform: 'Steam',
            last_played: 2_000_000_000,
            isLocal: true,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([
        {
          appId: 321,
          steamId: 'steam-id',
          unlockedCount: 2,
          totalCount: 2,
          achievements: [
            {
              apiName: 'one',
              name: 'One',
              description: 'One',
              hidden: false,
              icon: 'one.png',
              iconGray: 'one-gray.png',
              achieved: true,
              unlockTime: 1,
              globalPercent: 10,
            },
            {
              apiName: 'two',
              name: 'Two',
              description: 'Two',
              hidden: false,
              icon: 'two.png',
              iconGray: 'two-gray.png',
              achieved: true,
              unlockTime: 2,
              globalPercent: 20,
            },
          ],
        },
      ]);
      vi.mocked(axios.post)
        .mockResolvedValueOnce({
          data: { user: { ...mockUser, unlockedTitles: ['Completed Title'] } },
        } as unknown as AxiosResponse<{ user: User }>)
        .mockResolvedValueOnce({
          data: { user: { ...mockUser, xp: 100, level: 2 } },
        } as unknown as AxiosResponse<{ user: User }>);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(saveAchievementSnapshot).toHaveBeenCalledWith(
        '321',
        expect.any(Array),
      );
      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:4500/auth/titles/claim',
        expect.objectContaining({ gameId: '321', gameName: 'Completed Game' }),
        expect.any(Object),
      );
      expect(useAuthStore.getState().isRecalculatingAchievements).toBe(false);
    });

    it('clears a snapshot when an achievement refresh returns a 400 error', async () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 654,
            name: 'Unavailable Game',
            platform: 'Steam',
            last_played: 2_000_000_000,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([
        {
          appId: 654,
          steamId: 'steam-id',
          unlockedCount: 1,
          totalCount: 1,
          achievements: [
            {
              apiName: 'one',
              name: 'One',
              description: 'One',
              hidden: false,
              icon: 'one.png',
              iconGray: 'one-gray.png',
              achieved: true,
              unlockTime: 1,
              globalPercent: 10,
            },
          ],
        },
      ]);
      vi.mocked(axios.post)
        .mockRejectedValueOnce({ response: { status: 400 } })
        .mockResolvedValueOnce({ data: { user: mockUser } } as unknown as AxiosResponse);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(saveAchievementSnapshot).toHaveBeenCalledWith('654', []);
      expect(useAuthStore.getState().isRecalculatingAchievements).toBe(false);
      errorSpy.mockRestore();
    });

    it('removes empty achievement responses without trying to claim a title', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 987,
            name: 'Empty Game',
            platform: 'Steam',
            last_played: 2_000_000_000,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([
        {
          appId: 987,
          steamId: 'steam-id',
          unlockedCount: 0,
          totalCount: 0,
          achievements: [],
        },
      ]);
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: mockUser },
      } as unknown as AxiosResponse);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(saveAchievementSnapshot).toHaveBeenCalledWith('987', []);
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('does not refresh a recent snapshot when it has no last-played timestamp', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 111,
            name: 'Recent Game',
            platform: 'Steam',
            last_played: 0,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([
        {
          appId: '111',
          achievements: [],
          updatedAt: Date.now(),
        },
      ]);
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: mockUser },
      } as unknown as AxiosResponse);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(getSteamPlayerAchievementsBatch).not.toHaveBeenCalled();
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('refreshes a snapshot when the game was played after it was saved', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 112,
            name: 'Played Recently',
            platform: 'Steam',
            last_played: Math.floor(Date.now() / 1000) + 100,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([
        {
          appId: '112',
          achievements: [],
          updatedAt: Date.now(),
        },
      ]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([]);
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: mockUser },
      } as unknown as AxiosResponse);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(getSteamPlayerAchievementsBatch).toHaveBeenCalledWith(
        [112],
        mockToken,
      );
    });

    it('keeps local progression and warns when progression persistence fails', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(axios.post).mockRejectedValueOnce(new Error('progression failed'));
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(useAuthStore.getState().user?.xp).toBe(100);
      expect(warnSpy).toHaveBeenCalledWith(
        'Failed to persist progression to backend; keeping local values.',
        expect.any(Error),
      );
      warnSpy.mockRestore();
    });

    it('warns and continues when claiming a completed game fails for a non-Axios reason', async () => {
      useAuthStore.setState({ user: mockUser, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 222,
            name: 'Claim Failure Game',
            platform: 'Steam',
            last_played: 2_000_000_000,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([
        {
          appId: 222,
          steamId: 'steam-id',
          unlockedCount: 1,
          totalCount: 1,
          achievements: [
            {
              apiName: 'one',
              name: 'One',
              description: 'One',
              hidden: false,
              icon: 'one.png',
              iconGray: 'one-gray.png',
              achieved: true,
              unlockTime: 1,
              globalPercent: 10,
            },
          ],
        },
      ]);
      vi.mocked(axios.post)
        .mockRejectedValueOnce(new Error('claim unavailable'))
        .mockResolvedValueOnce({ data: { user: mockUser } } as unknown as AxiosResponse);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining('Failed to refresh achievements for 222'),
        expect.any(Error),
      );
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    });

    it('does not claim a title that the user already owns', async () => {
      const userWithTitle = {
        ...mockUser,
        unlockedTitles: ['Title for Owned Game'],
      };
      useAuthStore.setState({ user: userWithTitle, token: mockToken });
      vi.mocked(useLibraryStore.getState).mockReturnValue({
        resetLibrary: vi.fn(),
        games: [
          {
            id: 333,
            name: 'Owned Game',
            platform: 'Steam',
            last_played: 2_000_000_000,
          },
        ],
      } as unknown as ReturnType<typeof useLibraryStore.getState>);
      vi.mocked(readAchievementSnapshots).mockReturnValue([]);
      vi.mocked(getSteamPlayerAchievementsBatch).mockResolvedValue([
        {
          appId: 333,
          steamId: 'steam-id',
          unlockedCount: 1,
          totalCount: 1,
          achievements: [
            {
              apiName: 'one',
              name: 'One',
              description: 'One',
              hidden: false,
              icon: 'one.png',
              iconGray: 'one-gray.png',
              achieved: true,
              unlockTime: 1,
              globalPercent: 10,
            },
          ],
        },
      ]);
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: userWithTitle },
      } as unknown as AxiosResponse);

      await useAuthStore.getState().recalculateUserLevelFromAchievements();

      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(axios.post).not.toHaveBeenCalledWith(
        'http://localhost:4500/auth/titles/claim',
        expect.anything(),
        expect.anything(),
      );
    });
  });

  describe('refreshSession', () => {
    it('returns false when no refresh token', async () => {
      const result = await useAuthStore.getState().refreshSession();
      expect(result).toBe(false);
    });

    it('refreshes token successfully', async () => {
      useAuthStore.setState({ refreshToken: 'refresh123' });

      vi.mocked(axios.post).mockResolvedValueOnce({
        data: {
          user: mockUser,
          access_token: 'newtoken',
          refresh_token: 'newrefresh',
        },
      } as unknown as AxiosResponse<{
        user: User;
        access_token: string;
        refresh_token: string;
      }>);

      const result = await useAuthStore.getState().refreshSession();

      expect(result).toBe(true);
      expect(useAuthStore.getState().token).toBe('newtoken');
      expect(useAuthStore.getState().refreshToken).toBe('newrefresh');
    });

    it('logs out on refresh error', async () => {
      useAuthStore.setState({ refreshToken: 'refresh123', isLoggedIn: true, user: mockUser });

      vi.mocked(axios.post).mockRejectedValueOnce(new Error('Network error'));
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });

      const result = await useAuthStore.getState().refreshSession();

      expect(result).toBe(false);
      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith(
        'Failed to refresh auth session:',
        expect.any(Error),
      );
      warnSpy.mockRestore();
    });

    it('logs out when the refresh response is incomplete', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => { });
      useAuthStore.setState({ refreshToken: 'refresh123', isLoggedIn: true, user: mockUser });
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: { user: mockUser, access_token: 'newtoken' },
      } as unknown as AxiosResponse);

      const result = await useAuthStore.getState().refreshSession();

      expect(result).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().refreshToken).toBeNull();
      warnSpy.mockRestore();
    });
  });

  describe('logout', () => {
    it('clears all state and localStorage', () => {
      useAuthStore.setState({
        isLoggedIn: true,
        user: mockUser,
        token: mockToken,
        refreshToken: 'refresh123',
      });

      localStorage.setItem('user', JSON.stringify(mockUser));
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('token', mockToken);

      useAuthStore.getState().logout();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
      expect(useAuthStore.getState().token).toBeNull();
      expect(useAuthStore.getState().refreshToken).toBeNull();
      expect(localStorage.getItem('isLoggedIn')).toBeNull();
      expect(localStorage.getItem('user')).toBeNull();
    });
  });

  describe('checkAuth', () => {
    it('restores valid session from localStorage', async () => {
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('user', JSON.stringify(mockUser));
      localStorage.setItem('token', mockToken);
      localStorage.setItem('refreshToken', 'refresh123');

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(true);
      expect(useAuthStore.getState().user).toEqual(mockUser);
      expect(useAuthStore.getState().token).toBe(mockToken);
    });

    it('logs out when isLoggedIn is false', async () => {
      localStorage.setItem('isLoggedIn', 'false');

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(useAuthStore.getState().user).toBeNull();
    });

    it('logs out on localStorage JSON parse error', async () => {
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('user', 'invalid json');
      localStorage.setItem('token', mockToken);
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => { });

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(
        'Error al parsear usuario:',
        expect.any(SyntaxError),
      );
      errorSpy.mockRestore();
    });

    it('logs out an expired session without a refresh token', async () => {
      const expiredToken = `header.${btoa(
        JSON.stringify({ exp: Math.floor(Date.now() / 1000) - 60 }),
      )}.signature`;
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('user', JSON.stringify(mockUser));
      localStorage.setItem('token', expiredToken);

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(localStorage.getItem('token')).toBeNull();
    });

    it('logs out when the stored access token cannot be decoded', async () => {
      localStorage.setItem('isLoggedIn', 'true');
      localStorage.setItem('user', JSON.stringify(mockUser));
      localStorage.setItem('token', 'not-a-jwt');

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(localStorage.getItem('user')).toBeNull();
    });
  });

  describe('refresh interceptor', () => {
    it('refreshes a 401 request and retries it with the new token', async () => {
      useAuthStore.setState({
        user: mockUser,
        token: mockToken,
        refreshToken: 'refresh123',
        isLoggedIn: true,
      });
      vi.mocked(axios.post).mockResolvedValueOnce({
        data: {
          user: mockUser,
          access_token: 'refreshed-token',
          refresh_token: 'refreshed-refresh',
        },
      } as unknown as AxiosResponse);
      vi.mocked(axios).mockResolvedValueOnce({ data: {} } as unknown as AxiosResponse);

      const originalRequest = { url: '/library', headers: {} };
      const retryResult = await interceptorState.onRejected?.({
        response: { status: 401 },
        config: originalRequest,
      });

      expect(retryResult).toEqual({ data: {} });
      expect(axios).toHaveBeenCalledWith({
        ...originalRequest,
        _retry: true,
        headers: { Authorization: 'Bearer refreshed-token' },
      });
    });

    it('does not retry the refresh endpoint or requests already retried', async () => {
      const originalError = { response: { status: 401 }, config: { url: '/auth/refresh' } };
      await expect(interceptorState.onRejected?.(originalError)).rejects.toEqual(
        originalError,
      );

      const retriedError = {
        response: { status: 401 },
        config: { url: '/library', _retry: true },
      };
      await expect(interceptorState.onRejected?.(retriedError)).rejects.toEqual(
        retriedError,
      );
    });
  });
});
