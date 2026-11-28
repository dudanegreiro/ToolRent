import { useContext } from 'react';
import { SessionContext } from './SessionContext';

export function useSession() {
  const context = useContext(SessionContext);

  if (context === undefined) {
    throw new Error('useSession deve ser utilizado dentro de SessionProvider.');
  }

  return context;
}
