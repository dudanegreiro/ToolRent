import { useSyncExternalStore } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getOfflineStatus, subscribeOfflineStatus } from '@/shared/offlineStatus';

function formatTimestamp(timestamp: number | null): string {
    return timestamp === null
        ? 'indisponível'
        : new Date(timestamp).toLocaleString('pt-BR');
}

export function OfflineNotice() {
    const status = useSyncExternalStore(
        subscribeOfflineStatus,
        getOfflineStatus,
        getOfflineStatus,
    );

    if (!status.offline && !status.message) {
        return null;
    }

    return (
        <View
            accessibilityLiveRegion="polite"
            style={[styles.container, status.message && !status.offline && styles.warning]}
        >
            <Text style={styles.title}>
                {status.offline ? 'Sem conexão com o servidor' : 'Aviso de cópia local'}
            </Text>
            <Text style={styles.message}>
                {status.message
                    ?? 'Exibindo a última cópia disponível. Novas alterações só serão confirmadas após resposta do servidor.'}
            </Text>
            <Text style={styles.timestamp}>
                Última leitura confirmada: {formatTimestamp(status.lastReadAt)}
            </Text>
            <Text style={styles.timestamp}>
                Cópia local salva em: {formatTimestamp(status.copiedAt)}
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#FFF1E8',
        borderBottomColor: '#F1B38E',
        borderBottomWidth: 1,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    warning: {
        backgroundColor: '#FFF8E1',
        borderBottomColor: '#E8C968',
    },
    title: {
        color: '#8F3100',
        fontSize: 13,
        fontWeight: '700',
    },
    message: {
        color: '#573522',
        fontSize: 12,
        marginTop: 2,
    },
    timestamp: {
        color: '#573522',
        fontSize: 11,
        marginTop: 2,
    },
});
