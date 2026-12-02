import { createContext, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { authHttp } from '@/features/auth/api/authHttp';
import { resolvePostAuthDestination } from '@/features/auth/domain/sessionPolicy';
import { clearSession, getSession, saveSession, type UserSession } from '@/shared/session';
import { isSessionExpired, SESSION_DURATION_MS } from '@/shared/sessionPolicy';

type SessionIdentity = Pick<UserSession, 'usuarioId' | 'email' | 'nome'>;

export type AuthPrompt = {
  returnTo: string;
  closeToHome: boolean;
  reason?: 'favorite';
} | null;

export type SessionContextValue = {
  session: UserSession | null;
  loading: boolean;
  error: string | null;
  authPrompt: AuthPrompt;
  login: (email: string, senha: string) => Promise<UserSession>;
  logout: () => Promise<void>;
  updateSession: (session: SessionIdentity) => Promise<void>;
  restoreSession: () => Promise<void>;
  requestAuthentication: (returnTo: string, closeToHome?: boolean, reason?: 'favorite') => void;
  dismissAuthenticationPrompt: () => void;
};

export const SessionContext = createContext<SessionContextValue | undefined>(undefined);

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState<AuthPrompt>(null);

  const requestAuthentication = useCallback((returnTo: string, closeToHome = false, reason?: 'favorite') => {
    setAuthPrompt({
      returnTo: resolvePostAuthDestination(returnTo),
      closeToHome,
      ...(reason ? { reason } : {}),
    });
  }, []);

  const dismissAuthenticationPrompt = useCallback(() => {
    setAuthPrompt(null);
  }, []);

  const restoreSession = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setSession(await getSession());
    } catch (restoreError) {
      setError(getErrorMessage(restoreError, 'Não foi possível restaurar a sessão.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (!session) {
      return;
    }

    const expire = () => {
      setSession(null);
      void clearSession().catch((expirationError: unknown) => {
        setError(getErrorMessage(expirationError, 'Não foi possível encerrar a sessão expirada.'));
      });
    };
    const remaining = session.expiresAt - Date.now();

    if (isSessionExpired(session.expiresAt)) {
      expire();
      return;
    }

    const timeout = setTimeout(expire, remaining);
    return () => clearTimeout(timeout);
  }, [session]);

  const login = useCallback(async (email: string, senha: string) => {
    const user = await authHttp.login({ email, senha });
    const nextSession: UserSession = {
      usuarioId: String(user.id),
      email: user.email,
      nome: user.nome,
      token: user.token,
      expiresAt: Date.now() + SESSION_DURATION_MS,
    };

    await saveSession(nextSession);
    setSession(nextSession);
    return nextSession;
  }, []);

  const logout = useCallback(async () => {
    await clearSession();
    setSession(null);
  }, []);

  const updateSession = useCallback(async (nextIdentity: SessionIdentity) => {
    if (!session) {
      throw new Error('Não há uma sessão ativa para atualizar.');
    }

    const nextSession = { ...session, ...nextIdentity };
    await saveSession(nextSession);
    setSession(nextSession);
  }, [session]);

  const value = useMemo(
    () => ({
      session,
      loading,
      error,
      authPrompt,
      login,
      logout,
      updateSession,
      restoreSession,
      requestAuthentication,
      dismissAuthenticationPrompt,
    }),
    [
      session,
      loading,
      error,
      authPrompt,
      login,
      logout,
      updateSession,
      restoreSession,
      requestAuthentication,
      dismissAuthenticationPrompt,
    ],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
