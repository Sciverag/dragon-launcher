import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import axios from 'axios';
import type { AxiosResponse } from 'axios';
import type { User } from '../types/user';
import { useAuthStore } from './authStore';

vi.mock('axios', () => {
  return {
    default: {
      post: vi.fn(),
      isAxiosError: vi.fn((error) => error?.response !== undefined),
      interceptors: {
        response: {
          use: vi.fn(),
        },
      },
    },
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
  });

  describe('recalculateUserLevelFromAchievements', () => {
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
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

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
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      await useAuthStore.getState().checkAuth();

      expect(useAuthStore.getState().isLoggedIn).toBe(false);
      expect(errorSpy).toHaveBeenCalledWith(
        'Error al parsear usuario:',
        expect.any(SyntaxError),
      );
      errorSpy.mockRestore();
    });
  });
});
