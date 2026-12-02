import { Stack, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SessionProvider } from '@/features/auth/SessionContext';
import { useSession } from '@/features/auth/useSession';
import { getProtectedReturnTo, isPrivateRoute } from '@/features/auth/domain/sessionPolicy';
import AuthRequiredModal from '@/features/auth/components/AuthRequiredModal';
import { isSessionExpired } from '@/shared/sessionPolicy';
import { OfflineNotice } from '@/shared/components/OfflineNotice';

export default function RootLayout() {
  return (
    <SessionProvider>
      <>
        <SessionRouter />
        <AuthRequiredModal />
      </>
    </SessionProvider>
  );
}

function SessionRouter() {
  const { session, loading, error, restoreSession, requestAuthentication } = useSession();
  const segments = useSegments();
  const pathname = usePathname();
  const searchParams = useGlobalSearchParams();
  const requiresSession = isPrivateRoute(segments);
  const hasActiveSession = Boolean(session && !isSessionExpired(session.expiresAt));
  const returnTo = getProtectedReturnTo(pathname, searchParams);

  useEffect(() => {
    if (requiresSession && !loading && !error && !hasActiveSession) {
      requestAuthentication(returnTo, true);
    }
  }, [requiresSession, loading, error, hasActiveSession, requestAuthentication, returnTo]);

  if (requiresSession && loading) {
    return (
      <SafeAreaView style={styles.statusContainer}>
        <ActivityIndicator size="large" color="#E85D04" />
      </SafeAreaView>
    );
  }

  if (requiresSession && error) {
    return (
      <SafeAreaView style={styles.statusContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => void restoreSession()} style={styles.retryButton}>
          <Text style={styles.retryText}>TENTAR NOVAMENTE</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (requiresSession && !hasActiveSession) {
    return <View style={styles.blockedRoute} />;
  }

  return (
    <View style={styles.appContainer}>
      <OfflineNotice />
      <Stack screenOptions={{ headerShown: false }} />
    </View>
  );
}

const styles = StyleSheet.create({
  appContainer: {
    flex: 1,
  },
  statusContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  errorText: {
    color: '#B42318',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 16,
    padding: 12,
  },
  retryText: {
    color: '#E85D04',
    fontWeight: '700',
  },
  blockedRoute: {
    backgroundColor: '#F5F7FA',
    flex: 1,
  },
});