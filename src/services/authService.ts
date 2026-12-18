import { useAuthStore } from '../stores/authStore';
import axios from 'axios';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { clearSteamSession, getSteamSession } from './steamCredentialsService';

interface LoginCredentials {
  email: string;
  password: string;
}

interface RegisterCredentials {
  avatar?: string;
  username: string;
  email: string;
  password: string;
}

async function syncSteamSessionWithBackend(steamId: string): Promise<void> {
  const { token, updateUser } = useAuthStore.getState();

  if (!token) {
    return;
  }

  const response = await axios.post(
    'http://localhost:4500/auth/steam/link',
    { steamId },
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    },
  );

  updateUser({
    steamId: response.data?.user?.steamId ?? steamId,
  });
}

async function connectSteamLocally(): Promise<string> {
  const steamId = await invoke<string>('login_with_steam');
  await syncSteamSessionWithBackend(steamId);
  return steamId;
}

async function linkSteamIfNeeded(steamId?: string): Promise<void> {
  if (!isTauri() || steamId) {
    return;
  }

  try {
    const session = await getSteamSession();
    if (session?.steamId) {
      await syncSteamSessionWithBackend(session.steamId);
      return;
    }

    await connectSteamLocally();
  } catch (error) {
    console.warn('No se pudo vincular automaticamente la cuenta de Steam:', error);
  }
}

export function buildSteamAuthUrl(
  token: string,
  returnPath = '/settings',
  origin = window.location.origin,
): string {
  const normalizedReturnPath = returnPath.startsWith('/')
    ? returnPath
    : '/settings';
  const returnTo = `${origin}${normalizedReturnPath}`;
  const steamLinkUrl = new URL('http://localhost:4500/auth/steam');
  steamLinkUrl.searchParams.set('token', token);
  steamLinkUrl.searchParams.set('returnTo', returnTo);

  return steamLinkUrl.toString();
}

export const authService = {

  async login(credentials: LoginCredentials): Promise<void> {

    if (!credentials.email || !credentials.password) {
      throw new Error('El email y contraseña son requeridos');
    }


    if (credentials.password.length < 4) {
      throw new Error('La contraseña debe tener al menos 4 caracteres');
    }
    try {
      const response = await axios.post('http://localhost:4500/auth/login', credentials);
      const { login } = useAuthStore.getState();
      await login(response.data.user, response.data.access_token, response.data.refresh_token);
      await linkSteamIfNeeded(response.data.user?.steamId);
    } catch (error) {
      throw new Error(String(error), { cause: error });
    }
  },

  async register(credentials: RegisterCredentials): Promise<void> {

    if (!credentials.email || !credentials.password || !credentials.username) {
      throw new Error('El email, nombre de usuario y contraseña son requeridos');
    }
    if (credentials.password.length < 8) {
      throw new Error('La contraseña debe tener al menos 8 caracteres');
    }
    try {
      const response = await axios.post('http://localhost:4500/auth/register', credentials);
      const { register } = useAuthStore.getState();
      await register(response.data.user, response.data.access_token, response.data.refresh_token);
      await linkSteamIfNeeded(response.data.user?.steamId);
    } catch (error) {
      throw new Error(String(error), { cause: error });
    }


  },


  logout(): void {
    const { logout } = useAuthStore.getState();
    logout();
  },


  isAuthenticated(): boolean {
    const { isLoggedIn } = useAuthStore.getState();
    return isLoggedIn;
  },


  getCurrentUser() {
    const { user } = useAuthStore.getState();
    return user;
  },

  connectSteam(returnPath = '/settings'): Promise<void> {
    const { token } = useAuthStore.getState();

    if (!isTauri() && !token) {
      throw new Error('Debes iniciar sesion para conectar Steam');
    }

    if (isTauri()) {
      return connectSteamLocally().then(() => undefined);
    }

    window.location.assign(buildSteamAuthUrl(token as string, returnPath));
    return Promise.resolve();
  },

  async disconnectSteam(): Promise<void> {
    const { token, updateUser } = useAuthStore.getState();

    if (token) {
      const response = await axios.post(
        'http://localhost:4500/auth/steam/disconnect',
        {},
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const updatedUser = response.data?.user;

      updateUser({
        steamId: updatedUser?.steamId ?? undefined,
      });
    } else if (!isTauri()) {
      throw new Error('Debes iniciar sesion para desconectar Steam');
    }

    await clearSteamSession();
  },
};
