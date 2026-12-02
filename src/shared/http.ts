import { Platform } from 'react-native';
import { getSession } from './session';
import { updateOfflineStatus } from './offlineStatus';
import { remoteCache } from './remoteCacheStorage';
import { apiRequest } from './apiRequest';

// Endereco da API. No emulador Android, o localhost do computador e o 10.0.2.2
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? (
    Platform.OS === 'android'
        ? 'http://10.0.2.2:8001/api'
        : 'http://localhost:8001/api'
);

// Funcao comum para chamar a API. Todas as features usam ela.
// Se der erro, lanca um Error com a mensagem que veio do backend.
export async function request<T>(path: string, options: RequestInit): Promise<T> {
    return apiRequest(path, options, {
        apiUrl: API_URL,
        getSession,
        fetcher: fetch,
        cache: remoteCache,
        updateStatus: updateOfflineStatus,
    });
}
