import { Redirect, Stack, useSegments } from 'expo-router';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SessionProvider } from '@/features/auth/context/SessionContext';
import { useSession } from '@/features/auth/hooks/useSession';
import { shouldRedirectToLogin } from '@/features/auth/domain/sessionPolicy';
import { isSessionExpired } from '@/shared/sessionPolicy';
import { OfflineNotice } from '@/shared/components/OfflineNotice';

export default function RootLayout() {
  return (
    <SessionProvider>
      <SessionRouter />
    </SessionProvider>
  );
}

function SessionRouter() {
  const { session, loading, error, restoreSession } = useSession();
  const segments = useSegments();

  if (loading) {
    return (
      <SafeAreaView style={styles.statusContainer}>
        <ActivityIndicator size="large" color="#E85D04" />
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.statusContainer}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => void restoreSession()} style={styles.retryButton}>
          <Text style={styles.retryText}>TENTAR NOVAMENTE</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const hasActiveSession = Boolean(session && !isSessionExpired(session.expiresAt));

  if (shouldRedirectToLogin(segments, hasActiveSession)) {
    return <Redirect href="/login" />;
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
});