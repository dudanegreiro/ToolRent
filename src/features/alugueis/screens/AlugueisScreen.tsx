import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSession } from '@/features/auth/useSession';
import {
    filtrarAlugueisPorData,
    listarMeusAlugueis,
    type AluguelResumo,
    type FiltroDataAluguel,
} from '@/features/alugueis/services/aluguelService';
import { aluguelHttp } from '@/features/alugueis/api/aluguelHttp';
import AvaliacaoForm from '@/features/alugueis/components/AvaliacaoForm';
import { formatarMoeda } from '@/shared/formatacao';
import { goBackOrHome } from '@/shared/navigation';

type FiltroParticipacao = 'realizados' | 'recebidos';

function formatarData(valor: string) {
    const [ano, mes, dia] = valor.split('-').map(Number);
    return new Date(ano, mes - 1, dia).toLocaleDateString('pt-BR');
}

function aluguelConcluido(dataFim: string) {
    const hoje = new Date();
    const fim = new Date(`${dataFim}T23:59:59`);
    const inicioDoDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    return fim < inicioDoDia;
}

export default function AlugueisScreen() {
    const router = useRouter();
    const { session } = useSession();
    const usuarioId = session?.usuarioId;
    const [alugueis, setAlugueis] = useState<AluguelResumo[]>([]);
    const [filtroParticipacao, setFiltroParticipacao] = useState<FiltroParticipacao>('realizados');
    const [filtroData, setFiltroData] = useState<FiltroDataAluguel>('todos');
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isFocused = useRef(false);
    const requestId = useRef(0);

    const carregarAlugueis = useCallback(async (atualizar = false) => {
        const currentRequestId = ++requestId.current;
        const requestAtual = () => isFocused.current && currentRequestId === requestId.current;

        if (!usuarioId) {
            setError('Sessão de usuário inválida. Faça login novamente.');
            setLoading(false);
            setRefreshing(false);
            return;
        }

        if (atualizar) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError(null);

        try {
            const resultado = await listarMeusAlugueis(aluguelHttp, usuarioId);
            if (requestAtual()) {
                setAlugueis(resultado);
            }
        } catch (requestError) {
            if (requestAtual()) {
                setError(
                    requestError instanceof Error
                        ? requestError.message
                        : 'Não foi possível carregar seus aluguéis.',
                );
            }
        } finally {
            if (requestAtual()) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [usuarioId]);

    useFocusEffect(useCallback(() => {
        isFocused.current = true;
        void carregarAlugueis();

        return () => {
            isFocused.current = false;
        };
    }, [carregarAlugueis]));

    const idUsuario = Number(usuarioId);
    const porParticipacao = alugueis.filter((aluguel) => (
        filtroParticipacao === 'realizados'
            ? aluguel.locatario_id === idUsuario
            : aluguel.locador_id === idUsuario
    ));
    const alugueisVisiveis = filtrarAlugueisPorData(porParticipacao, filtroData);
    const selecionarParticipacao = (filtro: FiltroParticipacao) => {
        setFiltroParticipacao(filtro);
        setFiltroData('todos');
    };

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
                <TouchableOpacity
                    style={styles.refreshButton}
                    onPress={() => void carregarAlugueis(true)}
                    disabled={loading || refreshing}
                    accessibilityRole="button"
                    accessibilityLabel="Atualizar aluguéis"
                >
                    <MaterialCommunityIcons
                        name="refresh"
                        size={22}
                        color={loading || refreshing ? '#9CA3AF' : '#1F3D4A'}
                    />
                </TouchableOpacity>
            </View>

            <View style={styles.filters}>
                <View style={styles.participationFilters}>
                    {([
                        ['realizados', 'Solicitações realizadas'],
                        ['recebidos', 'Solicitações recebidas'],
                    ] as const).map(([filtro, label]) => {
                        const selecionado = filtroParticipacao === filtro;
                        return (
                            <TouchableOpacity
                                key={filtro}
                                style={[styles.participationButton, selecionado && styles.selectedButton]}
                                onPress={() => selecionarParticipacao(filtro)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: selecionado }}
                            >
                                <Text style={[styles.participationText, selecionado && styles.selectedText]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <View style={styles.dateFilters}>
                    {([
                        ['todos', 'Todas'],
                        ['proximos', 'Próximas'],
                        ['anteriores', 'Anteriores'],
                    ] as const).map(([filtro, label]) => {
                        const selecionado = filtroData === filtro;
                        return (
                            <TouchableOpacity
                                key={filtro}
                                style={[styles.dateButton, selecionado && styles.selectedDateButton]}
                                onPress={() => setFiltroData(filtro)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: selecionado }}
                            >
                                <Text style={[styles.dateText, selecionado && styles.selectedDateText]}>
                                    {label}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </View>

            <ScrollView
                contentContainerStyle={styles.listContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={() => void carregarAlugueis(true)}
                        tintColor="#E85D04"
                        colors={['#E85D04']}
                    />
                }
            >
                {loading && alugueis.length === 0 ? (
                    <View style={styles.emptyState}>
                        <ActivityIndicator size="large" color="#E85D04" />
                        <Text style={styles.emptyMessage}>Carregando seus aluguéis...</Text>
                    </View>
                ) : error ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="alert-circle-outline" size={44} color="#E85D04" />
                        <Text style={styles.emptyTitle}>Não foi possível carregar</Text>
                        <Text style={styles.emptyMessage}>{error}</Text>
                        <TouchableOpacity
                            style={styles.retryButton}
                            onPress={() => void carregarAlugueis()}
                            accessibilityRole="button"
                        >
                            <Text style={styles.retryButtonText}>Tentar novamente</Text>
                        </TouchableOpacity>
                    </View>
                ) : alugueisVisiveis.length === 0 ? (
                    <View style={styles.emptyState}>
                        <MaterialCommunityIcons name="calendar-check-outline" size={48} color="#E85D04" />
                        <Text style={styles.emptyTitle}>
                            {filtroParticipacao === 'realizados'
                                ? 'Nenhuma solicitação realizada'
                                : 'Nenhuma solicitação recebida'}
                        </Text>
                        <Text style={styles.emptyMessage}>
                            {filtroData === 'todos'
                                ? 'Seus aluguéis aparecerão aqui quando houver solicitações das quais você participa.'
                                : 'Não há aluguéis neste período com os filtros selecionados.'}
                        </Text>
                    </View>
                ) : (
                    alugueisVisiveis.map((aluguel) => (
                        <View key={aluguel.id} style={styles.card}>
                            <View style={styles.cardHeading}>
                                <MaterialCommunityIcons name="wrench-outline" size={22} color="#E85D04" />
                                <Text style={styles.toolName}>{aluguel.ferramenta_nome}</Text>
                            </View>
                            <Text style={styles.requestType}>
                                {filtroParticipacao === 'realizados' ? 'Solicitado por você' : 'Solicitado ao seu anúncio'}
                            </Text>
                            <Text style={styles.dateRange}>
                                {formatarData(aluguel.data_inicio)} – {formatarData(aluguel.data_fim)}
                            </Text>
                            <Text style={styles.price}>{formatarMoeda(aluguel.valor_total)}</Text>
                            <TouchableOpacity
                                style={styles.conversationButton}
                                onPress={() => router.push({
                                    pathname: '/aluguel-conversa',
                                    params: {
                                        id: String(aluguel.id),
                                        ferramenta_nome: aluguel.ferramenta_nome,
                                    },
                                })}
                                accessibilityRole="button"
                                accessibilityLabel={`Abrir conversa do aluguel de ${aluguel.ferramenta_nome}`}
                            >
                                <MaterialCommunityIcons name="message-outline" size={18} color="#FFFFFF" />
                                <Text style={styles.conversationButtonText}>Mensagens e propostas</Text>
                            </TouchableOpacity>
                            {aluguelConcluido(aluguel.data_fim) && <AvaliacaoForm />}
                        </View>
                    ))
                )}
            </ScrollView>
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
        flex: 1,
        fontSize: 22,
        fontWeight: '700',
    },
    refreshButton: {
        alignItems: 'center',
        height: 44,
        justifyContent: 'center',
        width: 44,
    },
    filters: {
        gap: 12,
        paddingHorizontal: 20,
        paddingBottom: 8,
    },
    participationFilters: {
        flexDirection: 'row',
        gap: 8,
    },
    participationButton: {
        alignItems: 'center',
        borderColor: '#D1D5DB',
        borderRadius: 10,
        borderWidth: 1,
        flex: 1,
        justifyContent: 'center',
        minHeight: 44,
        paddingHorizontal: 8,
    },
    selectedButton: {
        backgroundColor: '#1F3D4A',
        borderColor: '#1F3D4A',
    },
    participationText: {
        color: '#1F3D4A',
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
    },
    selectedText: {
        color: '#FFFFFF',
    },
    dateFilters: {
        flexDirection: 'row',
        gap: 8,
    },
    dateButton: {
        alignItems: 'center',
        borderColor: '#D1D5DB',
        borderRadius: 18,
        borderWidth: 1,
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: 16,
    },
    selectedDateButton: {
        backgroundColor: '#FCE8DC',
        borderColor: '#E85D04',
    },
    dateText: {
        color: '#4B5563',
        fontSize: 13,
    },
    selectedDateText: {
        color: '#B54708',
        fontWeight: '700',
    },
    listContent: {
        flexGrow: 1,
        gap: 12,
        padding: 20,
    },
    emptyState: {
        alignItems: 'center',
        flex: 1,
        justifyContent: 'center',
        minHeight: 240,
        padding: 24,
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
    retryButton: {
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        marginTop: 18,
        paddingHorizontal: 20,
        paddingVertical: 12,
    },
    retryButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    card: {
        backgroundColor: '#FFFFFF',
        borderColor: '#E5E7EB',
        borderRadius: 14,
        borderWidth: 1,
        padding: 16,
    },
    cardHeading: {
        alignItems: 'center',
        flexDirection: 'row',
        gap: 10,
    },
    toolName: {
        color: '#1F3D4A',
        flex: 1,
        fontSize: 17,
        fontWeight: '700',
    },
    requestType: {
        color: '#6B7280',
        fontSize: 13,
        marginTop: 8,
    },
    dateRange: {
        color: '#374151',
        fontSize: 14,
        marginTop: 10,
    },
    price: {
        color: '#1F3D4A',
        fontSize: 16,
        fontWeight: '700',
        marginTop: 8,
    },
    conversationButton: {
        alignItems: 'center',
        alignSelf: 'flex-start',
        backgroundColor: '#1F3D4A',
        borderRadius: 10,
        flexDirection: 'row',
        gap: 8,
        justifyContent: 'center',
        marginTop: 14,
        minHeight: 44,
        paddingHorizontal: 14,
    },
    conversationButtonText: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
});
