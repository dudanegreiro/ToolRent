import { Stack } from 'expo-router';
import { ActivityIndicator, SafeAreaView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SessionProvider } from '@/features/auth/SessionContext';
import { useSession } from '@/features/auth/useSession';

export default function RootLayout() {
  return (
    <SessionProvider>
      <SessionRouter />
    </SessionProvider>
  );
}

function SessionRouter() {
  const { loading, error, restoreSession } = useSession();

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

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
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