import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { authService, buildSteamAuthUrl } from './authService';
import axios from 'axios';
import { useAuthStore } from '../stores/authStore';
import { invoke, isTauri } from '@tauri-apps/api/core';

vi.mock('axios');
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(),
  isTauri: vi.fn(() => false),
}));
vi.mock('../stores/authStore', () => ({
  useAuthStore: {
    getState: vi.fn(),
  },
}));
const mockAuthStore = {
  login: vi.fn(),
  register: vi.fn(),
  logout: vi.fn(),
  isLoggedIn: false,
  user: null as { id: string; username: string } | null,
  token: null as string | null,
  updateUser: vi.fn(),
};

describe('authService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(isTauri).mockReturnValue(false);
    mockAuthStore.isLoggedIn = false;
    mockAuthStore.user = null;
    mockAuthStore.token = null;
    vi.mocked(useAuthStore.getState).mockReturnValue(
      mockAuthStore as unknown as ReturnType<typeof useAuthStore.getState>
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('login', () => {
    it('should validate email is provided', async () => {
      await expect(
        authService.login({ email: '', password: 'password123' })
      ).rejects.toThrow('El email y contraseña son requeridos');
    });

    it('should validate password is provided', async () => {
      await expect(
        authService.login({ email: 'user@example.com', password: '' })
      ).rejects.toThrow('El email y contraseña son requeridos');
    });

    it('should validate password minimum length', async () => {
      await expect(
        authService.login({ email: 'user@example.com', password: 'pwd' })
      ).rejects.toThrow('La contraseña debe tener al menos 4 caracteres');
    });

    it('should successfully login with valid credentials', async () => {
      const credentials = { email: 'user@example.com', password: 'password123' };
      vi.mocked(axios.post).mockResolvedValue({
        data: {
          user: { id: 'user123', username: 'testuser' },
          access_token: 'access123',
          refresh_token: 'refresh123',
        },
      } as Awaited<ReturnType<typeof axios.post>>);

      await authService.login(credentials);

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:4500/auth/login',
        credentials
      );
      expect(mockAuthStore.login).toHaveBeenCalledWith(
        { id: 'user123', username: 'testuser' },
        'access123',
        'refresh123'
      );
    });

    it('should handle API errors', async () => {
      vi.mocked(axios.post).mockRejectedValue(new Error('Network error'));

      await expect(
        authService.login({ email: 'user@example.com', password: 'password123' })
      ).rejects.toThrow();
    });

    it('should connect Steam locally without a backend session in Tauri', async () => {
      vi.mocked(isTauri).mockReturnValue(true);
      vi.mocked(invoke).mockResolvedValue('76561198000000000');

      await authService.connectSteam();

      expect(invoke).toHaveBeenCalledWith('login_with_steam');
      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe('register', () => {
    it('should validate email is provided', async () => {
      await expect(
        authService.register({
          email: '',
          username: 'testuser',
          password: 'password12345',
        })
      ).rejects.toThrow('El email, nombre de usuario y contraseña son requeridos');
    });

    it('should validate username is provided', async () => {
      await expect(
        authService.register({
          email: 'user@example.com',
          username: '',
          password: 'password12345',
        })
      ).rejects.toThrow('El email, nombre de usuario y contraseña son requeridos');
    });

    it('should validate password is provided', async () => {
      await expect(
        authService.register({
          email: 'user@example.com',
          username: 'testuser',
          password: '',
        })
      ).rejects.toThrow('El email, nombre de usuario y contraseña son requeridos');
    });

    it('should validate password minimum length is 8', async () => {
      await expect(
        authService.register({
          email: 'user@example.com',
          username: 'testuser',
          password: 'short',
        })
      ).rejects.toThrow('La contraseña debe tener al menos 8 caracteres');
    });

    it('should successfully register with valid credentials', async () => {
      const credentials = {
        email: 'newuser@example.com',
        username: 'newuser',
        password: 'password12345',
        avatar: 'avatar.jpg',
      };
      vi.mocked(axios.post).mockResolvedValue({
        data: {
          user: { id: 'user456', username: 'newuser' },
          access_token: 'access456',
          refresh_token: 'refresh456',
        },
      } as Awaited<ReturnType<typeof axios.post>>);

      await authService.register(credentials);

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:4500/auth/register',
        credentials
      );
      expect(mockAuthStore.register).toHaveBeenCalledWith(
        { id: 'user456', username: 'newuser' },
        'access456',
        'refresh456'
      );
    });

    it('should handle registration errors', async () => {
      vi.mocked(axios.post).mockRejectedValue(new Error('User already exists'));

      await expect(
        authService.register({
          email: 'existing@example.com',
          username: 'existing',
          password: 'password12345',
        })
      ).rejects.toThrow();
    });
  });

  describe('logout', () => {
    it('should call store logout', () => {
      authService.logout();

      expect(mockAuthStore.logout).toHaveBeenCalled();
    });
  });

  describe('isAuthenticated', () => {
    it('should return false when not logged in', () => {
      mockAuthStore.isLoggedIn = false;

      const result = authService.isAuthenticated();

      expect(result).toBe(false);
    });

    it('should return true when logged in', () => {
      mockAuthStore.isLoggedIn = true;

      const result = authService.isAuthenticated();

      expect(result).toBe(true);
    });
  });

  describe('getCurrentUser', () => {
    it('should return null when not logged in', () => {
      mockAuthStore.user = null;

      const result = authService.getCurrentUser();

      expect(result).toBeNull();
    });

    it('should return current user when logged in', () => {
      mockAuthStore.user = { id: 'user123', username: 'testuser' };

      const result = authService.getCurrentUser();

      expect(result).toEqual({ id: 'user123', username: 'testuser' });
    });
  });

  describe('connectSteam', () => {
    it('should throw error when no token', () => {
      mockAuthStore.token = null;

      expect(() => authService.connectSteam()).toThrow(
        'Debes iniciar sesion para conectar Steam'
      );
    });

    it('should construct Steam auth URL', () => {
      const url = buildSteamAuthUrl(
        'test-token',
        '/settings',
        'http://localhost',
      );

      expect(url).toContain('http://localhost:4500/auth/steam');
      expect(url).toContain('token=test-token');
      expect(url).toContain(
        `returnTo=${encodeURIComponent('http://localhost/settings')}`,
      );
    });
  });

  describe('disconnectSteam', () => {
    it('should throw error when no token', async () => {
      mockAuthStore.token = null;

      await expect(authService.disconnectSteam()).rejects.toThrow(
        'Debes iniciar sesion para desconectar Steam'
      );
    });

    it('should call disconnect endpoint with token', async () => {
      mockAuthStore.token = 'test-token';
      vi.mocked(axios.post).mockResolvedValue({
        data: {
          user: { id: 'user123', username: 'testuser' },
        },
      } as Awaited<ReturnType<typeof axios.post>>);

      await authService.disconnectSteam();

      expect(axios.post).toHaveBeenCalledWith(
        'http://localhost:4500/auth/steam/disconnect',
        {},
        {
          headers: {
            Authorization: 'Bearer test-token',
          },
        }
      );
    });

    it('should handle disconnect errors', async () => {
      mockAuthStore.token = 'test-token';
      vi.mocked(axios.post).mockRejectedValue(new Error('Disconnect failed'));

      await expect(authService.disconnectSteam()).rejects.toThrow('Disconnect failed');
    });
  });
});
