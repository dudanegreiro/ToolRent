import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSessionExpired } from './sessionPolicy';
import { remoteCache } from './remoteCacheStorage';
import { resetOfflineStatus } from './offlineStatus';

const SESSION_KEY = 'toolrent:user-session';

export type UserSession = {
  usuarioId: string;
  token: string;
  email?: string;
  nome?: string;
  expiresAt: number;
};

function isUserSession(value: unknown): value is UserSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const session = value as Record<string, unknown>;

  return typeof session.usuarioId === 'string'
    && session.usuarioId.trim().length > 0
    && typeof session.token === 'string'
    && session.token.trim().length > 0
    && (session.email === undefined || typeof session.email === 'string')
    && (session.nome === undefined || typeof session.nome === 'string')
    && typeof session.expiresAt === 'number'
    && Number.isFinite(session.expiresAt);
}

export async function saveSession(session: UserSession) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export async function getSession(): Promise<UserSession | null> {
  const rawValue = await AsyncStorage.getItem(SESSION_KEY);

  if (rawValue === null) {
    return null;
  }

  let parsedValue: unknown;

  try {
    parsedValue = JSON.parse(rawValue);
  } catch {
    await clearSession();
    return null;
  }

  if (!isUserSession(parsedValue)) {
    await clearSession();
    return null;
  }

  if (isSessionExpired(parsedValue.expiresAt)) {
    await clearSession();
    return null;
  }

  return parsedValue;
}

export async function clearSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
  await remoteCache.clear();
  resetOfflineStatus();
}
