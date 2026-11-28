import { createContext, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { authHttp } from '@/features/auth/api/authHttp';
import { clearSession, getSession, saveSession, type UserSession } from '@/shared/session';

export type SessionContextValue = {
  session: UserSession | null;
  loading: boolean;
  error: string | null;
  login: (email: string, senha: string) => Promise<UserSession>;
  logout: () => Promise<void>;
  updateSession: (session: UserSession) => Promise<void>;
  restoreSession: () => Promise<void>;
};

export const SessionContext = createContext<SessionContextValue | undefined>(undefined);

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  const login = useCallback(async (email: string, senha: string) => {
    const user = await authHttp.login({ email, senha });
    const nextSession: UserSession = {
      usuarioId: String(user.id),
      email: user.email,
      nome: user.nome,
    };

    await saveSession(nextSession);
    setSession(nextSession);
    return nextSession;
  }, []);

  const logout = useCallback(async () => {
    await clearSession();
    setSession(null);
  }, []);

  const updateSession = useCallback(async (nextSession: UserSession) => {
    await saveSession(nextSession);
    setSession(nextSession);
  }, []);

  const value = useMemo(
    () => ({ session, loading, error, login, logout, updateSession, restoreSession }),
    [session, loading, error, login, logout, updateSession, restoreSession],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
