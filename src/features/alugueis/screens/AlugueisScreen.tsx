import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { goBackOrHome } from '@/shared/navigation';

export default function AlugueisScreen() {
    const router = useRouter();

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => goBackOrHome(router)}
                    accessibilityLabel="Voltar"
                >
                    <MaterialCommunityIcons name="arrow-left" size={24} color="#1F3D4A" />
                </TouchableOpacity>
                <Text style={styles.title}>Meus aluguéis</Text>
            </View>
            <View style={styles.emptyState}>
                <MaterialCommunityIcons name="calendar-check-outline" size={48} color="#E85D04" />
                <Text style={styles.emptyTitle}>Nenhum aluguel para mostrar</Text>
                <Text style={styles.emptyMessage}>
                    Suas solicitações e locações serão listadas aqui quando o painel de acompanhamento for integrado.
                </Text>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: '#F5F7FA',
        flex: 1,
    },
    header: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 12,
        padding: 20,
    },
    backButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    title: {
        color: '#1F3D4A',
        fontSize: 22,
        fontWeight: '700',
    },
    emptyState: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        padding: 32,
    },
    emptyTitle: {
        color: '#1F3D4A',
        fontSize: 18,
        fontWeight: '700',
        marginTop: 16,
        textAlign: 'center',
    },
    emptyMessage: {
        color: '#6B7280',
        lineHeight: 22,
        marginTop: 8,
        textAlign: 'center',
    },
});
