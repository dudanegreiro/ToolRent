import { Redirect } from 'expo-router';
import { useSession } from '@/features/auth/hooks/useSession';

export default function Index() {
  const { session } = useSession();

  return <Redirect href={session ? '/home' : '/login'} />;
}